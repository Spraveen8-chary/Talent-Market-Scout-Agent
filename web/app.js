"use strict";
const $ = (id) => document.getElementById(id);
const STEP_OF = {
  intake: "understand", clarify: "understand", plan: "understand",
  fetch_agent: "find", tools: "find", collect: "find", broaden: "find",
  analyse_batch: "read", aggregate: "compute", write_brief: "write",
};
const ORDER = ["understand", "find", "read", "compute", "write"];
const MESSAGES = {
  understand: "Understanding your request",
  find: "Fetching live job postings (this part is paced to respect the jobs API)",
  read: "Reading each posting for relevance and skills",
  compute: "Computing counts and salary figures",
  write: "Writing the brief and checking every number against the data",
};

function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}
async function api(path, body) {
  const res = await fetch(path, body === undefined ? {} : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Please enter a role and a place, for example \"Data Analyst, Bangalore\".");
  return data;
}

function setStep(step) {
  $("progress").hidden = false;
  const at = ORDER.indexOf(step);
  document.querySelectorAll("#steps li").forEach((li) => {
    const i = ORDER.indexOf(li.dataset.step);
    li.className = i < at ? "done" : i === at ? "now" : "";
  });
  $("status").textContent = MESSAGES[step] || "Working";
}
function showError(message) {
  $("progress").hidden = true;
  const box = $("error");
  box.textContent = message;
  box.hidden = false;
  $("go").disabled = false;
}

async function poll(runId) {
  for (;;) {
    const run = await api(`/api/runs/${runId}`);
    if (run.status === "running") {
      setStep(STEP_OF[run.stage] || "understand");
    } else if (run.status === "needs_input") {
      return showQuestions(runId, run.questions);
    } else if (run.status === "done") {
      $("progress").hidden = true;
      $("go").disabled = false;
      return showBrief(run);
    } else {
      throw new Error(run.error || "The run failed. Please try again.");
    }
    await new Promise((r) => setTimeout(r, 1200));
  }
}

function showQuestions(runId, questions) {
  $("progress").hidden = true;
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
    setStep("understand");
    try {
      await api(`/api/runs/${runId}/answers`, { answers });
      await poll(runId);
    } catch (e) { showError(e.message); }
  };
  box.querySelector("input").focus();
}

function money(band) {
  const f = (n) => new Intl.NumberFormat(band.currency === "INR" ? "en-IN" : "en-US").format(n);
  return [`${f(band.low)} to ${f(band.high)}`, `${band.currency} per year, middle half of ${band.sample_size} postings that list pay`];
}

function rec(title, big, small) {
  const d = el("div", undefined, "rec");
  d.append(el("h3", title), big);
  if (small) d.append(el("small", small));
  return d;
}

function showBrief(run) {
  const b = run.brief, out = $("brief");
  out.replaceChildren();
  const head = el("div", undefined, "head");
  head.append(el("h2", b.role || "Market brief"), el("span", b.location));
  out.append(head);

  if (b.no_data) {
    const v = el("div", undefined, "verdict");
    v.append(el("p", "No market data", "rating"), el("p", b.summary, "reason"));
    out.append(v);
  } else {
    const kind = { "Favourable": "fav", "Competitive": "comp", "Hard to fill": "hard" }[b.outlook.rating];
    const v = el("div", undefined, `verdict ${kind}`);
    v.append(el("p", b.outlook.rating, "rating"), el("p", b.outlook.reason, "reason"));
    const scale = el("div", undefined, "scale");
    ["Hard to fill", "Competitive", "Favourable"].forEach((name) => scale.append(el("span", name, name === b.outlook.rating ? "on" : "")));
    v.append(scale);
    out.append(v);

    const r = b.recommendations, recs = el("div", undefined, "recs");
    recs.append(rec("Job title to advertise", el("div", r.job_title, "big")));
    if (r.salary_band) {
      const [range, note] = money(r.salary_band);
      recs.append(rec("Salary band", el("div", range, "big"), note));
    } else {
      recs.append(rec("Salary band", el("div", "Not enough data", "big"), r.salary_band_note));
    }
    const chips = el("div", undefined, "chips");
    r.top_skills.forEach((s) => chips.append(el("span", s)));
    recs.append(rec("Skills to lead with", r.top_skills.length ? chips : el("div", "Not enough data", "big")));
    const section = el("section", undefined, "block");
    section.append(el("h3", "Recommendations"), recs);
    out.append(section);

    const sum = el("section", undefined, "block");
    sum.append(el("h3", "Summary"), el("p", b.summary, "summary"));
    out.append(sum);

    const find = el("section", undefined, "block");
    find.append(el("h3", "Key findings"));
    const list = el("ul", undefined, "findings");
    b.insights.forEach((i) => {
      const li = el("li");
      li.append(el("span", i.finding));
      const conf = el("span", undefined, "conf");
      const dots = el("span", undefined, "dots");
      const level = { High: 3, Medium: 2, Low: 1 }[i.confidence];
      for (let k = 1; k <= 3; k++) dots.append(el("i", undefined, k <= level ? "on" : ""));
      conf.append(dots, `${i.confidence} confidence, ${i.evidence_postings} postings`);
      li.append(conf);
      list.append(li);
    });
    find.append(list);
    out.append(find);
  }

  const n = b.run_notes, notes = el("section", undefined, "block");
  notes.append(el("h3", "How this brief was made"));
  const ul = el("ul", undefined, "notes");
  ul.append(el("li", `Adzuna lists ${n.adzuna_total_matches} matches. ${n.unique_postings_fetched} unique postings were read, ` +
    `${n.postings_relevant} matched the role and ${n.salary_samples} published a salary.`));
  n.questions_and_answers.forEach((q) => ul.append(el("li", `You were asked "${q.question}" and said "${q.answer || "no preference"}".`)));
  n.assumptions.forEach((a) => ul.append(el("li", `Assumption: ${a}`)));
  n.warnings.forEach((w) => ul.append(el("li", w)));
  notes.append(ul);
  out.append(notes);

  const dl = el("div", undefined, "dl");
  const file = (name, text, type) => {
    const a = el("a", `Download ${name}`);
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    return a;
  };
  dl.append(file("brief.json", JSON.stringify(b, null, 2), "application/json"), file("brief.md", run.markdown, "text/markdown"));
  out.append(dl, el("p", "Jobs data by Adzuna (adzuna.com).", "credit"));
  out.hidden = false;
  out.scrollIntoView({ behavior: "smooth", block: "start" });
}

$("start").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  $("brief").hidden = true;
  $("ask").hidden = true;
  $("error").hidden = true;
  $("go").disabled = true;
  setStep("understand");
  try {
    const { run_id } = await api("/api/runs", { request: $("request").value.trim() });
    await poll(run_id);
  } catch (e) { showError(e.message); }
});

document.querySelectorAll("[data-example]").forEach((b) => b.addEventListener("click", () => {
  $("request").value = b.dataset.example;
  $("request").focus();
}));
