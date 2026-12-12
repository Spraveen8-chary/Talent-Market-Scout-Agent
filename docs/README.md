# Talent Market Scout Agent: Design Documents

This folder holds the design of the Talent Market Scout Agent. The documents are written before the code.
They are the single source of truth for how the agent works and why.

## 1. What the agent does

A Customer Success Manager (CSM) types a hiring request such as *"Data Analyst, Bangalore"*.
The agent asks the user a few questions if the request is unclear, collects real job postings from
the Adzuna jobs API, analyses them, and returns a short market brief. The brief says how many jobs
are open, what they pay, which skills employers want, and how hard the role will be to hire.

## 2. Document map

Start with the PRD: it is the main document. Then read the rest in order; each one builds on the one before it.

| # | Document | Answers the question | Main readers |
|---|---|---|---|
| 0 | [Product Requirements (PRD)](00-PRD.md) | What must the product do, how is it scored, and how do we know it works? | Everyone |
| 1 | [High-Level Design](01-HLD.md) | What are we building, from which parts, and why? | Everyone |
| 2 | [Agent Workflow](02-AGENT-WORKFLOW.md) | What happens, step by step, during a run? | Everyone |
| 3 | [State Machine](03-STATE-MACHINE.md) | What data does the agent carry, and how does it move between steps? | Developers |
| 4 | [Low-Level Design](04-LLD.md) | Which modules, functions, data models and algorithms do we write? | Developers |
| 5 | [API Design](05-API-DESIGN.md) | Which interfaces exist: jobs API, tool, Python, CLI, output files? | Developers |
| 6 | [LLM Design](06-LLM-DESIGN.md) | Where do we call the language model, with which prompt and schema? | Developers, reviewers |
| 7 | [Edge Cases](07-EDGE-CASES.md) | What happens when input, data, or services go wrong? | Developers, testers |
| 8 | [Implementation Plan](08-IMPLEMENTATION-PLAN.md) | In what order do we build it, and how do we check each step? | Developers |
| 9 | [Test and Evaluation](09-TEST-AND-EVALUATION.md) | How do we test first, prove the edge cases and resist prompt injection? | Developers, reviewers |
| 10 | [Deployment](10-DEPLOYMENT.md) | How is the web app hosted on AWS, safely and for free? | Developers |
| 11 | [Decisions](11-DECISIONS.md) | Which questions are open or decided, with examples and recommendations? | Everyone |

## 3. Document conventions

- **Status values:** *Draft* (open for change), *In review*, *Approved* (change only with a note in the change log).
- **Requirement words:** *must* means required for submission. *Should* means recommended. *May* means optional.
- **Numbers:** every limit and threshold is defined once, in [LLD §6 Constants](04-LLD.md#6-constants).
  Other documents link to it instead of repeating the value.
- **Diagrams:** written in Mermaid, so GitHub renders them and they stay editable as text.
- **IDs:** requirements use `FR-xx` and `NFR-xx`, edge cases `EC-xx`, design decisions `DD-xx`, open questions `Q-xx`.

## 4. Glossary

| Term | Meaning |
|---|---|
| **Agent** | The program that takes a hiring request and produces a market brief. |
| **Brief** | The final output: summary, insights, recommendations, hiring outlook and run notes, in JSON and Markdown. |
| **CSM** | Customer Success Manager at Joveo. The main user of the brief. |
| **Graph** | The LangGraph `StateGraph` that defines the steps (nodes) and the paths between them (edges). |
| **Node** | One step in the graph, written as a Python function. |
| **Conditional edge** | A path between nodes that is chosen at run time by a routing function. |
| **State** | The typed data object that every node reads from and writes to. |
| **Interrupt** | A pause in the graph that waits for user input, created with `interrupt()`. |
| **Checkpointer** | The component that saves the state after each step, so a paused run can resume. |
| **Thread** | One run of the agent, identified by a `thread_id`. |
| **Tool** | A Python function the language model can decide to call. Here: `search_jobs`. |
| **Posting** | One job advert returned by the jobs API. |
| **Disclosed salary** | A salary written by the employer. Adzuna's own estimates are *not* disclosed salaries. |
| **P25 / P75** | The 25th and 75th percentile. The range between them is the "middle 50%". |
| **Confidence tag** | High, Medium or Low, set on every insight from the number of postings behind it. |
| **Broaden** | Widen a search (more titles, wider area, older postings) when too few postings are found. |

## 5. Open questions

All open questions, with examples and recommendations, are in [Decisions](11-DECISIONS.md). Decided so far:

| ID | Decision |
|---|---|
| Q-01, Q-02 | LLM through OpenRouter: GPT-4o mini main, Gemini 3.5 Flash fallback, switched by our code. |
| Q-05 | Web app: plain HTML, CSS and JS with a small FastAPI backend. |
| Q-06, Q-07 | One EC2 instance with Docker; Caddy for HTTPS and the password. |
| Q-08 | Checkpoints in MongoDB for the web app; `MemorySaver` for the CLI and tests. |
| Q-03, Q-04, Q-09 to Q-18 | As recommended in [Decisions](11-DECISIONS.md). |
| Q-19 | MongoDB Atlas: a new `scout` database with its own user. |
| Q-20 | A new small EC2 instance, separate from eduflex. |

All questions are decided.

## 6. Change log

| Version | Date | Change |
|---|---|---|
| 0.1 | 12 Dec 2026 | First full draft of all design documents. |
| 0.2 | 12 Dec 2026 | Added PRD (with the assessment's scoring), Test and Evaluation, Deployment and Decisions. OpenRouter models, idempotency rules, posting-level evidence on insights. |
