# DESIQO AI module (local)

## Setup (Windows, Command Prompt)
    python -m venv .venv
    .venv\Scripts\activate
    pip install -r requirements.txt
    copy .env.example .env
    setx GEMINI_API_KEY "your-key"      (then open a NEW terminal and activate again)

Mac/Linux: `source .venv/bin/activate`, `cp .env.example .env`, `export GEMINI_API_KEY=your-key`.

## Run
    python -m pytest                      (no key needed, uses a fake client)
    uvicorn app.main:app --reload         (open http://127.0.0.1:8000/docs)
    python run_samples.py                 (second terminal; writes outputs/)

Check http://127.0.0.1:8000/health shows "api_key_set": true.

## Layout
- app/ai: Gemini client, retry queue, usage log, privacy screen
- app/agents: prompts, schemas, code checks
- samples: 5 research and 2 content test inputs

## Limits
- Local pilot code: no authentication. Run on 127.0.0.1 only.
- The privacy screen catches obvious patterns only. A person must confirm inputs are public or pre-approved.
- Queue assumes a single server process.
- estimated_cost is not logged (free tier), and retried requests count against quota.
