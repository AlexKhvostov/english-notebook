"""Local-only copy controls: no credentials in console output or public files."""
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import json

ROOT=Path(__file__).resolve().parents[2]


def page(learner):
    value=json.loads((ROOT/'.local'/('firebase-english-notebook-'+learner+'.json')).read_text(encoding='utf-8'))
    title='Алексея' if learner=='alex' else 'Яны'
    code=json.dumps(value['deviceCode'])
    return ('''<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Подключение устройства</title>
<style>body{font:17px/1.5 system-ui;background:#edf0f4;color:#172938;max-width:540px;margin:30px auto;padding:16px}button,a{font:inherit;display:block;padding:12px;margin-top:12px;border-radius:9px;border:1px solid #aab5c5;background:white;color:#172938}h1{font-size:25px}button{cursor:pointer;background:#263783;color:white;width:100%}</style>
<h1>Подключение '''+title+'''</h1><p>Личный код даёт право изменять только этот учебный прогресс. Скопируй его и вставь на главной странице приложения: Прогресс → Подключить.</p>
<button id="copy">Скопировать код</button><p id="status" role="status"></p>
<a href="https://alexkhvostov.github.io/english-notebook/#/home" target="_blank" rel="noopener">Открыть сайт Алексея</a>
<script>document.getElementById('copy').onclick=async()=>{try{await navigator.clipboard.writeText('''+code+''');document.getElementById('status').textContent='Код скопирован';}catch{document.getElementById('status').textContent='Копирование недоступно в этом браузере';}};</script></html>''').encode('utf-8')


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        learner=self.path.removeprefix('/connect-')
        if learner not in ('alex','yana'):
            self.send_error(404)
            return
        body=page(learner)
        self.send_response(200)
        self.send_header('Content-Type','text/html; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(body)


if __name__=='__main__':
    for learner in ['alex','yana']:
        target=ROOT/'.local'/('connect-'+learner+'.html')
        target.write_bytes(page(learner))
    print('Private setup: http://127.0.0.1:18744/connect-alex',flush=True)
    HTTPServer(('127.0.0.1',18744),Handler).serve_forever()
