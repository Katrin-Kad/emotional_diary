# Affecta — эмоциональный дневник

Веб-приложение для отслеживания эмоционального состояния. Пользователь описывает ситуацию свободным текстом — система определяет эмоцию, адаптирует интерфейс и предлагает персональные практики из графа знаний.

## Возможности

- **NLP-анализ** текста на русском языке — модель [`Aniemore/rubert-large-emotion-russian-cedr-m7`](https://huggingface.co/Aniemore/rubert-large-emotion-russian-cedr-m7), 7 эмоций
- **Граф знаний** на Neo4j — эмоции, теги, стратегии и сферы жизни связаны между собой; рекомендации подбираются по контексту записи
- **Адаптивный UI** — цветовая тема, анимация маскота и плейсхолдер меняются под определённую эмоцию
- **Аналитика** — статистика эмоций с фильтрацией по тегам, инсайт маскота, стрик активности, тренды
- **A/B тестирование** — инфраструктура для сравнения эмоционального и нейтрального интерфейса (50/50 split по cookie, трекинг через Яндекс Метрику)

## Стек

| Слой | Технологии |
|---|---|
| Фронтенд | React 18, TypeScript, React Router v7, Redux Toolkit (RTK Query), Vite, CSS Modules, Tabler Icons |
| API | Node.js, Express |
| База данных | PostgreSQL |
| Граф знаний | Neo4j 5 |
| NLP | Python, FastAPI, HuggingFace Transformers |
| Инфраструктура | Docker Compose, Nginx |

## Запуск

Требуется Docker Desktop.

```bash
git clone <repo-url>
cd Affecta
docker compose up -d --build
```

Первый запуск занимает 5–10 минут — загружается NLP-модель (~1.5 GB).

| Сервис | URL |
|---|---|
| Приложение | http://localhost |
| API docs (Swagger) | http://localhost/api-docs |

Параметры подключения к Neo4j и запуска приложения перечислены в шаблоне [`.env.example`](.env.example).
Для локального запуска по HTTP задай `COOKIE_SECURE=false` в `.env`. В продакшене по HTTPS используй `COOKIE_SECURE=true`.

## Как проверять

Для фронтенда используй Node.js 22 (`frontend/.nvmrc`). Из корня проекта установи зависимости и проверь оба пакета:

```bash
npm --prefix frontend ci
npm --prefix frontend test
npm --prefix frontend run lint
npm --prefix node-api ci
npm --prefix node-api test
npm --prefix node-api run lint
```

Тест фронтенда проверяет, что корневой компонент выводит дочерний маршрут. Тест API проверяет семь тегов из `GET /tags`. Neo4j и NLP подменяются в тесте. Для тестов с PostgreSQL указывай `TEST_DATABASE_URL` с адресом отдельной тестовой базы. Тест тегов работает без базы.

Для проверки соответствия меток NLP используй Python 3.11 или 3.12. Тесты подменяют модель и работают без её скачивания:

```bash
cd nlp-service
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-test.txt
pytest
```

Для скриншотов из корня проекта установи Chromium, запусти приложение и выполни:

```bash
npm --prefix frontend exec -- playwright install chromium
node tools/shots.mjs ref T01
node tools/shots.mjs app T01 /
```

`ref` снимает макеты из `docs/design/screens`, `app` снимает запущенное приложение в ширинах 1280 и 390 пикселей. По умолчанию используется `http://localhost`. Другой локальный адрес можно передать в `SHOTS_URL`. Для закрытых страниц используй отдельный тестовый аккаунт через `SHOTS_EMAIL` и `SHOTS_PASSWORD`. Галерея сохраняется в `docs/reports/T01/index.html`. Обе команды также можно вызвать через `npm --prefix frontend run shots --`, передав режим, номер задачи и нужные маршруты или номера макетов.

## A/B тестирование

Вариант закрепляется за пользователем один раз, при регистрации (по чётности id в БД,
`node-api/src/controllers/authController.js`) и передаётся на фронтенд через cookie `ab`.
Фронтенд один и тот же для всех — какой интерфейс показывать, решается в браузере во
время выполнения по значению этой cookie (`frontend/app/shared/helpers/variant.ts`),
отдельных сборок/контейнеров под каждый вариант не требуется.

Для ручного просмотра конкретного варианта в dev-режиме (без регистрации):

```bash
VITE_VARIANT=b npm run dev   # нейтральный UI
VITE_VARIANT=a npm run dev   # эмоциональный UI (по умолчанию)
```

## Исследовательская гипотеза

> Если интерфейс адаптируется под эмоцию пользователя — меняется цветовая тема, реагирует маскот, появляются эмпатичные тексты — то время на сайте увеличивается по сравнению с нейтральным интерфейсом.
