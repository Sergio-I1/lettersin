// Letters In: the rules. No screen code here, so everything can be tested with `npm test`.
(function (root) {
  const DAY = 864e5;
  const ZONES = [
    ["", "My time"], ["America/New_York", "Eastern"], ["America/Chicago", "Central"], ["America/Denver", "Mountain"],
    ["America/Los_Angeles", "Pacific"], ["America/Anchorage", "Alaska"], ["Pacific/Honolulu", "Hawaii"], ["UTC", "UTC"],
    ["Europe/London", "UK"], ["Europe/Berlin", "Central Europe"], ["Etc/GMT+12", "Anywhere on Earth"]
  ];
  const ABBR = { est: 1, edt: 1, et: 1, eastern: 1, cst: 2, cdt: 2, ct: 2, central: 2, mst: 3, mdt: 3, mt: 3, mountain: 3, pst: 4, pdt: 4, pt: 4, pacific: 4, akst: 5, hst: 6, utc: 7, gmt: 7, bst: 8, cet: 9, cest: 9, aoe: 10 };
  const zoneName = tz => (ZONES.find(z => z[0] === (tz || "")) || ["", tz])[1];
  const LETTER = ["Not asked", "Asked", "Said yes", "Letter in"];
  const TASKS = ["Statement", "Resume or CV", "Transcript", "Online form"];
  const p2 = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const validDate = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ""); if (!m) return false; const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3])); return d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3]; };

  // A wall-clock time in some time zone → the real moment
  function moment(due) {
    if (!due || !validDate(due.date)) return null;
    const [y, mo, d] = due.date.split("-").map(Number), [h, mi] = (due.time || "23:59").split(":").map(Number);
    if (!due.tz) return new Date(y, mo - 1, d, h, mi).getTime();
    const want = Date.UTC(y, mo - 1, d, h, mi);
    const wall = t => { const o = {}; for (const p of new Intl.DateTimeFormat("en-US", { timeZone: due.tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(t)) o[p.type] = +p.value; return Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute); };
    let t = want; for (let i = 0; i < 3; i++) t += want - wall(t);
    return t;
  }
  // Whole calendar days from today, in the reader's own time
  const daysTo = (t, now) => Math.round((new Date(t).setHours(12, 0, 0, 0) - new Date(now).setHours(12, 0, 0, 0)) / DAY);

  const lettersIn = p => p.letters.filter(l => l.state === 3).length;
  const lettersLeft = p => Math.max(0, p.need - lettersIn(p));
  const letterDue = p => p.letterDue && validDate(p.letterDue.date) ? p.letterDue : p.due;
  const done = p => p.sent && lettersLeft(p) === 0;
  // The next thing that can actually sink this application
  function next(p, now) {
    const a = moment(p.due), l = moment(letterDue(p)), left = lettersLeft(p);
    if (done(p)) return { kind: "done", at: a };
    if (!p.sent && a != null && (a <= l || !left)) return { kind: "app", at: a, late: a < now };
    if (left && l != null) return { kind: "letter", at: l, late: l < now };
    return { kind: p.sent ? "letter" : "app", at: a, late: a != null && a < now };
  }
  function sortPrograms(list, now) {
    const key = p => next(p, now).at ?? Infinity;
    return [...list].sort((a, b) => key(a) - key(b) || a.name.localeCompare(b.name));
  }
  function groups(list, now) {
    const g = { late: [], week: [], month: [], later: [], nodate: [], done: [], closed: [] };
    for (const p of sortPrograms(list, now)) {
      if (p.result) { g.closed.push(p); continue; }
      const n = next(p, now);
      if (n.kind === "done") g.done.push(p);
      else if (n.at == null) g.nodate.push(p);
      else if (n.late) g.late.push(p);
      else { const d = daysTo(n.at, now); (d <= 7 ? g.week : d <= 31 ? g.month : g.later).push(p); }
    }
    return g;
  }

  /* ---------- reading a program page ---------- */
  const MON = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
  const NUM = { one: 1, two: 2, three: 3, four: 4, a: 1, an: 1 };
  function readDates(text, now) {
    const out = [], re = /\b(?:(jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(20\d\d))?|(\d{1,2})\s+(jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\.?(?:,?\s+(20\d\d))?|(\d{1,2})\/(\d{1,2})(?:\/(20\d\d|\d\d))?|(20\d\d)-(\d\d)-(\d\d))\b/gi;
    let m;
    while ((m = re.exec(text))) {
      let y, mo, d;
      if (m[1]) { mo = MON.indexOf(m[1].slice(0, 3).toLowerCase()) + 1; d = +m[2]; y = m[3]; }
      else if (m[4]) { mo = MON.indexOf(m[5].slice(0, 3).toLowerCase()) + 1; d = +m[4]; y = m[6]; }
      else if (m[7]) { mo = +m[7]; d = +m[8]; y = m[9]; } else { y = m[10]; mo = +m[11]; d = +m[12]; }
      y = y ? +y : null; if (y && y < 100) y += 2000;
      const guessed = !y;
      if (!y) { const n = new Date(now); y = n.getFullYear(); if (new Date(y, mo - 1, d, 23, 59) < n) y++; }
      const date = `${y}-${p2(mo)}-${p2(d)}`; if (!validDate(date)) continue;
      out.push({ date, at: m.index, end: re.lastIndex, guessed });
    }
    return out;
  }
  function readTime(s) {
    let time = null, m = /\b(\d{1,2})(?::(\d\d))?\s*([ap])\.?\s?m\b\.?/i.exec(s);
    if (m && +m[1] >= 1 && +m[1] <= 12) time = `${p2(+m[1] % 12 + (/p/i.test(m[3]) ? 12 : 0))}:${m[2] || "00"}`;
    else if ((m = /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(s))) time = `${p2(+m[1])}:${m[2]}`;
    else if (/\bmidnight\b/i.test(s)) time = "23:59"; else if (/\bnoon\b/i.test(s)) time = "12:00";
    const z = /\b(EST|EDT|ET|CST|CDT|CT|MST|MDT|MT|PST|PDT|PT|AKST|HST|UTC|GMT|BST|CEST|CET|AoE)\b|\b(eastern|central|mountain|pacific)\s+(?:standard\s+|daylight\s+)?time\b/.exec(s) || /\b(eastern|central|mountain|pacific)\s+(?:standard\s+|daylight\s+)?time\b/i.exec(s) || (/anywhere on earth/i.test(s) ? ["", "aoe"] : null);
    return { time, tz: z ? ZONES[ABBR[(z[1] || z[2]).toLowerCase()]][0] : "" };
  }
  function readPage(text, now) {
    text = String(text || "").slice(0, 60000).replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ");
    const found = readDates(text, now).map((d, i, all) => {
      // Only look inside the same line or sentence, and not past the neighbouring dates
      const from = Math.max(all[i - 1]?.end ?? 0, d.at - 140), to = Math.min(all[i + 1]?.at ?? text.length, d.end + 120);
      const before = text.slice(from, d.at).split(/\n|;|[.!?]\s+(?=[A-Z])/).pop(), after = text.slice(d.end, to).split(/\n|;|[.!?]\s+(?=[A-Z])/)[0];
      const near = before + " ~ " + after, t = readTime(after).time ? readTime(after) : readTime(near);
      if (!t.tz) t.tz = readTime(near).tz;
      let score = 0;
      if (/deadline|\bdue\b|submit(ted)?\s+by|apply\s+by|\bcloses?\b|received\s+by|no later than/i.test(near)) score += 3;
      if (/(?:\b(?:by|until|before|through|to)|\s[-–])\s*:?\s*(\w+day,?\s*)?$/i.test(before)) score += 1;
      if (/\bopen(s|ed)?\b|opening|notif|decision|announce|offer|begins?\b|starts?\b|program (dates|runs)|held|updated|posted|session|move.?in|orientation/i.test(before.slice(-60)) && !/deadline|\bdue\b/i.test(before.slice(-60))) score -= 4;
      if (moment({ date: d.date, ...t }) < now) score -= 3;
      const L = /letters?\b|recommend|referee|references?\b/i.test(near), A = /application|apply|materials|\ball\b/i.test(near);
      return { date: d.date, time: t.time || "23:59", tz: t.tz, zoneListed: !!t.tz, yearGuessed: d.guessed, score, letter: L && !A, both: L && A, quote: (before.trimStart() + text.slice(d.at, d.end) + after).trim().slice(-0).slice(0, 170) };
    });
    const best = f => found.filter(f).sort((a, b) => b.score - a.score || (a.date < b.date ? -1 : 1))[0];
    const due = best(d => !d.letter && d.score > 0), letter = best(d => d.letter && d.score > 0);
    const l = /\b(?:(?:at least|up to|minimum of)\s+)?(one|two|three|four|[1-4])\s*(?:\(\d\)\s*)?(?:\w+\s+){0,3}?(?:letters?|recommendations?|references?|recommenders?|referees?)\b/i.exec(text) || /(?:letters?|recommendations?|references?)[^.\n]{0,40}?\b(?:at least\s+)?(one|two|three|four|[1-4])\b(?!\s*(?:page|day|week|\/|:))/i.exec(text);
    const need = l ? NUM[l[1].toLowerCase()] || +l[1] : null;
    const url = (/https?:\/\/[^\s<>")\]]+/.exec(text) || [""])[0].replace(/[.,;]+$/, "");
    const lines = text.split("\n").map(s => s.trim()).filter(s => s.length > 5 && s.length < 110 && !/^https?:/.test(s));
    const name = (lines.find(s => /\b(REU|program|fellowship|scholar|research experience|summer|institute|internship)\b/i.test(s) && !/deadline|\bdue\b|must|apply (now|here)|[.!?]$/i.test(s)) || lines[0] || "").replace(/^#+\s*/, "").slice(0, 80);
    const tasks = TASKS.filter((t, i) => [/statement|essay|personal/i, /\bCV\b|r[eé]sum[eé]/i, /transcript/i, /\bform\b|portal|online application|ETAP/i][i].test(text));
    return { name, url, need, due: due || null, letterDue: letter && due && moment(letter) !== moment(due) ? letter : null, tasks, found: found.filter(d => d.score > -3) };
  }

  /* ---------- pasting a whole spreadsheet ---------- */
  function cells(text) {
    const sep = text.split("\n")[0].includes("\t") ? "\t" : ",", rows = []; let row = [], c = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"' && c === "") q = true; else if (ch === sep) { row.push(c); c = ""; }
      else if (ch === "\n") { row.push(c.replace(/\r$/, "")); rows.push(row); row = []; c = ""; } else c += ch;
    }
    row.push(c.replace(/\r$/, "")); rows.push(row);
    return rows.map(r => r.map(x => x.trim())).filter(r => r.some(Boolean));
  }
  function readTable(text, now) {
    const rows = cells(String(text || "").trim()); if (!rows.length) return [];
    const head = rows[0].map(h => h.toLowerCase()), has = !readDates(rows[0].join(" "), now).length && head.some(h => /program|name|deadline|due|school|link/.test(h));
    const col = (re, not) => has ? head.findIndex(h => re.test(h) && !(not && not.test(h))) : -1;
    const I = { name: col(/program|name|title/), school: col(/school|university|institution/), ld: col(/(letter|rec|ref).*(due|deadline|date)/), due: col(/due|deadline|date/, /letter|\brec|\bref|open|start|notif/), need: col(/letter|\brecs?\b|recommend|reference/, /due|deadline|date/), url: col(/link|url|site/), sent: col(/status|submitted|applied/) };
    const when = s => { const d = readDates(s || "", now)[0]; return d ? { date: d.date, time: readTime(s.slice(d.end)).time || "23:59", tz: readTime(s).tz } : null; };
    return rows.slice(has ? 1 : 0).map(r => {
      const dateAt = I.due >= 0 ? I.due : r.findIndex(c => readDates(c, now).length);
      let name = I.name >= 0 ? r[I.name] : I.school >= 0 ? r[I.school] : r.find((c, i) => i !== dateAt && c && !/^https?:/.test(c));
      if (I.name >= 0 && I.school >= 0 && r[I.school] && name && !name.includes(r[I.school])) name = r[I.school] + ": " + name;
      const n = parseInt(r[I.need], 10), st = r[I.sent] || "";
      return { name: (name || "").slice(0, 80), due: when(r[dateAt]), letterDue: I.ld >= 0 ? when(r[I.ld]) : null, need: n >= 0 && n <= 5 ? n : 2, url: r.find(c => /^https?:\/\//.test(c)) || "", sent: /^(yes|y|x|true|done|submitted|applied)\b/i.test(st) && !/not/i.test(st) };
    }).filter(p => p.name);
  }

  /* ---------- letter writers ---------- */
  const fmtDay = (t, year) => new Date(t).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", ...(year ? { year: "numeric" } : {}) });
  const fmtTime = t => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  // As the program states it: "Fri, Jan 15, 2027, 11:59 PM Eastern"
  function stated(due) {
    const [y, m, d] = due.date.split("-").map(Number), [h, mi] = (due.time || "23:59").split(":").map(Number), w = new Date(y, m - 1, d, h, mi);
    return `${fmtDay(w, true)}, ${fmtTime(w)}${due.tz ? " " + zoneName(due.tz) : ""}`;
  }
  function jobs(person, programs, now) {
    return programs.filter(p => !p.result).flatMap(p => p.letters.filter(l => l.who === person.id).map(l => ({ p, l, due: letterDue(p), at: moment(letterDue(p)) })))
      .sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity));
  }
  // Where things stand, for thanking someone once their letters are in
  function thanks(person, programs) { return programs.filter(p => p.letters.some(l => l.who === person.id && l.state === 3)); }
  // Most recent reminder to this person about letters that are still open
  const lastNudge = (person, programs) => Math.max(0, ...programs.filter(p => !p.result).flatMap(p => p.letters.filter(l => l.who === person.id && l.state < 3).map(l => l.nudged || 0)));
  function email(kind, person, programs, me, now) {
    const all = jobs(person, programs, now), row = j => `- ${j.p.name}\n  Due: ${j.at == null ? "date not set yet" : stated(j.due)}${j.p.url ? "\n  " + j.p.url : ""}${j.p.how ? "\n  How to send it: " + j.p.how : ""}`;
    const hi = `Hi ${person.name},\n\n`, bye = `\n\nThank you,\n${me || ""}`.trimEnd() + "\n", n = x => `${x.length} ${x.length === 1 ? "program" : "programs"}`;
    if (kind === "thanks") {
      const t = thanks(person, programs), good = t.filter(p => p.result === "Accepted"), said = p => ({ Accepted: "I got in", Waitlisted: "waitlisted", "Not this time": "not this time", Withdrew: "I withdrew" })[p.result] || "still waiting to hear";
      return { ids: t.map(p => p.id), subject: good.length ? "Good news, and thank you" : "Thank you for my recommendation letters", body: `${hi}Thank you for writing ${t.length === 1 ? "a letter" : t.length + " letters"} for me. I know it takes real time, and I'm grateful.\n\nHere is where things stand:\n\n${t.map(p => `- ${p.name}: ${said(p)}`).join("\n")}${bye}` };
    }
    if (kind === "ask") {
      const j = all.filter(x => x.l.state === 0);
      return { ids: j.map(x => x.p.id), subject: "Would you be willing to write me a recommendation letter?", body: `${hi}I'm applying to ${n(j)} and I'd like to ask if you would be comfortable writing me a strong recommendation letter.\n\nHere ${j.length === 1 ? "it is" : "they are, earliest deadline first"}:\n\n${j.map(row).join("\n\n")}\n\nI can send my resume, transcript and statement, and anything else that would help. If the timing doesn't work or you'd rather not, I completely understand.${bye}` };
    }
    if (kind === "remind") {
      const j = all.filter(x => (x.l.state === 1 || x.l.state === 2) && x.at != null && daysTo(x.at, now) <= 14);
      const f = j.find(x => x.at >= now), late = j.filter(x => x.at < now);
      return { ids: j.map(x => x.p.id), subject: f ? `Reminder: letter due ${fmtDay(f.at)}` : "Checking on my recommendation letter", body: `${hi}Thank you again for helping me with ${j.length === 1 ? "this application" : "these applications"}. This is a quick reminder about ${j.length === 1 ? "a letter that hasn't" : j.length + " letters that haven't"} shown up on my end yet:\n\n${j.map(row).join("\n\n")}\n\n${late.length ? "I know a deadline has passed. If it already went in, please ignore this. " : ""}If you've already sent ${j.length === 1 ? "it" : "any of them"}, just let me know and I'll check with the program. If a link never reached you, tell me and I'll have it sent again.${bye}` };
    }
    const j = all.filter(x => x.l.state < 3);
    return { ids: j.map(x => x.p.id), subject: `My application list: ${n(j)}`, body: `${hi}Here is everything I need a letter for, in one place, earliest deadline first:\n\n${j.map(row).join("\n\n")}\n\nI'll send an update if anything changes.${bye}` };
  }

  /* ---------- a one-page PDF for the letter writer, made on the phone ---------- */
  const W = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  const latin = s => String(s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, "-").replace(/[^\x20-\x7e\xa1-\xff]/g, c => { const b = c.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); return /^[\x20-\x7e]+$/.test(b) ? b : ""; });
  const width = (s, z) => [...latin(s)].reduce((t, c) => t + (W[c.charCodeAt(0) - 32] || 556), 0) * z / 1000 * 1.04;
  function wrap(s, z, max) {
    const out = []; let l = "";
    for (let w of latin(s).split(" ")) {
      while (width(w, z) > max) { let k = w.length; while (k > 1 && width(w.slice(0, k), z) > max) k--; if (l) { out.push(l); l = ""; } out.push(w.slice(0, k)); w = w.slice(k); }
      if (l && width(l + " " + w, z) > max) { out.push(l); l = w; } else l = l ? l + " " + w : w;
    }
    if (l || !out.length) out.push(l); return out;
  }
  function pdf(person, programs, me, now) {
    const pages = [[]]; let y = 740; const e = s => latin(s).replace(/[\\()]/g, "\\$&");
    const T = (x, s, z, b, g = 0) => pages.at(-1).push(`BT /F${b ? 2 : 1} ${z} Tf ${g} g ${x} ${y} Td (${e(s)}) Tj ET`);
    const room = h => { if (y - h < 50) { pages.push([]); y = 740; } };
    T(50, "Letters requested by " + (me || "me"), 18, 1); y -= 18; T(50, `For ${person.name}. Updated ${fmtDay(now, true)}. Earliest deadline first.`, 10, 0, .35); y -= 26;
    for (const j of jobs(person, programs, now).filter(j => j.l.state < 3)) {
      const name = wrap(j.p.name, 12, 300), due = wrap(j.at == null ? "Date not set" : stated(j.due), 10, 180), more = [j.p.url, j.p.how && "How to send it: " + j.p.how].filter(Boolean).flatMap(s => wrap(s, 9, 470)).slice(0, 5);
      const h = Math.max(name.length * 15, due.length * 13) + more.length * 12 + 16; room(h);
      pages.at(-1).push(`0.8 G 0.7 w 50 ${y + 15} m 562 ${y + 15} l S 0.3 G 1 w 50 ${y - 2} 10 10 re S`);
      const top = y; name.forEach(s => { T(70, s, 12, 1); y -= 15; }); const b1 = y; y = top; due.forEach(s => { T(382, s, 10, 1); y -= 13; }); y = Math.min(y, b1);
      more.forEach(s => { T(70, s, 9, 0, .35); y -= 12; }); y -= 16;
    }
    const o = ["<</Type/Catalog/Pages 2 0 R>>", `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => 5 + i * 2 + " 0 R").join(" ")}]>>`, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>", "<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>"];
    pages.forEach((p, i) => { const s = p.join("\n"); o.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${6 + i * 2} 0 R>>`, `<</Length ${s.length}>>\nstream\n${s}\nendstream`); });
    let s = "%PDF-1.4\n"; const at = o.map((x, i) => { const k = s.length; s += `${i + 1} 0 obj\n${x}\nendobj\n`; return k; }), xr = s.length;
    return s + `xref\n0 ${o.length + 1}\n0000000000 65535 f \n${at.map(k => String(k).padStart(10, "0") + " 00000 n \n").join("")}trailer<</Size ${o.length + 1}/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`;
  }

  /* ---------- month view, search, next year ---------- */
  function events(programs) {
    const out = {}, put = (t, p, kind) => { const k = iso(new Date(t)); (out[k] ||= []).push({ p, kind, at: t }); };
    for (const p of programs) {
      if (p.result) continue;
      const a = moment(p.due), l = moment(letterDue(p)), left = lettersLeft(p);
      if (a != null && !p.sent) put(a, p, "app");
      if (l != null && left && (p.sent || iso(new Date(l)) !== iso(new Date(a ?? 0)))) put(l, p, "letter");
    }
    return out;
  }
  const plain = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  function search(programs, people, text, show) {
    const w = plain(text).split(/\s+/).filter(Boolean);
    return programs.filter(p => {
      if (show === "letters" && (p.result || !lettersLeft(p))) return false;
      if (show === "unsent" && (p.result || p.sent)) return false;
      const hay = plain([p.name, p.notes, p.how, p.result, ...p.letters.map(l => people.find(x => x.id === l.who)?.name)].join(" "));
      return w.every(x => hay.includes(x));
    });
  }
  function nextYear(p, id) {
    const up = d => { if (!d) return null; const [y, m, day] = d.date.split("-"); const date = `${+y + 1}-${m}-${day}`; return { ...d, date: validDate(date) ? date : `${+y + 1}-02-28` }; };
    return { ...p, id, due: up(p.due), letterDue: up(p.letterDue), letters: p.letters.map(l => ({ who: l.who, state: 0 })), tasks: p.tasks.map(t => ({ t: t.t, ok: false })), sent: false, result: "", check: true };
  }

  /* ---------- reminders, calendar, backup ---------- */
  function reminders(programs, people, days, now) {
    const out = [], nm = id => people.find(x => x.id === id)?.name;
    for (const p of programs) {
      if (p.result || done(p)) continue;
      const a = moment(p.due), l = moment(letterDue(p)), left = lettersLeft(p);
      const add = (t, d, title, body) => { const w = new Date(t); w.setDate(w.getDate() - d); w.setHours(9, 0, 0, 0); if (w > now && w < t) out.push({ at: +w, title, body, p: p.id }); };
      const inD = d => d === 0 ? "today" : d === 1 ? "tomorrow" : `in ${d} days`;
      if (!p.sent && a != null) for (const d of days) add(a, d, `${p.name}: due ${inD(d)}`, `Due ${fmtDay(a)} at ${fmtTime(a)} your time.`);
      if (left && l != null) for (const d of [7, 3]) { const who = p.letters.filter(x => x.state < 3).map(x => nm(x.who)).filter(Boolean); add(l, d, `${left} ${left === 1 ? "letter" : "letters"} missing: ${p.name}`, `Due ${inD(d)}.${who.length ? " Check with " + who.join(" and ") + "." : " Nobody is assigned yet."}`); }
    }
    return out.sort((a, b) => a.at - b.at).slice(0, 60); // iPhone keeps at most 64
  }
  function ics(programs, now) {
    const z = t => new Date(t).toISOString().replace(/[-:]|\.\d+/g, ""), esc = s => s.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n"), ev = [];
    const fold = s => s.match(/.{1,70}/gu).join("\r\n ");
    const add = (id, t, title, url) => ev.push("BEGIN:VEVENT", `UID:${id}@lettersin`, `DTSTAMP:${z(now)}`, `DTSTART:${z(t - 30 * 6e4)}`, `DTEND:${z(t)}`, `SUMMARY:${esc(title)}`, ...(url ? [`URL:${url}`] : []), "END:VEVENT");
    for (const p of programs) { if (p.result) continue; const a = moment(p.due), l = p.letterDue && moment(p.letterDue); if (a != null && !p.sent) add(p.id, a, "DUE: " + p.name, p.url); if (l && l !== a && lettersLeft(p)) add(p.id + "-l", l, "LETTERS DUE: " + p.name, p.url); }
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Letters In//EN", ...ev, "END:VCALENDAR", ""].map(s => s && fold(s)).join("\r\n");
  }
  function csv(programs, people) {
    const q = s => { s = String(s ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }, d = x => x && validDate(x.date) ? `${x.date} ${x.time}${x.tz ? " " + zoneName(x.tz) : ""}` : "";
    return [["Program", "Deadline", "Letter deadline", "Letters needed", "Letters in", "Letter writers", "Submitted", "Result", "Link", "Notes"], ...programs.map(p => [p.name, d(p.due), d(p.letterDue), p.need, lettersIn(p), p.letters.map(l => `${people.find(x => x.id === l.who)?.name}: ${LETTER[l.state]}`).join("; "), p.sent ? "yes" : "no", p.result || "", p.url, p.notes])].map(r => r.map(q).join(",")).join("\r\n");
  }
  root.Core = { DAY, ZONES, LETTER, TASKS, zoneName, iso, validDate, moment, daysTo, lettersIn, lettersLeft, letterDue, done, next, sortPrograms, groups, events, search, nextYear, thanks, lastNudge, readPage, readTable, jobs, email, pdf, reminders, ics, csv, stated, fmtDay, fmtTime };
})(typeof window !== "undefined" ? window : globalThis);
