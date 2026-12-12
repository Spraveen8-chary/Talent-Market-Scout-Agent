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

const nf = (cur) => new Intl.NumberFormat(cur === "INR" ? "en-IN" : "en-US");

function bars(title, rows, label, green) {
  const box = el("div");
  box.append(el("h3", title));
  if (!rows.length) { box.append(el("p", "Not enough data.", "none")); return box; }
  const max = Math.max(...rows.map((r) => r.count));
  const ul = el("ul", undefined, green ? "bars green" : "bars");
  rows.forEach((r) => {
    const li = el("li"), row = el("div", undefined, "row");
    row.append(el("span", label(r)), el("b", String(r.count)));
    const track = el("div", undefined, "track"), fill = el("div", undefined, "fill");
    fill.style.width = `${Math.max(4, (r.count / max) * 100)}%`;
    track.append(fill);
    li.append(row, track);
    ul.append(li);
  });
  box.append(ul);
  return box;
}

function share(label, value) {
  return { label, count: Math.round(value * 100) };
}

function kpi(value, label) {
  const d = el("div", undefined, "kpi");
  d.append(el("b", value), el("span", label));
  return d;
}

function rec(title, content, note) {
  const d = el("div", undefined, "rec");
  d.append(el("h4", title), content);
  if (note) d.append(el("small", note));
  return d;
}

function salaryRec(r, stat, cur) {
  const fmt = nf(cur);
  if (!r.salary_band) return rec("Salary band", el("div", "Not enough data", "big"), r.salary_band_note);
  const band = r.salary_band, box = el("div");
  box.append(el("div", `${fmt.format(band.low)} to ${fmt.format(band.high)}`, "big"));
  const median = stat["pay.median"] && stat["pay.median"].value;
  if (median) {
    const top = band.high * 1.2, pos = (v) => `${Math.min(100, (v / top) * 100)}%`;
    const track = el("div", undefined, "range"), fill = el("div", undefined, "band"), mid = el("div", undefined, "med");
    fill.style.left = pos(band.low);
    fill.style.width = `${((band.high - band.low) / top) * 100}%`;
    mid.style.left = pos(median);
    track.append(fill, mid);
    const lab = el("div", undefined, "range-lab");
    lab.append(el("span", "0"), el("span", `median ${fmt.format(Math.round(median))}`));
    box.append(track, lab);
  }
  return rec("Salary band", box, `${band.currency} per year, middle half of ${band.sample_size} postings that list pay.`);
}

function showBrief(run) {
  const b = run.brief, out = $("brief"), n = b.run_notes;
  const stat = (run.stats && run.stats.stats) || {}, cur = (run.stats && run.stats.currency) || "USD";
  out.replaceChildren();

  const head = el("div", undefined, "report-head"), title = el("div");
  title.append(el("h2", `${b.role}${b.location ? ", " + b.location : ""}`));
  title.append(el("p", `Based on ${n.unique_postings_fetched} postings read from Adzuna`));
  const dl = el("div", undefined, "dl");
  const file = (name, text, type) => {
    const a = el("a", `Download ${name}`);
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    return a;
  };
  dl.append(file("brief.json", JSON.stringify(b, null, 2), "application/json"), file("brief.md", run.markdown, "text/markdown"));
  head.append(title, dl);
  out.append(head);

  if (b.no_data) {
    const v = el("div", undefined, "verdict");
    const lead = el("div", undefined, "lead");
    lead.append(el("p", "No market data", "rating"), el("p", b.summary, "reason"));
    v.append(lead);
    out.append(v);
  } else {
    const kind = { "Favourable": "fav", "Competitive": "comp", "Hard to fill": "hard" }[b.outlook.rating];
    const v = el("div", undefined, `verdict ${kind}`), lead = el("div", undefined, "lead");
    lead.append(el("p", b.outlook.rating, "rating"), el("p", b.outlook.reason, "reason"));
    const scale = el("div", undefined, "scale");
    ["Hard to fill", "Competitive", "Favourable"].forEach((x) => scale.append(el("span", x, x === b.outlook.rating ? "on" : "")));
    lead.append(scale);
    const kp = el("div", undefined, "kpis"), fmt = nf(cur);
    kp.append(
      kpi(String(n.postings_relevant), "relevant postings"),
      kpi(stat["demand.distinct_employers"] ? String(stat["demand.distinct_employers"].value) : "-", "employers hiring"),
      kpi(stat["pay.median"] ? fmt.format(Math.round(stat["pay.median"].value)) : "n/a", `median pay, ${cur} a year`),
      kpi(stat["pay.disclosure_share"] ? `${Math.round(stat["pay.disclosure_share"].value * 100)}%` : "-", "postings that show pay"),
    );
    v.append(lead, kp);
    out.append(v);

    const r = b.recommendations, recs = el("div", undefined, "recs");
    const chips = el("div", undefined, "chips");
    r.top_skills.forEach((x) => chips.append(el("span", x)));
    recs.append(
      rec("Job title to advertise", el("div", r.job_title, "big")),
      salaryRec(r, stat, cur),
      rec("Skills to lead with", r.top_skills.length ? chips : el("div", "Not enough data", "big"),
        "Most often named in the postings."),
    );
    const s1 = el("section", undefined, "block");
    s1.append(el("h3", "Recommendations"), recs);
    out.append(s1);

    const charts = el("div", undefined, "charts");
    const sk = stat["skills.top"] ? stat["skills.top"].value.filter((x) => x.count >= 2).slice(0, 6) : [];
    const em = stat["demand.top_employers"] ? stat["demand.top_employers"].value : [];
    const fresh = [];
    if (stat["demand.recent_7d_share"]) fresh.push(share("Posted in the last 7 days", stat["demand.recent_7d_share"].value));
    if (stat["demand.recent_30d_share"] && stat["demand.recent_30d_share"].value < 0.99) fresh.push(share("Posted in the last 30 days", stat["demand.recent_30d_share"].value));
    charts.append(
      bars("Skills named in postings", sk, (x) => x.skill),
      bars("Employers hiring most", em, (x) => x.employer, true),
      bars("How fresh the postings are (%)", fresh, (x) => x.label),
    );
    const s2 = el("section", undefined, "block");
    s2.append(el("h3", "What the postings show"), charts);
    out.append(s2);

    const s3 = el("section", undefined, "block two"), left = el("div"), right = el("div");
    left.append(el("h3", "Summary"), el("p", b.summary, "summary"));
    right.append(el("h3", "Key findings"));
    const list = el("ul", undefined, "findings");
    const evidence = run.evidence || {};
    b.insights.forEach((i) => {
      const li = el("li"), text = el("div");
      text.append(el("span", i.finding));
      const links = i.evidence_posting_ids.slice(0, 3).filter((id) => evidence[id]);
      if (links.length) {
        const ex = el("div", "Examples: ", "examples-line");
        links.forEach((id, k) => {
          const a = el("a", evidence[id].title);
          a.href = evidence[id].url;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          ex.append(a);
          if (k < links.length - 1) ex.append(document.createTextNode(", "));
        });
        text.append(ex);
      }
      li.append(text);
      const conf = el("span", undefined, "conf"), dots = el("span", undefined, "dots");
      const level = { High: 3, Medium: 2, Low: 1 }[i.confidence];
      for (let k = 1; k <= 3; k++) dots.append(el("i", undefined, k <= level ? "on" : ""));
      conf.append(dots, `${i.confidence} confidence, ${i.evidence_postings} postings`);
      li.append(conf);
      list.append(li);
    });
    right.append(list);
    s3.append(left, right);
    out.append(s3);
  }

  const notes = el("section", undefined, "block");
  notes.append(el("h3", "How this brief was made"));
  const ul = el("ul", undefined, "notes");
  ul.append(el("li", `Adzuna lists ${n.adzuna_total_matches} matches. ${n.unique_postings_fetched} unique postings were read, ` +
    `${n.postings_relevant} matched the role and ${n.salary_samples} published a salary.`));
  n.questions_and_answers.forEach((q) => ul.append(el("li", `You were asked "${q.question}" and said "${q.answer || "no preference"}".`)));
  n.assumptions.forEach((a) => ul.append(el("li", `Assumption: ${a}`)));
  n.warnings.forEach((w) => ul.append(el("li", w)));
  notes.append(ul);
  out.append(notes, el("p", "Jobs data by Adzuna (adzuna.com).", "credit"));
  out.hidden = false;
  out.scrollIntoView({ behavior: "smooth", block: "start" });
}

$("start").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  document.body.classList.add("active");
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
