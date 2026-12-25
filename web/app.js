(async function () {
  const C = window.Core, H = window.Phone, $ = s => document.querySelector(s), now = () => Date.now();
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => (b % 36).toString(36)).join("") + now().toString(36);
  const safeUrl = u => /^https?:\/\//i.test(u || "") ? u : "";
  const blank = () => ({ me: "", programs: [], people: [], days: [14, 7, 3, 1], remind: false });
  const S = Object.assign(blank(), await H.load() || {});
  let tab = "programs", timer;
  const save = () => { if (!H.save(S)) toast("Your phone is out of space, so that didn't save."); clearTimeout(timer); timer = setTimeout(() => H.remind(S.remind && !S.sample ? C.reminders(S.programs, S.people, S.days, now()) : []), 600); };
  let tt; const toast = m => { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 2800); };
  const person = id => S.people.find(x => x.id === id);
  const dayText = t => C.fmtDay(t, C.daysTo(t, now()) > 200 || C.daysTo(t, now()) < -200); // add the year when it could be misread
  const n = (x, w) => `${x} ${w}${x === 1 ? "" : "s"}`;
  const fresh = o => ({ id: uid(), name: "", url: "", due: null, letterDue: null, need: 2, letters: [], tasks: [], how: "", notes: "", sent: false, result: "", ...o });

  /* ---------- test run: made-up programs, clearly marked, gone in one tap ---------- */
  function testRun() {
    const day = d => ({ date: C.iso(new Date(now() + d * C.DAY)), time: "23:59", tz: "America/New_York" }), a = "sampler", b = "sampleo";
    Object.assign(S, { sample: true, people: [{ id: a, name: "Dr. Rivera", email: "rivera@example.edu" }, { id: b, name: "Dr. Okafor", email: "okafor@example.edu" }],
      programs: [["Nanofabrication Summer Scholars", 5, 2, [[a, 3], [b, 1]], true, 4], ["Coastal Sensors REU", 9, 2, [[a, 2], [b, 3]], false, 2], ["Tissue Engineering REU", 21, 2, [[a, 3], [b, 3]], true, 4], ["Rehabilitation Robotics REU", 34, 1, [[a, 0]], false, 1], ["Bioimaging Fellowship", 48, 3, [[a, 0], [b, 0]], false, 0]]
        .map(([name, d, need, l, sent, k], i) => fresh({ id: "sample" + i, name, due: day(d), need, letters: l.map(([who, state]) => ({ who, state })), sent, tasks: C.TASKS.map((t, j) => ({ t, ok: j < k })) })) });
    save(); go("programs");
  }
  function endTest() { Object.assign(S, { sample: false, programs: [], people: [] }); save(); go("programs"); toast("Test run cleared. This list is yours now."); }

  /* ---------- sheets ---------- */
  let back;
  function sheet(title, html, o = {}) {
    const s = $("#sheet"); if (s.hidden) back = document.activeElement;
    s.className = o.short ? "short" : ""; s.innerHTML = `<header><h2>${esc(title)}</h2><button data-x>${o.close || "Done"}</button></header><div class="in">${html}</div>`;
    s.hidden = $("#veil").hidden = false; s.after = o.after; s.setAttribute("aria-label", title); s.querySelector("[data-x]").onclick = close; return s;
  }
  function close() { const s = $("#sheet"); if (s.hidden) return; document.activeElement?.blur?.(); const f = s.after; s.after = null; s.hidden = $("#veil").hidden = true; render(); if (f) f(); else if (back?.isConnected) back.focus({ preventScroll: true }); }
  $("#veil").onclick = close; addEventListener("keydown", e => e.key === "Escape" && close());
  const seg = (box, fn) => box.querySelectorAll("button").forEach(b => b.onclick = () => { box.querySelectorAll("button").forEach(o => o.setAttribute("aria-pressed", o === b)); fn(b.dataset.v); });

  /* ---------- programs ---------- */
  const env = st => `<svg class="env ${["n", "", "y", "in"][st]}" viewBox="0 0 25 18"><rect x="1" y="1" width="23" height="16" rx="2"/><path d="m2 3 10.5 8L23 3"/></svg>`;
  function envs(p) { if (!p.need) return ""; const l = [...p.letters].sort((a, b) => b.state - a.state), k = Math.max(p.need, l.length); return `<span class="envs" role="img" aria-label="${C.lettersIn(p)} of ${p.need} letters in">${Array.from({ length: k }, (_, i) => env(l[i]?.state ?? 0)).join("")}</span>`; }
  function dayBox(x) { if (x.kind === "done") return `<span class="days"><b>✓</b><span>done</span></span>`; if (x.at == null) return `<span class="days w"><b>?</b><span>date</span></span>`; const d = C.daysTo(x.at, now()); return x.late ? `<span class="days x"><b>${Math.max(0, -d)}</b><span>${d === 0 ? "today" : "ago"}</span></span>` : `<span class="days ${d <= 7 ? "w" : ""}"><b>${d}</b><span>${d === 1 ? "day" : "days"}</span></span>`; }
  function status(p, x) {
    if (p.result) return esc(p.result);
    if (x.kind === "done") return "Submitted, all letters in";
    if (x.at == null) return "No deadline set";
    const when = `${dayText(x.at)}, ${C.fmtTime(x.at)}`, left = C.lettersLeft(p);
    if (x.kind === "letter") return `<b class="${x.late ? "bad" : "warn"}">${n(left, "letter")} ${x.late ? (left > 1 ? "were due" : "was due") : "due"}</b> ${when}`;
    return `${x.late ? '<b class="bad">Was due</b>' : "Due"} ${when}`;
  }
  const item = p => { const x = C.next(p, now()); return `<button class="item" data-p="${p.id}">${dayBox(p.result ? { kind: "done" } : x).replace(p.result ? /✓<\/b><span>done/ : /$^/, "·</b><span>closed")}<span class="g"><span class="nm">${esc(p.name)}</span><span class="soft sm">${status(p, x)}</span></span>${p.result ? "" : envs(p)}</button>`; };
  function programsPage() {
    const g = C.groups(S.programs, now()), act = [...g.late, ...g.week, ...g.month, ...g.later, ...g.nodate], el = $("#page");
    if (!S.programs.length) {
      el.innerHTML = `<h1>Letters In</h1><p style="margin-top:12px">An application only counts once the letters are in. Add your programs and see what each one is still waiting on.</p>
        <button class="btn" id="e1" style="margin-top:22px">Paste a program page</button><button class="btn q" id="e2">Paste my whole spreadsheet</button><button class="btn q" id="e3">Type one in</button><button class="lk" id="e4" style="display:block;margin:14px auto 0">Try it with made-up programs</button>`;
      $("#e4").onclick = testRun; $("#e1").onclick = () => paste(); $("#e2").onclick = table; $("#e3").onclick = () => edit(fresh(), true); return;
    }
    const wait = act.filter(p => p.sent), soon = act.filter(p => { const l = C.moment(C.letterDue(p)); return C.lettersLeft(p) && l != null && l > now() && C.daysTo(l, now()) <= 10; });
    const un = S.programs.filter(p => !p.result && p.letters.length < p.need), many = S.programs.length >= 8;
    el.innerHTML = `<h1>${act.length ? n(act.length, "application") + " open" : "Everything is in"}</h1>
      <p class="soft" style="margin-top:4px">${g.done.length} finished${wait.length ? `, ${wait.length} submitted but still waiting on letters` : ""}</p>
      ${soon.length ? `<button class="box w" id="soon" style="display:block;width:100%"><span class="b">${n(soon.reduce((t, p) => t + C.lettersLeft(p), 0), "letter")} due in the next 10 days</span><br><span class="sm">See who to remind</span></button>` : ""}
      ${un.length ? `<p class="sm soft" style="margin-top:12px">${un.length === 1 ? esc(un[0].name) + " needs" : un.length + " programs need"} another letter writer.</p>` : ""}
      <div class="two" id="mode"><button data-v="list" aria-pressed="${!cal}">List</button><button data-v="cal" aria-pressed="${cal}">Calendar</button></div>
      ${many && !cal ? `<input class="f" id="find" type="search" placeholder="Search programs or people" aria-label="Search programs or people" value="${esc(find)}" autocomplete="off" style="margin-top:12px"><div class="seg" id="show" style="margin-top:10px">${[["", "All"], ["letters", "Missing letters"], ["unsent", "Not submitted"]].map(([v, t]) => `<button data-v="${v}" aria-pressed="${show === v}">${t}</button>`).join("")}</div>` : ""}<div id="res"></div>`;
    $("#soon")?.addEventListener("click", () => go("people"));
    seg($("#mode"), v => { cal = v === "cal"; render(); });
    if (cal) return month();
    if (many) { $("#find").oninput = e => { find = e.target.value; list(); }; seg($("#show"), v => { show = v; list(); }); } else find = show = "";
    list();
  }
  let cal = false, find = "", show = "", at = null, day = null;
  const wire = box => box.querySelectorAll("[data-p]").forEach(b => b.onclick = () => view(S.programs.find(p => p.id === b.dataset.p)));
  function list() {
    const hit = C.search(S.programs, S.people, find, show), g = C.groups(hit, now()), sec = (t, l) => l.length ? `<h3>${t}</h3><div class="card">${l.map(item).join("")}</div>` : "";
    $("#res").innerHTML = sec("Past the deadline", g.late) + sec("Next 7 days", g.week) + sec("Next 31 days", g.month) + sec("Later", g.later) + sec("No date yet", g.nodate) + sec("Finished", g.done) + sec("Heard back", g.closed) || `<p class="soft" style="margin:26px 4px">Nothing matches. Try fewer words or choose All.</p>`;
    wire($("#res"));
  }
  function month() {
    const t = new Date(now()), ev = C.events(S.programs), today = C.iso(t);
    if (!at) { const f = new Date((Object.keys(ev).sort().find(k => k >= today) || today) + "T12:00"); at = new Date(f.getFullYear(), f.getMonth(), 1); }
    const y = at.getFullYear(), m = at.getMonth(), size = new Date(y, m + 1, 0).getDate(), lead = new Date(y, m, 1).getDay();
    const key = d => C.iso(new Date(y, m, d)); if (!day || !day.startsWith(key(1).slice(0, 7))) day = Array.from({ length: size }, (_, i) => key(i + 1)).find(k => ev[k] && k >= today) || (key(1).slice(0, 7) === today.slice(0, 7) ? today : key(1));
    const cell = d => { const k = key(d), e = ev[k] || [], a = e.filter(x => x.kind === "app").length, l = e.length - a; return `<button data-d="${k}" class="${k === today ? "today" : ""}" aria-pressed="${k === day}" aria-label="${C.fmtDay(new Date(y, m, d))}${a ? `, ${n(a, "deadline")}` : ""}${l ? `, ${n(l, "letter deadline")}` : ""}"><span>${d}</span><i>${a ? '<u class="a"></u>' : ""}${l ? '<u class="l"></u>' : ""}</i></button>`; };
    const picked = ev[day] || [];
    $("#res").innerHTML = `<div class="card cal"><div class="calh"><button id="pm" aria-label="Previous month">‹</button><b>${at.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</b><button id="nm2" aria-label="Next month">›</button></div><div class="days7">${["S", "M", "T", "W", "T", "F", "S"].map(d => `<em>${d}</em>`).join("")}${"<s></s>".repeat(lead)}${Array.from({ length: size }, (_, i) => cell(i + 1)).join("")}</div><p class="sm soft key"><u class="a"></u> Application due &nbsp; <u class="l"></u> Letters due</p></div>
      <h3>${C.fmtDay(new Date(day + "T12:00"))}</h3>${picked.length ? `<div class="card">${picked.sort((a, b) => a.at - b.at).map(x => item(x.p)).join("")}</div>` : `<p class="soft" style="margin:0 4px">Nothing due.</p>`}`;
    const move = d => { at = new Date(y, m + d, 1); day = null; month(); };
    $("#pm").onclick = () => move(-1); $("#nm2").onclick = () => move(1);
    $("#res").querySelectorAll("[data-d]").forEach(b => b.onclick = () => { day = b.dataset.d; month(); $(`[data-d="${day}"]`).focus({ preventScroll: true }); }); wire($("#res"));
  }

  function dueText(due) { const t = C.moment(due); if (t == null) return ""; const local = `${dayText(t)}, ${C.fmtTime(t)}`; const [, m, d] = due.date.split("-").map(Number), w = new Date(t); return due.tz && (w.getDate() !== d || C.fmtTime(t) !== C.fmtTime(new Date(2020, 0, 1, ...due.time.split(":").map(Number)))) ? `${local} your time <span class="soft">(${C.stated(due)})</span>` : local; }
  function view(p) {
    const x = C.next(p, now()), l = p.letterDue && C.moment(p.letterDue), left = C.lettersLeft(p), url = safeUrl(p.url);
    const s = sheet(p.name, `
      ${p.sent && left && !p.result ? `<div class="box ${x.late ? "x" : "w"}"><b>Not finished yet.</b> You submitted, but ${n(left, "letter")} ${left === 1 ? "is" : "are"} still missing.</div>` : ""}
      ${p.check ? '<div class="box w"><b>These dates are last year\'s, moved up a year.</b> Check the program\'s page, then tap Edit program and save.</div>' : ""}
      <h3>Deadline</h3><div class="card"><div class="item"><span class="g"><span>${p.due ? dueText(p.due) : "Not set"}</span>${l ? `<span class="sm" style="margin-top:4px">Letters: ${dueText(p.letterDue)}</span>` : ""}</span>${dayBox(x)}</div>${url ? `<a class="item" href="${esc(url)}" target="_blank" rel="noopener">Open the program page</a>` : ""}</div>
      <h3>Letters: ${C.lettersIn(p)} of ${p.need} in</h3><div class="card">${p.letters.map((k, i) => `<div class="item"><span class="g"><span class="nm">${esc(person(k.who)?.name)}</span>${past(k)}</span><button class="st s${k.state}" data-l="${i}">${C.LETTER[k.state]}</button></div>`).join("")}<button class="item lk" id="al" style="padding:0 14px">${p.letters.length ? "Add another letter writer" : "Choose who's writing"}</button></div>
      <h3>Your part</h3><div class="card">${p.tasks.map((t, i) => `<button class="item" role="checkbox" aria-checked="${t.ok}" data-k="${i}"><span class="tick">✓</span><span class="g">${esc(t.t)}</span></button>`).join("")}<button class="item" role="checkbox" aria-checked="${p.sent}" id="sent"><span class="tick">✓</span><span class="g b">I submitted it</span></button></div>
      ${p.notes || p.how ? `<h3>Notes</h3><div class="card"><div class="item" style="white-space:pre-wrap;display:block">${p.how ? `How letters are sent: ${esc(p.how)}\n` : ""}${esc(p.notes)}</div></div>` : ""}
      <h3>Result</h3><div class="seg" id="res">${["", "Accepted", "Waitlisted", "Not this time", "Withdrew"].map(r => `<button data-v="${r}" aria-pressed="${p.result === r}">${r || "Waiting"}</button>`).join("")}</div>
      <button class="btn q" id="ed" style="margin-top:28px">Edit program</button>`), top = s.querySelector(".in").scrollTop;
    const again = () => { save(); const y = s.querySelector(".in").scrollTop; view(p); s.querySelector(".in").scrollTop = y; };
    s.querySelectorAll("[data-l]").forEach(b => b.onclick = () => letterState(p, +b.dataset.l));
    s.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { p.tasks[b.dataset.k].ok = !p.tasks[b.dataset.k].ok; again(); });
    s.querySelector("#sent").onclick = () => { p.sent = !p.sent; again(); if (p.sent) toast(left ? `Submitted. Still waiting on ${n(left, "letter")}.` : "Submitted. This one is finished."); };
    s.querySelector("#al").onclick = () => choose(p); s.querySelector("#ed").onclick = () => edit(p);
    seg(s.querySelector("#res"), v => { p.result = v; again(); });
  }
  const past = k => { const t = k.state === 3 ? "" : k.nudged ? "Reminded " + C.fmtDay(k.nudged) : k.asked ? "Asked " + C.fmtDay(k.asked) : ""; return t ? `<span class="sm soft">${t}</span>` : ""; };
  function letterState(p, i) {
    const k = p.letters[i], w = person(k.who);
    const s = sheet(w.name, `<p class="soft" style="margin:12px 4px">For ${esc(p.name)}</p><div class="card">${C.LETTER.map((t, j) => `<button class="item" data-s="${j}" aria-checked="${k.state === j}" role="radio"><span class="tick">✓</span><span class="g">${t}</span></button>`).join("")}</div><button class="btn d" id="rm" style="margin-top:14px">Remove from this program</button>`, { short: 1, close: "Back", after: () => view(p) });
    s.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { k.state = +b.dataset.s; if (k.state === 1 && !k.asked) k.asked = now(); save(); close(); if (k.state === 3 && C.done(p)) toast("All letters are in. This one is finished."); });
    s.querySelector("#rm").onclick = () => { p.letters.splice(i, 1); save(); close(); };
  }
  function choose(p) {
    const free = S.people.filter(w => !p.letters.some(l => l.who === w.id));
    const s = sheet("Who's writing?", `${free.length ? `<div class="card" style="margin-top:12px">${free.map(w => `<button class="item" data-w="${w.id}"><span class="g nm">${esc(w.name)}</span></button>`).join("")}</div>` : ""}<label for="wn">Someone new</label><input class="f" id="wn" placeholder="Dr. Rivera" maxlength="60" autocomplete="off"><label for="we">Email (optional)</label><input class="f" id="we" type="email" autocapitalize="off" autocomplete="off"><button class="btn" id="ok" style="margin-top:16px">Add letter writer</button>`, { short: 1, close: "Back", after: () => view(p) });
    const put = id => { p.letters.push({ who: id, state: 0 }); save(); close(); };
    s.querySelectorAll("[data-w]").forEach(b => b.onclick = () => put(b.dataset.w));
    s.querySelector("#ok").onclick = () => { const name = s.querySelector("#wn").value.trim(); if (!name) return s.querySelector("#wn").focus(); const w = { id: uid(), name, email: s.querySelector("#we").value.trim() }; S.people.push(w); put(w.id); };
  }

  const zoneOpts = v => C.ZONES.map(([id, nm]) => `<option value="${id}" ${id === (v || "") ? "selected" : ""}>${nm}</option>`).join("");
  const dueRow = (k, d) => `<div class="row"><input class="f" type="date" id="${k}d" value="${d?.date || ""}" aria-label="Date"><input class="f" type="time" id="${k}t" value="${d?.time || "23:59"}" aria-label="Time"></div><select class="f" id="${k}z" aria-label="Time zone" style="margin-top:8px">${zoneOpts(d?.tz)}</select>`;
  function edit(p, isNew, info) {
    const s = sheet(isNew ? "New program" : "Edit program", `
      ${info || ""}<label for="nm">Program</label><input class="f" id="nm" maxlength="80" value="${esc(p.name)}" placeholder="UConn Hydrogen REU" autocomplete="off">
      <label>Deadline, as the program lists it</label>${dueRow("a", p.due)}<p class="sm soft" id="mine" style="margin:8px 4px 0"></p>
      <button class="lk" id="sl" ${p.letterDue ? "hidden" : ""}>Letters have a different deadline</button><div id="lb" ${p.letterDue ? "" : "hidden"}><label>Letter deadline</label>${dueRow("l", p.letterDue)}</div>
      <label>Letters it needs</label><div class="seg" id="need">${[0, 1, 2, 3, 4].map(i => `<button data-v="${i}" aria-pressed="${p.need === i}">${i}</button>`).join("")}</div>
      ${isNew && S.people.length ? `<label>Who's writing them</label><div class="seg" id="who">${S.people.map(w => `<button data-w="${w.id}" aria-pressed="${p.letters.some(l => l.who === w.id)}">${esc(w.name)}</button>`).join("")}</div>` : ""}
      <label>What you have to turn in</label><div class="seg" id="tk">${[...new Set([...C.TASKS, ...p.tasks.map(t => t.t)])].map(t => `<button data-v="${esc(t)}" aria-pressed="${p.tasks.some(k => k.t === t)}">${esc(t)}</button>`).join("")}</div><input class="f" id="ot" placeholder="Something else" maxlength="60" style="margin-top:8px" aria-label="Something else to turn in">
      <label for="ur">Link</label><input class="f" id="ur" inputmode="url" autocapitalize="off" value="${esc(p.url)}" placeholder="https://">
      <label for="hw">How letters are sent</label><input class="f" id="hw" maxlength="160" value="${esc(p.how)}" placeholder="They get a link from ETAP">
      <label for="no">Notes</label><textarea class="f" id="no">${esc(p.notes)}</textarea>
      <button class="btn" id="ok" style="margin-top:22px">${isNew ? "Add program" : "Save changes"}</button>${isNew ? "" : '<button class="btn q" id="yr">Copy for next year</button><button class="btn d" id="del">Delete program</button>'}`, { close: "Cancel", after: isNew ? null : () => S.programs.includes(p) && view(p) });
    const q = i => s.querySelector(i), read = k => q(`#${k}d`).value ? { date: q(`#${k}d`).value, time: q(`#${k}t`).value || "23:59", tz: q(`#${k}z`).value } : null;
    let need = p.need, tasks = p.tasks.map(t => ({ ...t })), who = p.letters.map(l => l.who);
    const mine = () => { const t = C.moment(read("a")); q("#mine").textContent = t == null || !q("#az").value ? "" : `That's ${C.fmtDay(t)} at ${C.fmtTime(t)} for you.`; };
    ["#ad", "#at", "#az"].forEach(i => q(i).onchange = mine); mine();
    q("#sl").onclick = () => { q("#lb").hidden = false; q("#sl").hidden = true; q("#lz").value = q("#az").value; };
    seg(q("#need"), v => need = +v);
    q("#tk").querySelectorAll("button").forEach(b => b.onclick = () => { const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); tasks = on ? [...tasks, { t: b.dataset.v, ok: false }] : tasks.filter(t => t.t !== b.dataset.v); });
    q("#who")?.querySelectorAll("button").forEach(b => b.onclick = () => { const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); who = on ? [...who, b.dataset.w] : who.filter(w => w !== b.dataset.w); });
    q("#ok").onclick = () => {
      const name = q("#nm").value.trim(); if (!name) { q("#nm").focus(); return toast("Give it a name first."); }
      let url = q("#ur").value.trim(); if (url && !/^https?:\/\//i.test(url)) url = "https://" + url;
      const ot = q("#ot").value.trim(); if (ot && !tasks.some(t => t.t === ot)) tasks.push({ t: ot, ok: false });
      delete p.check; Object.assign(p, { name, due: read("a"), letterDue: read("l"), need, tasks, url, how: q("#hw").value.trim(), notes: q("#no").value.trim() });
      if (isNew) { p.letters = who.map(w => ({ who: w, state: 0 })); S.programs.push(p); $("#sheet").after = () => view(p); }
      save(); close(); askRemind();
    };
    q("#yr")?.addEventListener("click", () => { const c = C.nextYear(p, uid()); S.programs.push(c); save(); $("#sheet").after = () => { view(c); toast("Copied. Check the new dates on the program's page."); }; close(); });
    q("#del")?.addEventListener("click", () => { const c = sheet("Delete this program?", `<p style="margin:16px 4px">${esc(p.name)} and its letter tracking will be gone. This can't be undone.</p><button class="btn" id="y">Delete program</button><button class="btn q" id="k">Keep it</button>`, { short: 1, close: "Back", after: () => view(p) }); c.querySelector("#k").onclick = close; c.querySelector("#y").onclick = () => { S.programs = S.programs.filter(o => o !== p); save(); c.after = null; close(); toast("Program deleted"); }; });
  }

  /* ---------- adding fast ---------- */
  function paste() {
    const s = sheet("Paste a program page", `<p style="margin:14px 4px 10px">Copy the program's web page or email and paste it here. Letters In looks for the deadline, time zone and number of letters. It's read on your phone, with no AI.</p><textarea class="f" id="tx" style="min-height:220px" aria-label="Program text"></textarea><button class="btn" id="ok" style="margin-top:14px">Find the details</button>`, { close: "Cancel" });
    s.querySelector("#ok").onclick = () => {
      const text = s.querySelector("#tx").value; if (!text.trim()) return toast("Paste some text first.");
      const r = C.readPage(text, now()), d = r.due;
      const strip = x => x && { date: x.date, time: x.time, tz: x.tz };
      const info = d ? `<div class="box t"><b>Check this against the page.</b><br><span class="sm">It says: “${esc(d.quote)}”</span>${d.yearGuessed ? '<br><span class="sm warn b">No year was listed, so the year is a guess. Make sure this is the new cycle.</span>' : ""}${d.zoneListed ? "" : '<br><span class="sm warn b">No time zone was listed, so it\'s set to your time.</span>'}${r.need == null ? '<br><span class="sm warn b">Couldn\'t find how many letters it needs.</span>' : ""}</div>` : `<div class="box w"><b>No upcoming deadline found in that text.</b> Fill it in below.</div>`;
      edit(fresh({ name: r.name, url: r.url, due: strip(d), letterDue: strip(r.letterDue), need: r.need ?? 2, tasks: r.tasks.map(t => ({ t, ok: false })) }), true, info);
    };
  }
  function table() {
    const s = sheet("Paste a spreadsheet", `<p style="margin:14px 4px 10px">In Google Sheets or Excel, select your list, copy it, and paste it here. Columns like Program, Deadline, Letters, Link and Status are recognized.</p><textarea class="f" id="tx" style="min-height:200px" aria-label="Spreadsheet rows"></textarea><button class="btn" id="ok" style="margin-top:14px">Read the rows</button><div id="out"></div>`, { close: "Cancel" });
    s.querySelector("#ok").onclick = () => {
      const r = C.readTable(s.querySelector("#tx").value, now()), out = s.querySelector("#out"); if (!r.length) return toast("No rows found. Paste at least a name and a date.");
      out.innerHTML = `<h3>Found ${n(r.length, "program")}</h3><div class="card">${r.map(p => `<div class="item"><span class="g"><span class="nm">${esc(p.name)}</span><span class="sm ${p.due ? "soft" : "warn b"}">${p.due ? C.stated(p.due) : "No date found"}, ${n(p.need, "letter")}${p.sent ? ", submitted" : ""}</span></span></div>`).join("")}</div><button class="btn" id="all" style="margin-top:14px">Add ${r.length === 1 ? "it" : "all " + r.length}</button>`;
      out.querySelector("#all").onclick = () => { S.programs.push(...r.map(fresh)); save(); close(); toast(n(r.length, "program") + " added"); askRemind(); }; out.scrollIntoView({ behavior: "smooth" });
    };
  }
  function addMenu() { const s = sheet("Add a program", `<div style="padding-top:14px"><button class="btn" id="e1">Paste a program page</button><button class="btn q" id="e2">Paste my whole spreadsheet</button><button class="btn q" id="e3">Type one in</button></div>`, { short: 1, close: "Cancel" }); s.querySelector("#e1").onclick = paste; s.querySelector("#e2").onclick = table; s.querySelector("#e3").onclick = () => edit(fresh(), true); }
  async function askRemind() { if (!H.native || S.remind || S.asked || S.sample) return; S.asked = true; S.remind = await H.allowed(true); save(); if (S.remind) toast("Reminders are on. Change them in Settings."); }

  /* ---------- letter writers ---------- */
  function peoplePage() {
    const el = $("#page");
    el.innerHTML = `<h1>Letter writers</h1>${S.people.length ? "" : `<p style="margin-top:12px">Add the people writing for you. Letters In keeps one list per person and writes the email for you.</p>`}` + S.people.map(w => ({ w, j: C.jobs(w, S.programs, now()) })).sort((a, b) => (a.j.find(x => x.l.state < 3)?.at ?? Infinity) - (b.j.find(x => x.l.state < 3)?.at ?? Infinity)).map(({ w, j }) => {
      const open = j.filter(x => x.l.state < 3), first = open.find(x => x.at != null), ask = C.email("ask", w, S.programs, S.me, now()).ids.length, rem = C.email("remind", w, S.programs, S.me, now()).ids.length, last = C.lastNudge(w, S.programs), recent = last && C.daysTo(last, now()) > -3, ty = C.thanks(w, S.programs).length;
      return `<div class="card" style="margin-top:16px"><button class="item" data-w="${w.id}"><span class="g"><span class="nm" style="font-size:19px">${esc(w.name)}</span><span class="sm soft">${j.length ? `${j.length - open.length} of ${j.length} letters in` : "No programs yet"}${first ? `. Next due ${C.fmtDay(first.at)}` : ""}</span></span>${first && first.at < now() + 10 * C.DAY ? dayBox({ at: first.at, late: first.at < now() }) : ""}</button>
        ${open.length ? `<div style="padding:0 14px 14px">${ask ? `<button class="btn" data-m="ask" data-w2="${w.id}">Ask about ${n(ask, "program")}</button>` : ""}${rem ? `<button class="btn ${recent ? "q" : ""}" data-m="remind" data-w2="${w.id}">Remind about ${n(rem, "letter")}</button>` : ""}${last && rem ? `<p class="sm soft" style="margin:8px 2px">Last reminded ${C.fmtDay(last)}.${recent ? " Give them a couple of days." : ""}</p>` : ""}<button class="btn q" data-m="list" data-w2="${w.id}">Send the full list</button></div>` : ty ? `<div style="padding:0 14px 14px"><button class="btn q" data-m="thanks" data-w2="${w.id}">Send a thank-you</button></div>` : ""}</div>`;
    }).join("");
    el.querySelectorAll("[data-w]").forEach(b => b.onclick = () => editPerson(person(b.dataset.w)));
    el.querySelectorAll("[data-m]").forEach(b => b.onclick = () => mail(b.dataset.m, person(b.dataset.w2)));
  }
  function mail(kind, w) {
    if (!S.me) return name(() => mail(kind, w));
    const m = C.email(kind, w, S.programs, S.me, now());
    const s = sheet({ ask: "Ask for a letter", remind: "Send a reminder", list: "Send the full list", thanks: "Send a thank-you" }[kind], `<p class="sm soft" style="margin:14px 4px 8px">This opens in your email app, where you can change it before you send it.</p><pre class="mail"><b>${esc(m.subject)}</b>\n\n${esc(m.body)}</pre><button class="btn" id="go" style="margin-top:16px">Open in email</button><button class="btn q" id="cp">Copy the text</button>${kind === "thanks" ? "" : '<button class="btn q" id="pd">Share a PDF checklist</button>'}`, { close: "Cancel" });
    const sent = () => { if (kind !== "ask" && kind !== "remind") return; const c = sheet("Did you send it?", `<p style="margin:14px 4px">${kind === "ask" ? `If you did, ${n(m.ids.length, "program")} will change to “Asked”.` : "If you did, I'll note the date so you don't remind them twice."}</p><button class="btn" id="y">Yes, I sent it</button><button class="btn q" id="no">Not yet</button>`, { short: 1, close: "Close" }); c.querySelector("#no").onclick = close; c.querySelector("#y").onclick = () => { S.programs.forEach(p => m.ids.includes(p.id) && p.letters.forEach(l => { if (l.who !== w.id || l.state === 3) return; if (kind === "remind") l.nudged = now(); else if (l.state === 0) { l.state = 1; l.asked = now(); } })); save(); close(); }; };
    s.querySelector("#go").onclick = () => { H.mail(w.email, m); sent(); };
    s.querySelector("#cp").onclick = async () => { const ok = await H.copy(m.subject + "\n\n" + m.body); toast(ok ? "Copied" : "Couldn't copy. Press and hold the text instead."); if (ok) sent(); };
    if (kind !== "thanks") s.querySelector("#pd").onclick = async () => { if (await H.file("Letters for " + (S.me || "me").replace(/[^\p{L}\d .-]/gu, "") + ".pdf", C.pdf(w, S.programs, S.me, now()), "application/pdf", true) === "failed") toast("Couldn't make the PDF. Try again."); };
  }
  function name(then) { const s = sheet("Your name", `<label for="me">How you sign your emails</label><input class="f" id="me" maxlength="60" autocomplete="name"><button class="btn" id="ok" style="margin-top:16px">Continue</button>`, { short: 1, close: "Cancel" }); s.querySelector("#ok").onclick = () => { const v = s.querySelector("#me").value.trim(); if (!v) return s.querySelector("#me").focus(); S.me = v; save(); then(); }; }
  function editPerson(w) {
    const isNew = !w; w ||= { id: uid(), name: "", email: "" }; const j = C.jobs(w, S.programs, now());
    const open = S.programs.filter(p => !p.result && !p.letters.some(l => l.who === w.id) && p.letters.length < p.need);
    const s = sheet(isNew ? "New letter writer" : w.name, `<label for="wn">Name, the way you'd greet them</label><input class="f" id="wn" maxlength="60" value="${esc(w.name)}" placeholder="Dr. Rivera" autocomplete="off"><label for="we">Email</label><input class="f" id="we" type="email" autocapitalize="off" value="${esc(w.email)}" autocomplete="off">
      ${j.length ? `<h3>Their programs</h3><div class="card">${j.map(x => `<div class="item"><span class="g"><span class="nm">${esc(x.p.name)}</span><span class="sm soft">${x.at == null ? "No date" : "Due " + C.fmtDay(x.at)}</span></span><span class="st s${x.l.state}">${C.LETTER[x.l.state]}</span></div>`).join("")}</div>` : ""}
      ${open.length ? `<h3>Also use them for</h3><div class="card">${open.map(p => `<button class="item" role="checkbox" aria-checked="false" data-o="${p.id}"><span class="tick">✓</span><span class="g">${esc(p.name)}</span></button>`).join("")}</div>${open.length > 1 ? '<button class="lk" id="ev">Select all</button>' : ""}` : ""}
      <button class="btn" id="ok" style="margin-top:20px">${isNew ? "Add letter writer" : "Save changes"}</button>${isNew ? "" : '<button class="btn d" id="del">Remove this person</button>'}`, { close: "Cancel" });
    const os = [...s.querySelectorAll("[data-o]")]; os.forEach(b => b.onclick = () => b.setAttribute("aria-checked", b.getAttribute("aria-checked") !== "true")); s.querySelector("#ev")?.addEventListener("click", () => os.forEach(b => b.setAttribute("aria-checked", true)));
    s.querySelector("#ok").onclick = () => { const v = s.querySelector("#wn").value.trim(); if (!v) return s.querySelector("#wn").focus(); w.name = v; w.email = s.querySelector("#we").value.trim(); if (isNew) S.people.push(w); os.filter(b => b.getAttribute("aria-checked") === "true").forEach(b => S.programs.find(p => p.id === b.dataset.o).letters.push({ who: w.id, state: 0 })); save(); close(); };
    s.querySelector("#del")?.addEventListener("click", () => { const c = sheet("Remove " + w.name + "?", `<p style="margin:16px 4px">${j.length ? `They'll be taken off ${n(j.length, "program")}, including any letters marked as in.` : "They aren't on any programs."}</p><button class="btn" id="y">Remove</button><button class="btn q" id="k">Keep them</button>`, { short: 1, close: "Back" }); c.querySelector("#k").onclick = close; c.querySelector("#y").onclick = () => { S.people = S.people.filter(o => o !== w); S.programs.forEach(p => p.letters = p.letters.filter(l => l.who !== w.id)); save(); close(); }; });
  }

  /* ---------- settings ---------- */
  function settingsPage() {
    const el = $("#page"), D = [30, 14, 7, 3, 1, 0], site = "https://sergio-i1.github.io/lettersin/";
    el.innerHTML = `<h1>Settings</h1><label for="me">Your name, for emails</label><input class="f" id="me" maxlength="60" value="${esc(S.me)}" autocomplete="name">
      <h3>Reminders</h3>${H.native ? `<div class="card"><button class="item" role="switch" aria-checked="${S.remind}" id="rm"><span class="tick">✓</span><span class="g">Remind me at 9 AM</span></button></div>` : `<p class="sm soft">Phone reminders work in the iPhone app. Here, add the deadlines to your calendar below.</p>`}
      <label>Days before each deadline</label><div class="seg" id="dy">${D.map(d => `<button data-v="${d}" aria-pressed="${S.days.includes(d)}">${d || "Same day"}</button>`).join("")}</div><p class="sm soft" style="margin:8px 4px 0">Missing letters get their own reminders 7 and 3 days before.</p>
      <h3>Your list</h3><div class="card"><button class="item lk" id="ic">Add all deadlines to my calendar</button><button class="item lk" id="cs">Export as a spreadsheet</button><button class="item lk" id="bk">Save a backup</button><button class="item lk" id="rs">Restore a backup</button></div><input type="file" id="fl" accept=".json,application/json" hidden>
      <h3>About</h3><p class="sm">Everything stays on this device. No account, no ads, no tracking, no AI.</p><p class="sm soft" style="margin-top:8px">Always check a deadline on the program's own page. Idea from Sergio Ibarra. Built with Claude.</p><p class="sm" style="margin-top:8px"><a href="${site}privacy.html" target="_blank" rel="noopener">Privacy</a> &nbsp; <a href="${site}support.html" target="_blank" rel="noopener">Support</a></p><button class="btn d" id="wp" style="margin-top:14px">Erase everything</button>`;
    $("#me").onchange = e => { S.me = e.target.value.trim(); save(); };
    $("#rm")?.addEventListener("click", async () => { if (S.remind) S.remind = false; else { S.remind = await H.allowed(true); if (!S.remind) toast("Turn on notifications for Letters In in your phone's Settings."); } save(); render(); });
    $("#dy").querySelectorAll("button").forEach(b => b.onclick = () => { const d = +b.dataset.v; S.days = S.days.includes(d) ? S.days.filter(x => x !== d) : [...S.days, d]; save(); b.setAttribute("aria-pressed", S.days.includes(d)); });
    const give = async (...a) => { if (!S.programs.length) return toast("Add a program first."); if (await H.file(...a) === "failed") toast("Couldn't make that file. Try again."); };
    $("#ic").onclick = () => give("Application deadlines.ics", C.ics(S.programs, now()), "text/calendar"); $("#cs").onclick = () => give("Applications.csv", "\ufeff" + C.csv(C.sortPrograms(S.programs, now()), S.people), "text/csv"); $("#bk").onclick = () => give(`Letters In backup ${C.iso(new Date())}.json`, JSON.stringify({ app: "lettersin", ...S }), "application/json");
    $("#rs").onclick = () => $("#fl").click();
    $("#fl").onchange = async e => { let d; try { d = JSON.parse(await e.target.files[0].text()); } catch (x) { } e.target.value = ""; if (d?.app !== "lettersin" || !Array.isArray(d.programs) || !Array.isArray(d.people)) return toast("That isn't a Letters In backup."); const c = sheet("Restore this backup?", `<p style="margin:16px 4px">It has ${n(d.programs.length, "program")} and will replace the ${S.programs.length} here now.</p><button class="btn" id="y">Replace my list</button><button class="btn q" id="k">Cancel</button>`, { short: 1, close: "Back" }); c.querySelector("#k").onclick = close; c.querySelector("#y").onclick = () => { const ids = new Set(d.people.map(w => w.id)); Object.assign(S, blank(), { me: String(d.me || ""), people: d.people.map(w => ({ id: String(w.id), name: String(w.name), email: String(w.email || "") })), programs: d.programs.map(p => fresh({ ...p, letters: (p.letters || []).filter(l => ids.has(l.who)).map(l => ({ who: String(l.who), state: Math.min(3, Math.max(0, l.state | 0)), ...(l.asked > 0 ? { asked: +l.asked } : {}), ...(l.nudged > 0 ? { nudged: +l.nudged } : {}) })), need: Math.min(9, Math.max(0, p.need | 0)), tasks: (p.tasks || []).map(t => ({ t: String(t.t), ok: !!t.ok })), id: /^[a-z0-9]+$/.test(p.id) ? p.id : uid() })), remind: S.remind }); save(); close(); toast("Backup restored"); }; };
    $("#wp").onclick = () => { const c = sheet("Erase everything?", `<p style="margin:16px 4px">${n(S.programs.length, "program")} and ${n(S.people.length, "letter writer")} will be erased from this device. This can't be undone.</p><button class="btn" id="y">Erase everything</button><button class="btn q" id="k">Keep my list</button>`, { short: 1, close: "Back" }); c.querySelector("#k").onclick = close; c.querySelector("#y").onclick = () => { Object.keys(S).forEach(k => delete S[k]); Object.assign(S, blank()); save(); close(); go("programs"); }; };
  }

  function render() { const y = $("#page").scrollTop; ({ programs: programsPage, people: peoplePage, settings: settingsPage })[tab]();
    if (S.sample) { const d = document.createElement("div"); d.className = "box t"; d.id = "try"; d.style.margin = "0 auto 16px"; d.innerHTML = '<b>Test run.</b> These programs are made up. <button class="lk" style="min-height:44px">Clear them and start mine</button>'; $("#page").prepend(d); d.querySelector("button").onclick = endTest; }
    $("#page").scrollTop = y; const a = $("#add"); a.hidden = tab === "settings" || (tab === "programs" && !S.programs.length); a.textContent = tab === "people" ? "Add letter writer" : "Add program"; a.onclick = tab === "people" ? () => editPerson() : addMenu; document.querySelectorAll("#tabs button").forEach(b => { b.classList.toggle("on", b.dataset.t === tab); b.setAttribute("aria-current", b.dataset.t === tab ? "page" : "false"); }); }
  function go(t) { tab = t; $("#page").scrollTop = 0; render(); $("#page").scrollTop = 0; }
  document.querySelectorAll("#tabs button").forEach(b => b.onclick = () => go(b.dataset.t));
  render(); H.onTap(id => { const p = S.programs.find(o => o.id === id); if (p) view(p); }); H.onResume(() => { if ($("#sheet").hidden) render(); }); window.__S = S;
})();
