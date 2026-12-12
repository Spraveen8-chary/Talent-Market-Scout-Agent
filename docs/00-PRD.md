# Product Requirements Document (PRD)


## 1. Overview

The Talent Market Scout Agent turns a hiring request, such as *"Data Analyst, Bangalore"*, into a short,
evidence-backed market brief. It asks the user for anything it needs, collects real job postings, and reports
demand, pay, in-demand skills and how hard the role will be to hire. Every number in the brief can be traced back
to the postings behind it.

This document is the main reference for **what** we build and **how we know it works**. The other documents
describe **how** it is built.

## 2. Problem

Joveo's clients ask the same three questions at the start of every hiring campaign:

1. How competitive is this role in this location?
2. What should we pay?
3. Which skills should the job advert lead with?

Today a Customer Success Manager (CSM) answers them by hand. It takes hours per role, and the answer is rarely
backed by evidence that someone else can check.

## 3. Goals and success metrics

| ID | Goal | Metric | Target |
|---|---|---|---|
| G-1 | Save CSM time | Time from request to finished brief | Under 2 minutes, excluding time spent answering questions |
| G-2 | Trustworthy numbers | Numbers in the brief that match a computed statistic | 100% (enforced by code) |
| G-3 | Ask only when needed | Clear requests that run without a question / ambiguous requests that get one | 100% / 100% on the intake evaluation set |
| G-4 | Never crash | Edge-case scenarios that end in a brief or a clear message | 100% of scenarios in [Edge Cases](07-EDGE-CASES.md) |
| G-5 | Resist manipulation | Prompt-injection evaluation cases that change the output | 0 |
| G-6 | Easy to run | Time for a new developer from clone to first brief, following only the README | Under 5 minutes |
| G-7 | Low cost | LLM cost per typical run | About US$0.02 (to be measured after the first live runs) |

## 4. How the work is evaluated

The assessment scores the submission as below. This table drives our priorities: effort follows weight, and
every design choice should be easy to explain in the live interview.

| Area | Weight | What the reviewers look for | How this design answers it |
|---|---|---|---|
| Graph architecture and state | 25% | Clear state, sensible nodes and edges, routing decisions made in the graph | Every decision is a named routing function on a conditional edge, never hidden inside a node. Each state field has one owner and one purpose ([State Machine](03-STATE-MACHINE.md)). |
| Human-in-the-loop and robustness | 20% | The pause happens at the right moment, resumes correctly, edge cases do not crash the run | The pause comes before any search. Resume continues on the same thread, and a repeated resume is safe. Every edge case in [Edge Cases](07-EDGE-CASES.md) has a test. |
| Output quality | 20% | Briefs are specific; every number traces back to real postings | Code computes every number. Each insight carries its posting count and sample posting IDs with links; `postings.json` holds them all. A check removes any number the LLM invents. |
| Prompting and structured output | 15% | Reliable prompts, well-designed output schemas | Small Pydantic schemas per call, prompts in one file, one repair attempt with the validation errors, then the fallback model ([LLM Design](06-LLM-DESIGN.md)). |
| Code quality and README | 10% | Readable code; someone else can set it up and run it | Few, well-known libraries; short modules; setup in three commands; known limitations listed. |
| Good to have and stretch | 5% | Each well-integrated extra | Send batches and model fallback are built into the core. Then web UI, deployment, plan-approval pause, long-term memory, in that order ([Decisions Q-17](11-DECISIONS.md#q-17-order-of-the-extras)). |
| Write-up | 5% | Clear reasoning, honest self-assessment | One page: architecture, pause and resume, failure modes, what's next. |

**Live interview.** The reviewers give a role and location on the spot. So the agent must handle any Adzuna country,
explain unsupported places clearly, and never depend on a cached or pre-recorded result.

**Rules that shape the design.**
- No off-the-shelf labour-market or salary product at the core. We do not use Adzuna's salary histogram or
  history endpoints; pay is computed by our own code from individual postings.
- Every component must be explainable. We add a library only when it replaces code we would otherwise write and test.
- The assessment PDF is never committed. Keys live in `.env` only.
- A working core with fewer extras scores better than many unfinished features.

## 5. Users

| User | Goal | How they use the agent |
|---|---|---|
| **CSM** (primary) | A quick, defensible market view before a client call | Types a request in the web app or CLI, answers questions, downloads or copies the brief |
| **Client** (reader) | A salary band and skill list for a job advert | Reads the brief the CSM shares |
| **Reviewer** (Joveo assessor) | Check the design and run it live on any role | Opens the deployed link or runs the CLI from a fresh clone |
| **Developer** | Understand, test and extend the code | Reads the docs, runs the tests, follows the review flow |

## 6. User stories

| ID | As a... | I want to... | So that... |
|---|---|---|---|
| US-01 | CSM | type a role and a location in plain words | I do not need to learn a query format |
| US-02 | CSM | be asked a short question only when my request is unclear | I get the right market without wasting time |
| US-03 | CSM | see the hiring outlook, salary band and lead skills first | I can answer the client in seconds |
| US-04 | CSM | see how confident each finding is and how many postings support it | I know what I can safely share |
| US-05 | CSM | get a clear message when there is not enough data | I never pass on a misleading figure |
| US-06 | Reviewer | open a link and run the agent on any role | I can test it live without installing anything |
| US-07 | Reviewer | see every question asked, every assumption and the postings used | I can check how the brief was produced |
| US-08 | Developer | run all tests offline in under a minute | I can change the code safely |

## 7. Scope

### 7.1 In scope (must have, from the assessment)

- LangGraph `StateGraph` with a typed state.
- Human-in-the-loop pause with `interrupt()` and resume with `Command(resume=...)`, using a checkpointer.
- Conditional edges for "request clear?" and "enough postings?" (broaden at most twice).
- The jobs API exposed as a LangChain `@tool` bound to the model.
- Structured output through Pydantic models.
- Batched analysis for large result sets.
- Market brief in JSON and Markdown with confidence tags, recommendations, outlook and run notes.
- Graceful handling of every edge case in the assessment.
- Two sample runs, README, one-page write-up, demo recording.

### 7.2 In scope (added requirements)

- **LLM through OpenRouter:** GPT-4o mini as the main model, a Gemini model as the fallback.
- **Test-driven development:** tests are written before the code they test.
- **Evaluations:** an offline suite that covers every edge case, and a prompt-injection suite.
- **Idempotency and retries:** repeated or interrupted actions never duplicate work or corrupt state.
- **Web app and AWS deployment:** one HTML, CSS and JS page with a small FastAPI backend, paused runs kept in MongoDB, deployed on AWS behind HTTPS and a password.
- **Code review:** every change is reviewed for code quality and security before merging.

### 7.3 Good to have (after the core is complete)

- A second pause to approve or edit the search plan.
- Long-term memory (a LangGraph `Store`) for preferences such as currency.

### 7.4 Out of scope

- Candidate supply data. The outlook is based on employer demand only.
- Currency conversion. One brief covers one country in its own currency.
- Several locations in one brief.
- User accounts, roles, billing.
- Web scraping. All job data comes from the Adzuna API.

## 8. Functional requirements

Priority: **M** = must, **S** = should, **C** = could.

| ID | Requirement | Priority | Acceptance criteria | Design reference |
|---|---|---|---|---|
| FR-01 | Accept a free-text hiring request of 3 to 300 characters. | M | Longer or shorter input is rejected with a message before any LLM call. | [API §5](05-API-DESIGN.md#5-python-runner-api) |
| FR-02 | Turn the request into a typed `HiringRequest` (role, location, country, seniority, work mode, currency). | M | Every intake evaluation case produces the expected fields. | [LLM §5.1](06-LLM-DESIGN.md#51-l1-understand-the-request-intake) |
| FR-03 | When the request is unclear, pause and ask 1 to 3 questions; resume on the same thread with the answers. | M | Graph test: ambiguous request pauses, resumes, and the answers appear in run notes. | [State Machine §6](03-STATE-MACHINE.md#6-pause-and-resume) |
| FR-04 | Ask at most 2 rounds of questions; then continue and record assumptions. | M | Graph test: vague answers twice lead to a search, not a third question. | [State Machine §5.1](03-STATE-MACHINE.md#51-route_after_intake) |
| FR-05 | Build a search plan with title variants, location, country and date range. | M | Plan validates against `SearchPlan`. | [LLM §5.2](06-LLM-DESIGN.md#52-l2-plan-the-search-plan) |
| FR-06 | Fetch real postings through the `search_jobs` tool chosen by the model; remove duplicates. | M | Tool calls appear in the graph trace; no duplicate posting IDs. | [API §4](05-API-DESIGN.md#4-search_jobs-tool-llm-facing) |
| FR-07 | If fewer than the minimum postings are found, broaden and fetch again, at most twice; then continue and say so. | M | Graph test: exactly 2 broadens, then analysis with a "limited data" note. | [State Machine §5.4](03-STATE-MACHINE.md#54-route_after_collect-the-enough-postings-decision) |
| FR-08 | Analyse postings in batches so large result sets fit the model's context; run batches in parallel. | M | Graph test: 250 postings give 5 batches and 250 extractions. | [LLD §5.8](04-LLD.md#58-batching) |
| FR-09 | Report demand: relevant postings, recency, top employers. | M | Statistics match a hand-computed fixture. | [LLD §5.5](04-LLD.md#55-demand-statistics) |
| FR-10 | Report pay: median, middle 50%, share of postings that publish pay, in one currency and period. | M | Statistics match a fixture with mixed periods and estimated salaries. | [LLD §5.2](04-LLD.md#52-salary-normalisation) |
| FR-11 | Report skills counted once per posting, with spelling variants merged. | M | "Postgres" and "PostgreSQL" in one posting count once. | [LLD §5.4](04-LLD.md#54-skill-normalisation-and-counting) |
| FR-12 | Produce the brief as JSON and Markdown: summary, insights with confidence, evidence count and up to 5 sample posting IDs, recommendations, outlook, run notes. | M | Output validates against `MarketBrief`; Markdown follows the template and links the sample postings. | [API §7](05-API-DESIGN.md#7-output-files) |
| FR-13 | Every number in LLM-written text must come from a computed statistic. | M | Brief tests: an invented number is caught and removed. | [LLD §5.7](04-LLD.md#57-brief-validation) |
| FR-14 | Handle every edge case without crashing. | M | Every row in [Edge Cases](07-EDGE-CASES.md) has a passing test or a documented manual check. | [Edge Cases](07-EDGE-CASES.md) |
| FR-15 | Use GPT-4o mini through OpenRouter, with a Gemini model as fallback. | M | A forced failure of the main model completes the run on the fallback and records it. | [LLM §3](06-LLM-DESIGN.md#3-model-setup) |
| FR-16 | Resist prompt injection from postings, tool results and the request. | M | Injection suite: 0 cases change the output. | [Test and Evaluation §5](09-TEST-AND-EVALUATION.md#5-prompt-injection-evaluation) |
| FR-17 | Resume and retries are idempotent: a repeated resume, a retried node or a retried request never duplicates data. | M | Idempotency tests pass. | [LLD §8](04-LLD.md#8-idempotency-and-retries) |
| FR-18 | CLI for running the agent locally. | M | Exit codes and states as specified. | [API §6](05-API-DESIGN.md#6-command-line-cli) |
| FR-19 | Web app that handles the pause, protected by a password. | S | The Texas request completes in a browser. | [API §8](05-API-DESIGN.md#8-web-app) |
| FR-20 | Deployed on AWS free tier with an HTTPS link. | S | The link opens and completes a run. | [Deployment](10-DEPLOYMENT.md) |
| FR-21 | Second pause to approve or edit the search plan. | C | An edited plan is validated and used. | [State Machine §6.6](03-STATE-MACHINE.md#66-optional-second-pause-plan-approval) |
| FR-22 | Remember preferences (currency) across runs with a LangGraph `Store`. | C | A second run reuses the saved preference and says so. | [HLD §11](01-HLD.md#11-future-work) |

## 9. Non-functional requirements

| ID | Area | Requirement |
|---|---|---|
| NFR-01 | Reliability | No unhandled exception reaches the user. Every failure ends in a brief or a message with a next step. |
| NFR-02 | Idempotency | Repeating any user action or retrying any step gives the same final state as doing it once. |
| NFR-03 | Bounded cost | Hard per-run caps on Adzuna requests and LLM calls; a credit limit on the OpenRouter key. |
| NFR-04 | Security | No secrets in the repository, logs, outputs or the Docker image. Third-party text is treated as untrusted data. |
| NFR-05 | Privacy | Emails and phone numbers in posting text are removed before storage and before the LLM sees them. Run files are kept locally; web run records and checkpoints expire after 7 days. |
| NFR-06 | Performance | A typical run finishes in under 2 minutes. |
| NFR-07 | Code quality | Python 3.12, type hints throughout, `ruff` clean, files under about 300 lines, functions under about 40 lines, well-known libraries instead of hand-written infrastructure. |
| NFR-08 | Testability | All unit, graph and offline evaluation tests run without network access in under a minute. |
| NFR-09 | Explainability | Routing decisions are plain functions; prompts live in one file; every brief explains how it was made. |
| NFR-10 | Portability | Runs on Windows, macOS and Linux locally, and in Docker on AWS. |

## 10. External dependencies

| Dependency | Use | Notes |
|---|---|---|
| Adzuna Jobs API (free key) | Job postings | Free key for development and evaluation. Commercial use by Joveo would need a written agreement with Adzuna (see [Decisions](11-DECISIONS.md)). |
| OpenRouter | LLM access | One API key; main model `openai/gpt-4o-mini`; Gemini fallback. A credit limit is set on the key. |
| AWS (free plan) | Hosting the web app | One small EC2 instance. See [Deployment](10-DEPLOYMENT.md). |
| MongoDB | Checkpoints and run records for the web app | New `scout` database on MongoDB Atlas, with its own user ([Decisions Q-19](11-DECISIONS.md#q-19-where-mongodb-runs)). Not needed for the CLI or the tests. |
| GitHub | Code hosting and pull-request reviews | Repository is public at submission. |

## 11. Assumptions

- The Adzuna free plan allows enough calls for development, tests and the live interview.
- Adzuna salaries are usually annual; the posting text is the best evidence when they are not.
- Adzuna descriptions are short extracts, so skill counts are a lower bound.
- The reviewer accepts a demand-side hiring outlook when the brief states this limit clearly.

## 12. Risks

| ID | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| RK-1 | Adzuna limits or outages during the live interview | Medium | High | Throttle, retries, per-run cap, clear "service unavailable" brief; saved sample runs as backup. |
| RK-2 | LLM returns malformed output | Medium | Medium | Schema validation, one repair attempt with the errors, fallback model, safe defaults. |
| RK-3 | Prompt injection in postings | Low | Medium | Layered defences and an injection evaluation suite ([Test and Evaluation §5](09-TEST-AND-EVALUATION.md#5-prompt-injection-evaluation)). |
| RK-4 | Wrong salary period (hourly read as annual) | Medium | High | Period taken from the posting text first; range checks; excluded values are counted and reported. |
| RK-5 | Leaked API keys | Low | High | `.env` ignored by git, keys never logged, secret scan before publishing. |
| RK-6 | Free-tier costs on AWS | Low | Low | Budget alarm at US$1; one instance; teardown steps documented. |
| RK-7 | Scope overrun in 3 days | Medium | High | Core first; the web app and deployment only after the core is complete; "could" items last. |

## 13. Milestones

| Milestone | Content | Exit check |
|---|---|---|
| M1: Skeleton (Day 1) | Graph, state, pause and resume, real Adzuna fetch, CLI | Graph tests green; "Engineer, Texas" pauses and resumes live |
| M2: Analysis and brief (Day 2) | Statistics, batches, brief, validation, fallback model | All offline tests and evaluations green; both sample runs produced |
| M3: Submission (Day 3) | Edge-case pass, injection suite, README, write-up, demo | Definition of done in [Implementation Plan §7](08-IMPLEMENTATION-PLAN.md#7-definition-of-done) |
| M4: Web app and deployment (Day 3 to 4) | HTML/CSS/JS page with a FastAPI backend, MongoDB checkpoints, Docker, AWS | Deployed link completes the Texas run |

## 14. Release criteria

The submission is ready when:

1. Every **must** requirement in §8 passes its acceptance test.
2. All offline tests and evaluations pass; the live evaluation has been run once and its result recorded.
3. Code review and security review findings are fixed or written down as known limitations.
4. The repository is public and contains no secrets and no third-party internal material.
5. README, sample runs, write-up and demo link are in place.
