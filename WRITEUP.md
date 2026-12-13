# Talent Market Scout Agent: write-up

## Architecture

The agent is one LangGraph `StateGraph` over a typed state (`ScoutState` in `src/scout/models.py`).

```text
intake -> (clear?) -> plan -> approve_plan -> fetch_agent <-> tools -> collect -> (enough?) -> analyse_batch x N -> aggregate -> (enough match?) -> write_brief
  ^         |           ^         |  (optional pause)  ^                        |                                   |
  |         v           +---------+  (change asked)    |                        v                                   |
  +--- clarify (pause)                                 +------- broaden <-------+-----------------------------------+  (at most twice)
```

- **intake** turns the request into a `HiringRequest` (role, location, country, seniority, currency) and decides
  whether it is clear. Structured output, never free text.
- **plan** writes a `SearchPlan`: title variants, place, days back and a target count.
- **fetch_agent** is the tool-calling step. The model is bound to a `search_jobs` `@tool` (Adzuna) and decides which
  searches to run. The tool returns a short text summary to the model and the parsed postings as an artifact, so the
  model never has to copy data. If the model makes no call, the plan is used instead.
- **approve_plan** is an optional second pause (off by default) that shows the plan and lets the person approve it
  or ask for a change, which sends the graph back to `plan`.
- **collect** merges and de-duplicates postings. The routing function after it is the second decision: at least 30
  postings, otherwise **broaden** (wider titles, longer window) and fetch again, at most twice, then continue
  with what we have and say so in the brief. Only postings not analysed in an earlier round go to analysis.
- **analyse_batch** runs once per batch of 20 postings through the `Send` API, four at a time. The model marks
  relevance and lists skills named in each posting. Missing or invented posting IDs are corrected in code.
- **aggregate** is plain Python: counts, recency, top employers, salary median and middle 50% in one currency and
  period, and skills counted once per posting with spelling variants merged. If fewer than 30 postings match the
  role, the graph goes back to **broaden** while rounds are left, because a search can return many postings for
  other jobs.
- **write_brief** asks the model for wording only (`BriefDraft`), checks every number it wrote against the computed
  statistics, retries once with the problems listed, then assembles the final `MarketBrief`. Confidence, posting
  counts, the salary band, the outlook rating and the sample postings all come from code. The rating rule: Hard to
  fill at 150 or more relevant postings with at least 40% from the last 7 days; Competitive at 15 or more employers or
  50 or more postings; Favourable otherwise.

Why this shape: the two decisions the brief asks for are routing functions on conditional edges, so they are visible
in the graph. The model is used where judgement is needed (meaning, relevance, skills, wording) and code is used for
every number, so each figure can be traced to `postings.json`.

## Human-in-the-loop

`clarify` calls `interrupt()` with 1 to 3 questions when intake marks the request unclear, for example "Engineer,
Texas". The run is checkpointed (MemorySaver for the command line, MongoDB for the web app) under a thread id. The
command line or the web page sends the answers back with `Command(resume={"answers": [...]})` on the same thread.
`clarify` adds them to state and the graph returns to intake with them. A vague answer can trigger one more round.
After two rounds the agent proceeds with its best reading and records the assumptions in the run notes. Code before
`interrupt()` has no side effects, because LangGraph re-runs the node from the top on resume.

A second, optional pause shows the search plan (titles, place, days back, target) before anything is fetched. The
person approves it, or types a change such as "also search BI Analyst", and the agent writes a new plan and asks
again, up to twice. It is off by default (`--review-plan` on the command line, a checkbox on the page).

A LangGraph `Store` keeps the country and currency from a person's last run, keyed by a random id the browser
generates. When a later request does not make the country clear, `intake` fills it in and adds a run note saying so.

## Failure modes

- **Skills are undercounted.** Adzuna returns short description snippets, not full job descriptions, so many skills
  are never seen. The brief says the counts are a lower bound.
- **Salary is often missing.** In Indian cities only 5 to 15% of postings show pay. Below 5 usable salaries there is no
  band, and the brief says how many there were. Adzuna's own estimated salaries are excluded on purpose.
- **The outlook is a proxy.** Job postings measure demand, not the supply of candidates, so "Favourable" or "Hard to
  fill" is rated from posting volume, employer spread and recency only. With fewer than 30 relevant postings the page
  marks it as directional.
- **Relevance is the model's call.** A niche title (for example "Forward deployed engineer") can match many loosely
  related postings, and the model may keep or drop borderline ones inconsistently between runs.
- **Speed.** A run takes one to two minutes: Adzuna calls are paced for the free plan, and reading 200 to 400 postings
  takes several model calls.
- **The web app keeps run views in memory.** Checkpoints survive a restart in MongoDB, but a page that was waiting
  for a result must start again.

## What's next

1. A database-backed `Store`. The saved preferences live in memory, so they last until the server restarts.
2. Full job descriptions (from the posting page, where the terms allow it) for better skill counts.
3. A supply signal, such as candidate counts from a resume database, to judge the outlook from both sides.
4. A small evaluation set of requests with checked answers, run on every change to the prompts.
