"""Read self-reported application progress without giving the tutor write access."""
import argparse
from datetime import datetime, timezone, timedelta
import json
from pathlib import Path
import urllib.request

ROOT=Path(__file__).resolve().parents[2]
APP=ROOT/'web-app'


def read_progress(optional=False):
    config=json.loads((APP/'content/firebase.json').read_text(encoding='utf-8'))
    url=config['databaseURL']+'/progress.json'
    req=urllib.request.Request(url,headers={'Cache-Control':'no-cache'})
    try:
        with urllib.request.urlopen(req,timeout=20) as response:
            data=json.load(response)
        if data is not None and (data.get('version')!=2 or not isinstance(data.get('revision'),int) or not isinstance(data.get('items'),dict)):
            raise ValueError('Неверный формат прогресса')
        received=datetime.now(timezone(timedelta(hours=3))).isoformat(timespec='seconds')
        result={'receivedAt':received,'source':url,'empty':data is None,
                'serverUpdatedAt':data.get('updatedAt') if data else None,
                'revision':data.get('revision',0) if data else 0,
                'items':data.get('items',{}) if data else {},'recent':data.get('recent',[]) if data else []}
        (ROOT/'memory/app-progress.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        catalog=json.loads((APP/'content/course.json').read_text(encoding='utf-8'))
        names={group:{item['id']:item['en'] for item in catalog[group]} for group in ('words','patterns')}
        lines=['# Самооценки приложения','',f'Получено: {received}',f'Источник: {url}',f'Версия: {result["revision"]}','',
               'Это личные отметки. Они не начисляют подтверждённые успехи преподавателя. Перенесённые старые серии могут не иметь дат и истории.','']
        if data is None:
            lines+=['Устройство ещё не передало прогресс. Не считать это отсутствием занятий.']
        else:
            for group,label in [('words','Слова'),('patterns','Конструкции')]:
                entries=result['items'].get(group) or {}
                counts={stage:sum(item.get('stage')==stage for item in entries.values()) for stage in ('new','working','archived')}
                lines += [f'## {label}',f'Новые: {counts["new"]}; в работе: {counts["working"]}; архив: {counts["archived"]}.','']
            lines+=['## Недавние забывания','']
            missed=[]
            for event in reversed(result['recent']):
                if event.get('action')=='recall' and event.get('remembered') is False and event.get('accepted') is True:
                    key=(event.get('group'),event.get('itemId'))
                    if key not in missed:
                        missed.append(key)
                        lines.append('- '+names.get(key[0],{}).get(key[1],key[1]))
                    if len(missed)>=10:break
            if not missed:lines.append('В доступной истории нет таких отметок; это не подтверждает знание всех слов.')
        (ROOT/'memory/app-progress.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
        print('Прогресс приложения прочитан. Версия:',result['revision'],'; пусто:',result['empty'])
        return result
    except (OSError,ValueError,KeyError) as error:
        print('Свежий прогресс недоступен. Прежний снимок сохранён.')
        if not optional:raise RuntimeError('Не удалось получить прогресс приложения') from None
        return None


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--optional',action='store_true')
    args=parser.parse_args()
    read_progress(args.optional)
