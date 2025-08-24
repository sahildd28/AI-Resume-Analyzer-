# AI POC Backend (Express)

Minimal Express API for the AI-Powered Hiring Assistant POC.

## Endpoints

- GET /api/health → { status, time }
- GET /api/roles → list roles (from data/roles.json)
- POST /api/roles → replace roles (accepts array or single object)
- GET /api/applicants → list applicants (from data/applicants.json)
- POST /api/applicants → replace applicants (accepts array or single object)
- POST /api/match → evaluates and cosine based of the code/vectorization done using AI
- POST /api/match/ai → evluation + certification analysis done by code on top of existing cosine logic to generate proper results

## Dev

1. Copy `.env.example` to `.env` and set values.
2. Install deps:

```powershell
npm install
```

3. Run dev server with watch:

```powershell
npm run dev
```

API at http://localhost:4000

> Data stored under `src/data/` on first run.

## GitHub Models Setup

1. Set your token in `.env`:

```
GITHUB_TOKEN=ghu_xxx
CHAT_MODEL=gpt-4o-mini
EMBEDDING_MODEL=text-embedding-3-small
# Optional override if needed:
# GITHUB_MODELS_BASE_URL=https://models.inference.ai.azure.com
BING_SEARCH_KEY=           # you need azure ai web services api
BING_SEARCH_ENDPOINT=https://api.bing.microsoft.com/v7.0/search
AI_PREFILTER=10            # top-N by cosine before LLM (default 10)
AI_WEIGHT_SIMILARITY=0.6   # blend weights
AI_WEIGHT_LLM=0.4
AI_CERT_DEBUG=1
```

2. Verify model access (route):

```
GET http://localhost:4000/api/ai/models/health
```

3. Or via script:

```powershell
npm run model:health
```
