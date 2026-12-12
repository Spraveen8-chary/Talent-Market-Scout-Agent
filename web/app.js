"use strict";
const $ = (id) => document.getElementById(id);
const STAGES = {
  intake: "Reading your request", clarify: "Waiting for your answers", plan: "Planning the search",
  fetch_agent: "Choosing searches", tools: "Fetching job postings", collect: "Collecting postings",
  broaden: "Too few postings, widening the search", analyse_batch: "Reading postings",
  aggregate: "Computing statistics", write_brief: "Writing the brief",
};

function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}
function setStatus(text, isError) {
  const s = $("status");
  s.textContent = text;
  s.className = isError ? "error" : "";
}
async function api(path, body) {
  const res = await fetch(path, body === undefined ? {} : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Something went wrong. Please try again.");
  return data;
}

async function poll(runId) {
  for (;;) {
    const run = await api(`/api/runs/${runId}`);
    if (run.status === "running") {
      setStatus((STAGES[run.stage] || "Working") + " ...");
    } else if (run.status === "needs_input") {
      return showQuestions(runId, run.questions);
    } else if (run.status === "done") {
      setStatus("");
      return showBrief(run);
    } else {
      throw new Error(run.error || "The run failed.");
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
}

function showQuestions(runId, questions) {
  setStatus("");
  const box = $("questions");
  box.replaceChildren();
  questions.forEach((q, i) => {
    const wrap = el("div", undefined, "q");
    const label = el("label", q);
    label.htmlFor = `a${i}`;
    const input = el("input");
    input.id = `a${i}`;
    input.maxLength = 200;
    wrap.append(label, input);
    box.append(wrap);
  });
  const form = $("ask");
  form.hidden = false;
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const answers = [...box.querySelectorAll("input")].map((i) => i.value.trim());
    form.hidden = true;
    setStatus("Working ...");
    try {
      await api(`/api/runs/${runId}/answers`, { answers });
      await poll(runId);
    } catch (e) { fail(e); }
  };
  box.querySelector("input").focus();
}

function money(band) {
  const f = (n) => new Intl.NumberFormat(band.currency === "INR" ? "en-IN" : "en-US").format(n);
  return `${f(band.low)} to ${f(band.high)} ${band.currency} per year (${band.sample_size} postings)`;
}

function showBrief(run) {
  const b = run.brief, out = $("brief");
  out.replaceChildren();
  out.append(el("h2", `${b.role}${b.location ? ", " + b.location : ""}`));
  if (b.no_data) {
    out.append(el("p", b.summary));
  } else {
    const r = b.recommendations;
    const glance = el("dl", undefined, "glance");
    [
      ["Hiring outlook", `${b.outlook.rating}: ${b.outlook.reason}`],
      ["Salary band", r.salary_band ? money(r.salary_band) : r.salary_band_note || "Not enough data"],
      ["Lead with these skills", r.top_skills.join(", ") || "Not enough data"],
      ["Suggested job title", r.job_title],
    ].forEach(([k, v]) => { const d = el("div"); d.append(el("dt", k), el("dd", v)); glance.append(d); });
    out.append(glance, el("h2", "Summary"), el("p", b.summary), el("h2", "Key findings"));
    const list = el("ul");
    b.insights.forEach((i) => {
      const li = el("li", i.finding + " ");
      li.append(el("span", `${i.confidence} confidence, ${i.evidence_postings} postings`, "tag"));
      list.append(li);
    });
    out.append(list);
  }
  const n = b.run_notes;
  out.append(el("h2", "How this brief was made"));
  const notes = el("ul", undefined, "notes");
  notes.append(el("li", `Adzuna lists ${n.adzuna_total_matches} matches; ${n.unique_postings_fetched} unique postings were read, ` +
    `${n.postings_relevant} matched the role, ${n.salary_samples} published a salary.`));
  n.assumptions.forEach((a) => notes.append(el("li", `Assumption: ${a}`)));
  n.warnings.forEach((w) => notes.append(el("li", `Note: ${w}`)));
  out.append(notes, el("p", "Jobs data by Adzuna (adzuna.com).", "notes"));

  const actions = el("div", undefined, "actions");
  const dl = (name, text, type) => {
    const a = el("a", `Download ${name}`);
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    return a;
  };
  actions.append(dl("brief.json", JSON.stringify(b, null, 2), "application/json"),
    dl("brief.md", run.markdown, "text/markdown"));
  out.append(actions);
  out.hidden = false;
}

function fail(e) {
  setStatus(e.message, true);
  $("go").disabled = false;
}

$("start").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  $("brief").hidden = true;
  $("ask").hidden = true;
  $("go").disabled = true;
  setStatus("Starting ...");
  try {
    const { run_id } = await api("/api/runs", { request: $("request").value.trim() });
    await poll(run_id);
  } catch (e) { fail(e); return; }
  $("go").disabled = false;
});
