# Talent Market Scout Agent

Give it a hiring request such as "Data Analyst, Bangalore". It asks a few questions if the request is unclear,
pulls live job postings from Adzuna, reads them, and writes a short market brief: demand, pay, the skills employers
ask for, a suggested job title and salary band, and a hiring outlook (Favourable, Competitive or Hard to fill).

The brief comes out as JSON and Markdown. Every number in it is computed by code from the postings. The model
writes the wording, and any sentence whose numbers do not match the data is removed.

## How it works

A LangGraph state machine with these steps:

1. **Intake**: turns the request into a role, place and country, or decides it needs questions.
2. **Clarify**: asks 1 to 3 questions with `interrupt()` and continues with `Command(resume=...)`. At most two rounds.
3. **Plan and fetch**: the model calls a `search_jobs` tool (Adzuna) for each title variant. If there are too few
   postings, the search is widened up to two times.
4. **Analyse**: postings are read in parallel batches. The model marks relevance and lists skills named in the text.
5. **Aggregate**: code computes counts, salary median and middle 50%, top employers and skills.
6. **Brief**: the model drafts the text, code checks it against the statistics and fills in confidence and sample
   postings with links.

More detail is in [docs/](docs/README.md).

## Setup

You need Python 3.12 and [uv](https://docs.astral.sh/uv/).

```bash
uv sync
cp .env.example .env     # then fill in the keys
```

| Key | Where to get it |
|---|---|
| `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` | Free at https://developer.adzuna.com/ |
| `OPENROUTER_API_KEY` | https://openrouter.ai/ (default model `openai/gpt-4o-mini`) |
| `GEMINI_API_KEY` | https://aistudio.google.com/ (used for any `gemini-*` model, also as the fallback) |

Set `LLM_MODEL` and `FALLBACK_MODEL` in `.env` to choose models. Keys live only in `.env`, which is not committed.

## Run

Command line:

```bash
uv run python -m scout "Data Analyst, Bangalore"
uv run python -m scout "Engineer, Texas" --answer "Software engineer" --answer "Austin"
```

Files are written to `runs/<request>/` (change with `--out`): `brief.json`, `brief.md`, `run.json` (how the run
went) and `postings.json` (the evidence). Without `--answer`, questions are asked in the terminal. Add `--review-plan` to see the search plan and approve or change it before anything is fetched.

Web page:

```bash
uv run uvicorn scout.server:make_app --factory --port 8000
```

Open http://localhost:8000. Set `MONGODB_URI` to keep paused runs across restarts.

## Samples

[samples/](samples/) holds two real runs: a clear request (`data-analyst-bangalore`) and an ambiguous one
(`engineer-texas`, which asks what kind of engineer and where in Texas).

## Tests

```bash
uv run pytest        # no network needed
uv run ruff check .
```

The tests use scripted stand-ins for the model and the jobs API. They cover the graph, retries, the statistics,
brief checking, prompt-injection text in postings, and the web API.

## Limits

- Adzuna returns short description snippets, so skill counts are a lower bound.
- Many postings do not publish a salary. The brief says how many did, and shows no band if there are fewer than 5.
- The free Adzuna plan has a daily call limit; each run is capped at 30 requests.

## Deploy

[docs/10-DEPLOYMENT.md](docs/10-DEPLOYMENT.md) describes running it on a small AWS instance behind Caddy with
`docker compose up -d --build`.

Jobs data by [Adzuna](https://www.adzuna.com).
