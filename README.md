# samiksha-ai

Samiksha AI is an AI-powered book discovery companion that introduces readers to public-domain
books through concise, insightful descriptions.

This repository holds an early build: a Vue 3 web app in `web/` and a NestJS api in `api/`. Its
product features so far are a check of book links and the fetch of a book from a Project Gutenberg
mirror, and no route calls them yet. What the product must do is in
[docs/requirements/prd.md](docs/requirements/prd.md), how it is built in
[docs/system/architecture.md](docs/system/architecture.md), and why in [docs/adr/](docs/adr/).

## Start each app

You need Node 24 (see `.nvmrc`). Install each app's packages once with `npm ci` in its folder.

Web app, at http://localhost:5173:

```
cd web && npm run dev
```

Api, at http://localhost:3000/health:

```
cd api && npm start
```

## Check each app

Run these in `web/` or `api/`. CI runs the same commands on every pull request and on `main`.

```
npm run lint
npm run typecheck
npm test
npm run build
```

In `api/`, CI also starts the built api and checks that `/health` answers.

To run one test file and write a JUnit report:

```
npx vitest run tests/app.feature --reporter=junit --outputFile=report.xml
```

In `api/`, the feature files are in `test/`.
