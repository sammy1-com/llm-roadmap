const $ = (s) => document.querySelector(s);
const KEY = "llm-roadmap:v1";

// every topic gets a stable id from its section and position
const topics = [];
ROADMAP.forEach((sec, si) => sec.topics.forEach((t, ti) => topics.push({ ...t, id: `s${si + 1}t${ti + 1}`, si })));
const known = new Set(topics.map((t) => t.id));

let done = loadDone();

function loadDone() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(raw)) return new Set(raw.filter((id) => known.has(id)));
  } catch (e) { /* start empty */ }
  return new Set();
}
const save = () => localStorage.setItem(KEY, JSON.stringify([...done]));

function say(text) {
  $("#msg").textContent = text;
}

// ---------- build the page once, then only update state ----------
function build() {
  const root = $("#sections");
  ROADMAP.forEach((sec, si) => {
    const el = document.createElement("section");
    el.id = "sec" + si;
    el.innerHTML = `<div class="sec-head"><h2></h2><span></span></div><p class="sec-intro"></p><div class="bar"><i></i></div><ul class="topics"></ul>`;
    el.querySelector("h2").textContent = `${si + 1}. ${sec.title}`;
    el.querySelector(".sec-intro").textContent = sec.intro;
    const ul = el.querySelector("ul");
    topics.filter((t) => t.si === si).forEach((t) => {
      const li = document.createElement("li");
      li.className = "topic";
      li.id = t.id;
      li.innerHTML = `<input type="checkbox" id="c-${t.id}"><div><label for="c-${t.id}"></label><p class="d"></p></div>`;
      li.querySelector("label").textContent = t.t;
      li.querySelector(".d").textContent = t.d;
      if (t.b) {
        const b = document.createElement("p");
        b.className = "build";
        b.innerHTML = "<b>Build this:</b> ";
        b.append(document.createTextNode(t.b));
        li.lastElementChild.append(b);
      }
      li.querySelector("input").addEventListener("change", (e) => {
        e.target.checked ? done.add(t.id) : done.delete(t.id);
        save(); update();
      });
      ul.append(li);
    });
    const none = document.createElement("p");
    none.className = "none"; none.textContent = "No topics match the filter."; none.hidden = true;
    el.append(none);
    root.append(el);
  });
}

function update() {
  const q = $("#q").value.trim().toLowerCase();
  ROADMAP.forEach((sec, si) => {
    const el = $("#sec" + si);
    const mine = topics.filter((t) => t.si === si);
    const n = mine.filter((t) => done.has(t.id)).length;
    el.querySelector(".sec-head span").textContent = `${n} / ${mine.length}`;
    el.querySelector(".bar i").style.width = (n / mine.length) * 100 + "%";
    let shown = 0;
    for (const t of mine) {
      const li = document.getElementById(t.id);
      li.querySelector("input").checked = done.has(t.id);
      li.classList.toggle("done", done.has(t.id));
      const hit = !q || (t.t + " " + t.d + " " + (t.b || "")).toLowerCase().includes(q);
      li.hidden = !hit;
      if (hit) shown++;
    }
    // hide a section entirely when nothing in it matches
    el.hidden = q && !shown;
  });
  drawRing();
  showNext();
}

// ---------- ring and next-up ----------
function drawRing() {
  const r = 50, c = 2 * Math.PI * r, frac = done.size / topics.length;
  $("#ring").innerHTML =
    `<circle class="track" cx="60" cy="60" r="${r}"/>` +
    `<circle class="fill" cx="60" cy="60" r="${r}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - frac)).toFixed(2)}"/>`;
  $("#pct").textContent = Math.round(frac * 100) + "%";
  $("#count").textContent = `${done.size} of ${topics.length}`;
}

function showNext() {
  const box = $("#next");
  const t = topics.find((x) => !done.has(x.id));
  box.innerHTML = "";
  const small = document.createElement("small");
  if (!t) {
    small.textContent = "All done";
    const p = document.createElement("p");
    p.textContent = "Every topic is ticked. Pick one and build the project from scratch without notes.";
    box.append(small, p);
    return;
  }
  small.textContent = `Next up, ${ROADMAP[t.si].title}`;
  const s = document.createElement("strong"); s.textContent = t.t;
  const p = document.createElement("p"); p.textContent = t.d;
  const b = document.createElement("button"); b.type = "button"; b.textContent = "Show in list";
  b.addEventListener("click", () => {
    $("#q").value = "";
    update();
    const li = document.getElementById(t.id);
    li.scrollIntoView({ behavior: "smooth", block: "center" });
    li.classList.add("flash");
    setTimeout(() => li.classList.remove("flash"), 1500);
  });
  box.append(small, s, p, b);
}

// ---------- export, import, reset ----------
$("#export").addEventListener("click", () => {
  const data = { app: "llm-roadmap", saved: new Date().toISOString(), done: [...done] };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  a.download = "llm-roadmap-progress.json";
  a.click();
  URL.revokeObjectURL(a.href);
  say("Exported " + done.size + " topics.");
});
$("#import").addEventListener("click", () => $("#file").click());
$("#file").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!data || !Array.isArray(data.done)) throw new Error("no done list");
    // ignore ids that do not exist in this version of the roadmap
    const ids = data.done.filter((id) => known.has(id));
    done = new Set(ids);
    save(); update();
    say(`Imported ${ids.length} topics.` + (ids.length < data.done.length ? " Some unknown ids were skipped." : ""));
  } catch (err) {
    say("That file is not a progress export.");
  }
});
$("#reset").addEventListener("click", () => {
  if (!confirm("Clear all progress? This cannot be undone.")) return;
  done = new Set();
  save(); update();
  say("Progress cleared.");
});
$("#q").addEventListener("input", update);

build();
update();
