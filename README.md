# Wellness Agent

Простое локальное Next.js-приложение для запуска wellness-агента. Коуч использует профиль и дневник из `data/`, а safety reviewer проверяет каждый план. При `needs_human_professional` план не показывается.

## Запуск

1. В корне проекта создайте `.env` с настройками DeepSeek:

   ```env
   DEEPSEEK_API_KEY=ваш_ключ
   DEEPSEEK_BASE_URL=https://api.deepseek.com
   DEEPSEEK_MODEL=deepseek-flash
   ```

2. Установите зависимости: `npm install`.
3. Запустите приложение: `npm run dev`, затем откройте http://localhost:3000.

В интерфейсе отправляется одна задача на `POST /api/agent/run`. Одобренный план сохраняется в `data/output.md`. Между запросами состояние не хранится.

## CLI

`index.ts` оставлен тонким CLI-враппером над тем же harness: `npm run cli -- "составь план на завтра"`. Он удобен для запуска из терминала и не содержит отдельной логики агентов.

## Как дебажить агента

Трейсы сохраняются в runs/. Используйте npm run replay runs/run-XXX.json для сравнения. npm run eval запускает пять мини-evals.
