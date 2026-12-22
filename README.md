# AudioSin

Web application for sharing and finding audio samples: upload, preview and download; search by title, contextual tags, tempo and key; similarity search from a library sample or an uploaded recording using VGGish embeddings, with hybrid ranking modes R1–R4 (acoustic, + tags, + tempo, + key).

Developed for a bachelor's thesis (Information Systems and Cyber Security, Vilnius University Kaunas Faculty, 2026). The version described in the thesis is the tag `thesis-submission`.

## Stack
React 19 + Vite (`frontend/`); Node.js + Express, PostgreSQL via Prisma (`backend/`); Python analysis worker with torchvggish and Essentia, with a NumPy fallback if Essentia is missing (`backend/ai/`); FFmpeg.

## Run locally
Prerequisites: Node.js 22, Python 3 (tested with 3.14), FFmpeg, PostgreSQL. A dev container with PostgreSQL is included (`.devcontainer/`) for GitHub Codespaces or VS Code.

```bash
git clone https://github.com/suryansh-jha/AudioSin.git
cd AudioSin && git checkout thesis-submission
cd backend
cp .env.example .env              # set DATABASE_URL and JWT_SECRET
npm ci
npx prisma migrate deploy
python3 -m venv ai/venv && ai/venv/bin/pip install -r ai/requirements.txt
npm run dev                       # VGGish weights are downloaded on first start
```

In a second terminal: `cd frontend && npm ci && npm run dev`, then open the address Vite prints.
To use the admin pages, register a user and set its role to `ADMIN` (for example with `npx prisma studio`).

## Tests (from `backend/`)
`npm test` (unit), `npm run test:python`, `npm run test:e2e` (backend must be running; restart it between two e2e runs because the upload rate limit is kept in memory).

## Evaluation
Scripts: `backend/scripts/evaluation` (`npm run eval:*`, see `backend/evaluation/README.md`). Judged pools and results: `backend/evaluation/experiment1_gremino/` and `backend/evaluation/experiment2_mixed/`. The sample packs are not included because of their licences.

## Licence
MIT (see `LICENSE`). Third-party libraries and the VGGish model keep their own licences.
