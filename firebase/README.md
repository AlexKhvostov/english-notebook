# Firebase progress

Два независимых проекта, Spark, Belgium (europe-west1), без Firebase Hosting, Analytics и Gemini:

| Ученик | Проект | JSON для преподавателя |
| --- | --- | --- |
| Алексей | english-notebook-alex | https://english-notebook-alex-default-rtdb.europe-west1.firebasedatabase.app/progress.json |
| Яна | english-notebook-yana | https://english-notebook-yana-default-rtdb.europe-west1.firebasedatabase.app/progress.json |

Пока владелец не подключил приложение, JSON может быть null. Это не отсутствие учебных результатов.

`database.alex.rules.json` и `database.yana.rules.json` — применённые правила. Корень закрыт; /progress читается публично, запись только соответствующему Firebase UID. Это доступ к самооценкам, не административный доступ. /verification используется только для технических проверок и недоступна посторонним. Проверки не добавляют фальшивых учебных результатов в /progress.

Firebase Anonymous Authentication используется как отдельная личность блокнота. Её refresh token передаётся владельцу в личном коде и остаётся на его устройстве. Не включать код в сборку, Git, публичную ссылку на JSON или инструкции репетитора. Новые анонимные пользователи писать не могут. Auto clean-up выключен.

Настройки приложения — content/firebase.json. REST-клиент использует Firebase ID token и обновляет его через Secure Token API; библиотека SDK не требуется. Конфликты записей решаются ETag/If-Match, отдельные события имеют постоянные ID и подтверждения. Схема v2 включает items, applied, recent, revision, updatedAt. Время события — часы устройства, updatedAt снимка — серверное время Firebase.

Не удалять applied для «очистки»: это защита от повторного начисления после сбоя. Для очень большой истории понадобится отдельная миграция формата. Текущий формат рассчитан на небольшой личный учебный проект.

Исходная документация: [REST](https://firebase.google.com/docs/database/rest/start), [условные записи](https://firebase.google.com/docs/database/rest/save-data#section-conditional-requests), [Auth REST](https://firebase.google.com/docs/reference/rest/auth).
