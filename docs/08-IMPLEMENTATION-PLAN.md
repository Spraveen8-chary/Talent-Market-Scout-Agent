# Implementation Plan


## 1. Purpose

This document sets the build order. Each step ends with a **check**: a concrete test or command that must pass
before the next step starts. Work is committed after every passing check, with a short, plain commit message.

## 2. Guiding rules

1. **Working core first.** A working core beats many unfinished features. Extras start only after step 14.
2. **Test first.** Every step starts with a failing test, then the code, then a tidy-up ([Test and Evaluation §2](09-TEST-AND-EVALUATION.md#2-test-driven-workflow)).
3. **One step, one check, one commit.** Commit messages are short and plain.
4. **One branch per milestone** (`feat/graph-skeleton`, `feat/analysis`, `feat/finish`, `feat/web-deploy`), merged to `main` locally, no pull requests. Each branch passes the quality gates in [Test and Evaluation §9](09-TEST-AND-EVALUATION.md#9-quality-gates-for-every-branch) before merging.
5. **No network in unit tests.** Live calls happen only in the smoke runs and `pytest -m live`.
6. **Secrets never enter git.** `.gitignore` is the first file committed. The assessment document and the local `.agent/` folder are never committed.

## 3. Day 1: skeleton end to end

| # | Step | Check |
|---|---|---|
| 1 | Repo setup: `.gitignore` (`.env`, `.venv/`, `__pycache__/`, `runs/`), `.env.example`, `pyproject.toml` with pinned versions, empty package. | `git status` does not list `.env`. `pip install -e .` works. |
| 2 | Settle Decisions Q-03 and Q-04: call Adzuna once by hand, confirm the response fields, the supported countries, and the call limits on the dashboard. Update [LLD §6](04-LLD.md#6-constants) if needed. | Fields in [API Design §3.2](05-API-DESIGN.md#32-response-fields-we-use) match a real response, saved as `tests/fixtures/adzuna_sample.json` (keys removed). |
| 3 | `config.py`, `models.py`, `adzuna.py` with retries, throttle, budget, cache and redaction. | `test_adzuna.py` passes. `python -m scout.adzuna "data analyst" Bangalore in` prints a count and 5 titles. |
| 4 | Confirm the OpenRouter model IDs with a live tool-call smoke test. Graph v0: `intake` → `clarify` → `plan` → `fetch_agent` ⇄ `tools` → `collect` → END. | `test_graph.py`: a clear request never pauses; an ambiguous request pauses, then resumes on the same `thread_id` and reaches `collect`. |
| 5 | `runner.py` and a minimal CLI. | Live: `python -m scout "Engineer, Texas"` shows questions, accepts answers, resumes, and prints the number of unique postings fetched. |

## 4. Day 2: analysis and brief

| # | Step | Check |
|---|---|---|
| 6 | `stats.py`: dedupe, salary normalisation, percentiles, skills, demand, confidence. | `test_stats.py` passes, including the boundary cases in [LLD §10](04-LLD.md#11-test-plan). |
| 7 | `broaden` node and `route_after_collect`. | `test_graph.py`: a fake tool that returns 3 postings causes exactly 2 broadens, then analysis, with a "low data" note. Zero postings gives a no-data brief. |
| 8 | `analyse_batch` with `Send`, and `aggregate`. | `test_graph.py`: 120 fake postings give 3 batches and 120 extractions. Missing IDs are handled. |
| 9 | `write_brief` with validation and the retry message; `render.py`. | `test_brief.py` passes. JSON round-trips. Markdown has every section. |
| 10 | Full live run on both sample requests. | Both runs finish. Each number in the brief can be found in `postings.json` by hand for at least 3 insights. |

## 5. Day 3: finish and submit

| # | Step | Check |
|---|---|---|
| 11 | Edge-case pass: run a niche role, a small town, a vague answer, and a bad Adzuna key. | No crash. Each brief or error message matches [Edge Cases](07-EDGE-CASES.md). |
| 12 | Save the two sample runs: `samples/data-analyst-bangalore/` and `samples/engineer-texas/`. | Each folder has `brief.json`, `brief.md`, `run.json`, `postings.json`. The Texas run shows the questions and answers. |
| 13 | README (what it does, setup, how to run, known limitations), `WRITEUP.md` (1 page), demo recording (2 to 3 minutes). | A fresh clone plus `.env` runs in under 5 minutes following only the README. |
| 14 | Final security pass and publish. | `git log -p` contains no keys. Sample files contain no keys. The repository is made **public**. |

## 6. Extras (only after step 14)

In order of value for effort. Each one is a separate commit and must not break the core tests.

| # | Extra | Check |
|---|---|---|
| E1 | Web app: HTML/CSS/JS page and FastAPI backend with MongoDB checkpoints ([API §8](05-API-DESIGN.md#8-web-app)). | The Texas request completes in the browser; a double-click on Continue resumes once; `test_web.py` passes. |
| E2 | Plan-approval pause (`--review-plan`). | A change request produces a new plan before anything is fetched (`test_graph.py`). |
| E3 | Deploy on AWS behind HTTPS and a password ([Deployment](10-DEPLOYMENT.md)). | The link opens and completes a run; the smoke check passes. |
| E4 | LangGraph `Store` that remembers the country (and currency) per browser. | A later run with no country reuses it and says so in the run notes (`test_graph.py`). |

## 7. Definition of done

The submission is done when all of these are true:

- [ ] All offline tests and evaluations pass with no network access; coverage targets met.
- [ ] Every edge case EC-01 to EC-74 has a passing test or a documented manual check.
- [ ] The prompt-injection suite passes offline; the live run shows 0 canary leaks.
- [ ] Code review and security review findings are fixed or listed as known limitations.
- [ ] Both sample runs are in `samples/` with all four files.
- [ ] Every routing decision is a conditional edge in the graph.
- [ ] The pause uses `interrupt()` and resumes with `Command(resume=...)` on a checkpointed thread.
- [ ] The jobs API is a `@tool` bound to the model.
- [ ] The brief is built from Pydantic models.
- [ ] README, `.env.example`, write-up and demo link are ready.
- [ ] No secrets in the repository (history scanned). The repository is public.
- [ ] Extras: the web app runs on the deployed link and passes the smoke check in [Deployment §6](10-DEPLOYMENT.md#6-deploy-and-update).
