# Talent Market Scout Agent: one-page write-up

**What it does.** A hiring manager types a role and a place. The agent asks a few questions if the request is vague,
reads live Adzuna postings, and returns a market brief: summary, findings with confidence and posting counts, a
suggested job title, salary band and top skills, and a hiring outlook with a one-line reason.

**Design.** A LangGraph state machine: intake, clarify, plan, fetch, analyse, aggregate, brief. Clarifying questions
use `interrupt()` and the run continues with `Command(resume=...)`, so a paused run keeps its state. The model
reaches Adzuna only through a `search_jobs` tool, which returns a short text summary to the model and the full
postings to the graph, so the model never has to copy data. Postings are analysed in parallel batches
(at most four at once).

**Where the model is and is not trusted.** The model decides what a request means, which postings are relevant, which
skills a posting names, and how to word the brief. Code computes every number: counts, the salary median and middle
50%, employer spread, confidence (from how many postings back a finding) and the sample postings linked as evidence.
Each drafted sentence is checked against the computed statistics; a finding with a number that is not in the data is
dropped and replaced by a templated one, and the run notes say so. Adzuna's own salary estimates are excluded from pay
figures, and no band is shown with fewer than five real salaries.

**Reliability.** Adzuna calls are throttled, cached per run and capped at 30 requests; 429 and 5xx responses are
retried with backoff. A model answer that fails validation is sent back once with the error. If the main model
fails, a fallback model takes over. A bad key stops the run with a clear message rather than retrying. If too few
postings come back, the search is widened (longer window, more general title) up to twice, and the brief says so.
With zero postings the output is an explicit "no market data" brief, not an invented one.

**Safety.** Posting text and user input are wrapped as data and the prompts say never to follow instructions inside
them. Emails, phone numbers and links are masked in posting text before the model sees it, output is HTML-escaped,
keys are never logged, and the web page renders all text with `textContent` under a strict content security policy.

**Honest limits.** Adzuna gives short description snippets, so skill counts understate real demand. Most postings in
some markets hide salary (7% in the Bangalore sample), so pay findings there are marked Low confidence. The data is a
sample of postings, not the whole market.

**Samples.** `samples/data-analyst-bangalore` (clear request) and `samples/engineer-texas` (ambiguous: the agent asks
what kind of engineer and which city). The web app runs the same graph behind a simple page.
