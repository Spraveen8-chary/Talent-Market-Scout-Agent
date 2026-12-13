# Decisions

The main technical choices and the reason for each.

### Q-01 Fallback model

**Gemini 3.5 Flash.** Gemini 2.5 Flash often returned "unavailable". The model must support tool calling and
structured output.

### Q-02 Who handles the fallback

**Our code** (`with_fallbacks`), so the switch is visible in the run notes.

### Q-03 Supported countries

**India, the US and the UK are tested in depth.** Other Adzuna countries are allowed with a "less tested" note;
unsupported places get a clear brief.

### Q-04 Adzuna limits and terms

**Free key**, about 25 requests per minute and 250 per day. Calls are paced, and tests use recorded responses.

### Q-05 Web UI

**Plain HTML, CSS and JS with a small FastAPI backend.** Design: [API Design §8](05-API-DESIGN.md#8-web-app).

### Q-06 AWS shape

**One EC2 instance with Docker.**

### Q-07 HTTPS and domain

**Caddy with an `sslip.io` name.**

### Q-08 Checkpointer

**MongoDB.** `MongoDBSaver` in the web app, `MemorySaver` in the CLI and tests. Run records live in the same
database. Location: Q-19.

### Q-09 What must be idempotent

**Resume, node retries, HTTP retries and file writes.**

### Q-10 Prompt-injection testing

**An offline suite on every change plus a small live suite.**

### Q-11 Spending limits

**OpenRouter key limit US$5; AWS budget alarm US$1.**

### Q-12 Python tools

**Python 3.12, `uv`, `ruff`, `pytest`.**

### Q-15 Continuous integration

**One GitHub Actions job.**

### Q-16 Personal data in postings

**Emails and phone numbers are masked.**

### Q-18 Tracing numbers to postings

**A count plus up to 5 sample postings per insight**, linked in the Markdown.

### Q-19 Where MongoDB runs

**MongoDB Atlas**: a database `scout` with a user `scout_app` limited to `readWrite` on `scout`. The instance's
Elastic IP is added to Atlas network access. The connection string uses `mongodb+srv://` (TLS) and lives only in the
server's `.env`.

### Q-20 A separate instance

**A new small instance (`t3.micro`)** with its own security group and key pair, so the app shares nothing with other
workloads in the account.
