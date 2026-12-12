# Decisions

Questions that came up before the build, and what we chose. Each answer was agreed with the project owner on 12 Dec 2026.

### Q-01 Fallback model

**B: Gemini 3.5 Flash** (owner, 12 Dec 2026). Reason: 2.5 Flash often returns "unavailable". The exact OpenRouter ID (expected `google/gemini-3.5-flash`) is confirmed on Day 1 with a live tool-calling and structured-output smoke test.

### Q-02 Who handles the fallback

**A: our code** (`with_fallbacks`).

### Q-03 Supported countries

**B: India, US and UK tested in depth**; other Adzuna countries allowed with a "less tested" note; unsupported places get a clear brief.

### Q-04 Adzuna limits and terms

**A: free key.** Assumed limit: about 25 requests per minute and 250 per day (Adzuna's usual free-key limits); confirm on the Adzuna dashboard. With 250 per day, live tests use recorded responses, and live evaluation is not run on the interview day.

### Q-05 Web UI

**D: plain HTML, CSS and JS with a small FastAPI backend** (owner, 12 Dec 2026). Design: [API Design §8](05-API-DESIGN.md#8-web-app).

### Q-06 AWS shape

**A: EC2 with Docker.** The account is about one month old, so it is on the new free plan (credits for 6 months). It already runs eduflex; see Q-20.

### Q-07 HTTPS and domain

**A: Caddy with an `sslip.io` name.**

### Q-08 Checkpointer

**C: MongoDB** (owner, 12 Dec 2026). `MongoDBSaver` in the app, `MemorySaver` in tests. Run records live in the same database. Location: Q-19.

### Q-09 What must be idempotent

**A: resume, node retries, HTTP retries, file writes.**

### Q-10 Prompt-injection testing

**A: offline suite on every PR plus a small live suite.**

### Q-11 Spending limits

**A: OpenRouter key limit US$5; AWS budget alarm US$1.** The free-plan credits are shared with eduflex, so the alarm watches the whole account.

### Q-12 Python tools

**A: Python 3.12, `uv`, `ruff`, `pytest`.**

### Q-13 Branches and pull requests

**A: one branch and PR per milestone.**

### Q-14 When the repository becomes public

**A: private until submission**, then public after a secret scan.

### Q-15 Continuous integration

**A: one GitHub Actions job.**

### Q-16 Personal data in postings

**A: mask emails and phone numbers.**

### Q-17 Order of the extras

**A.** Send and fallback in the core, then web UI, deployment, plan-approval pause, long-term memory.

### Q-18 Tracing numbers to postings

**A: count plus up to 5 sample posting IDs per insight**, linked in the Markdown.

### Q-19 Where MongoDB runs

**Atlas** (owner, 12 Dec 2026): a new database `scout` on the owner's MongoDB Atlas account, with user `scout_app` limited to `readWrite` on `scout`. The instance's Elastic IP is added to Atlas network access. The connection string uses `mongodb+srv://` (TLS) and lives only in the server's `.env`.

### Q-20 Sharing the EC2 instance with eduflex

**A** (owner, 12 Dec 2026): a new small instance (`t3.micro`), separate from eduflex, with its own security group and key pair. Torn down after the review.
