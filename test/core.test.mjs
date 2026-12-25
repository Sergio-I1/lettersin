process.env.TZ = "America/Chicago";
import test from "node:test"; import assert from "node:assert/strict"; import { execFileSync } from "node:child_process"; import { writeFileSync } from "node:fs"; await import("../web/core.js");
const C = globalThis.Core, now = +new Date(2026, 11, 23, 1, 30), P = o => ({ id: "p1", name: "X", due: null, letterDue: null, need: 2, letters: [], sent: false, url: "", ...o });
const D = (date, time = "23:59", tz = "") => ({ date, time, tz });
test("time zones: Eastern midnight is 10:59 PM in Texas, and daylight saving is right", () => {
  assert.equal(new Date(C.moment(D("2027-02-12", "23:59", "America/New_York"))).toISOString(), "2027-02-13T04:59:00.000Z");
  assert.equal(new Date(C.moment(D("2027-03-30", "23:59", "America/New_York"))).toISOString(), "2027-03-31T03:59:00.000Z");
  assert.equal(new Date(C.moment(D("2027-01-10", "23:59", "Etc/GMT+12"))).toISOString(), "2027-01-11T11:59:00.000Z");
  assert.equal(C.fmtTime(C.moment(D("2027-02-12", "23:59", "America/New_York"))), "10:59 PM");
  assert.equal(C.moment(D("2027-02-31")), null); assert.equal(C.moment(null), null);
});
test("days count calendar days, not 24-hour blocks", () => { assert.equal(C.daysTo(+new Date(2026, 11, 24, 0, 5), now), 1); assert.equal(C.daysTo(+new Date(2026, 11, 23, 23, 59), now), 0); });
test("reads program pages", () => {
  let r = C.readPage("Summer Bioengineering REU\nApplications open October 1, 2026.\nApplication deadline: January 3, 2027 at 5:00pm CST. No exceptions.\nDecisions sent mid March, starting March 15, 2027.\nPlease provide two letters of recommendation, a statement, CV and transcript.\nhttps://example.edu/reu.", now);
  assert.deepEqual([r.due.date, r.due.time, r.due.tz, r.need, r.url, r.name, r.letterDue], ["2027-01-03", "17:00", "America/Chicago", 2, "https://example.edu/reu", "Summer Bioengineering REU", null]);
  assert.deepEqual(r.tasks, ["Statement", "Resume or CV", "Transcript"]);
  r = C.readPage("Broad program\nApplication opened Oct 26, 2026; due Jan 10, 2027 at 11:59 PM ET; letters due Jan 11, 2027.", now);
  assert.deepEqual([r.due.date, r.due.tz, r.letterDue.date], ["2027-01-10", "America/New_York", "2027-01-11"]);
  r = C.readPage("Applications and reference letters must be received by 11:59 pm MST on Sat, Feb 6, 2027. The program runs June 1 to August 5.", now);
  assert.deepEqual([r.due.date, r.due.time, r.due.tz], ["2027-02-06", "23:59", "America/Denver"]);
  r = C.readPage("All materials are due by February 15. At least one letter is required (two maximum).", now);
  assert.deepEqual([r.due.date, r.due.yearGuessed, r.need], ["2027-02-15", true, 1]);
  r = C.readPage("Application Period: November 17, 2026 – February 1, 2027 (11:59 PM, EST).\nLetters must be submitted by the close.", now);
  assert.deepEqual([r.due.date, r.due.tz], ["2027-02-01", "America/New_York"]);
  r = C.readPage("Learn about our lab. We may 3D print.", now); assert.equal(r.due, null);
  assert.equal(C.readPage("", now).due, null);
});
test("an application is not finished until the letters are in", () => {
  const p = P({ due: D("2027-01-05"), sent: true, letters: [{ who: "a", state: 3 }, { who: "b", state: 1 }] });
  assert.equal(C.done(p), false); assert.equal(C.next(p, now).kind, "letter"); p.letters[1].state = 3; assert.equal(C.done(p), true);
  assert.equal(C.next(P({ due: D("2027-01-10"), letterDue: D("2027-01-02") }), now).kind, "letter");
  const g = C.groups([P({ due: D("2026-12-20") }), P({ due: D("2026-12-28") }), P({ due: D("2027-01-20") }), P({ due: D("2027-03-20") }), P({}), p, P({ result: "Accepted" })], now);
  assert.deepEqual(Object.values(g).map(x => x.length), [1, 1, 1, 1, 1, 1, 1]);
});
test("pastes a spreadsheet with or without headers", () => {
  const r = C.readTable("School\tProgram\tDeadline\tLetters\tLink\tStatus\nTufts\tBio REU\t2/1/2027\t2\thttps://a.edu\tnot submitted\nVCU\t\"Mechano, bio\"\tFeb 5 2027 5pm ET\t1\t\tSubmitted\n", now);
  assert.deepEqual(r.map(x => [x.name, x.due.date, x.due.time, x.need, x.sent]), [["Tufts: Bio REU", "2027-02-01", "23:59", 2, false], ["VCU: Mechano, bio", "2027-02-05", "17:00", 1, true]]);
  assert.deepEqual(C.readTable("RIT biomanufacturing, 2/15/2027\nClarkson, 3/1/2027", now).map(x => [x.name, x.due.date]), [["RIT biomanufacturing", "2027-02-15"], ["Clarkson", "2027-03-01"]]);
});
const dr = { id: "a", name: "Dr. Núñez" }, list = [P({ id: "1", name: "Late one", due: D("2027-02-20"), letters: [{ who: "a", state: 2 }] }), P({ id: "2", name: "Soon one (NSF)", due: D("2026-12-30", "17:00", "America/New_York"), url: "https://x.edu/" + "a".repeat(200), letters: [{ who: "a", state: 1 }] }), P({ id: "3", name: "Got it", due: D("2027-01-02"), letters: [{ who: "a", state: 3 }] }), P({ id: "4", name: "New", due: D("2027-01-09"), letters: [{ who: "a", state: 0 }] })];
test("emails only include the right programs", () => {
  assert.deepEqual(C.email("remind", dr, list, "Sam", now).ids, ["2"]); assert.deepEqual(C.email("ask", dr, list, "Sam", now).ids, ["4"]); assert.deepEqual(C.email("list", dr, list, "Sam", now).ids, ["2", "4", "1"]);
  assert.match(C.email("remind", dr, list, "Sam", now).body, /Wed, Dec 30, 2026, 5:00 PM Eastern/);
});
test("reminders stop when the work is done, and never fire in the past", () => {
  const r = C.reminders([P({ due: D("2027-01-10"), letters: [{ who: "a", state: 1 }] })], [dr], [14, 7, 1], now);
  assert.equal(r.length, 5); assert.ok(r.every(x => x.at > now)); assert.match(r.find(x => /missing/.test(x.title)).body, /Núñez/);
  assert.equal(C.reminders([P({ due: D("2027-01-10"), sent: true, need: 0 })], [dr], [7], now).length, 0);
  assert.equal(C.reminders(Array.from({ length: 80 }, () => P({ due: D("2027-02-10") })), [], [7, 1], now).length, 60);
});
test("PDF opens, and calendar and CSV are well formed", () => {
  writeFileSync("/tmp/l.pdf", C.pdf(dr, list.concat(Array.from({ length: 25 }, (_, i) => P({ id: "z" + i, name: "Program number " + i, due: D("2027-02-1" + i % 9), letters: [{ who: "a", state: 1 }] }))), "Sam", now), "latin1");
  let t = null; try { t = execFileSync("pdftotext", ["-layout", "/tmp/l.pdf", "-"]).toString(); } catch (e) { if (e.code !== "ENOENT") throw e; } // the build Mac doesn't have pdftotext
  if (t) { assert.match(t, /Núñez/); assert.match(t, /Soon one \(NSF\)/); assert.doesNotMatch(t, /Got it/); assert.match(t, /Program number 24/); }
  assert.equal((C.ics(list, now).match(/BEGIN:VEVENT/g) || []).length, 4); assert.match(C.ics(list, now), /DTEND:20261230T220000Z/);
  assert.equal(C.csv([P({ name: 'A, "b"' })], []).split("\r\n")[1].startsWith('"A, ""b"""'), true); assert.match(C.csv([P({ name: "=1+1" })], []), /'=1\+1/);
});
test("calendar puts each deadline on the right day for the reader", () => {
  const e = C.events([P({ due: D("2027-01-11", "00:30", "America/New_York"), letterDue: D("2027-01-14") }), P({ due: D("2027-01-05"), sent: true, letters: [{ who: "a", state: 1 }] }), P({ due: D("2027-01-05"), result: "Accepted" }), P({})]);
  assert.deepEqual(Object.fromEntries(Object.entries(e).map(([k, v]) => [k, v.map(x => x.kind)])), { "2027-01-10": ["app"], "2027-01-14": ["letter"], "2027-01-05": ["letter"] });
});
test("search ignores accents and finds letter writers", () => {
  const l = list.concat(P({ id: "9", name: "Other", need: 0, sent: true }));
  assert.equal(C.search(l, [dr], "nunez soon", "").length, 1); assert.equal(C.search(l, [dr], "", "").length, 5); assert.equal(C.search(l, [dr], "", "letters").length, 4); assert.equal(C.search(l, [dr], "", "unsent").length, 4);
});
test("copy for next year starts clean and leaves the old one alone", () => {
  const p = P({ due: D("2028-02-29"), sent: true, result: "Not this time", tasks: [{ t: "CV", ok: true }], letters: [{ who: "a", state: 3, nudged: 5 }] }), c = C.nextYear(p, "new");
  assert.deepEqual([c.id, c.due.date, c.sent, c.result, c.tasks[0].ok, c.letters[0]], ["new", "2029-02-28", false, "", false, { who: "a", state: 0 }]); assert.equal(p.letters[0].state, 3); assert.equal(p.tasks[0].ok, true);
});
test("thank-you email reports results; reminder history only counts open letters", () => {
  const l = [P({ name: "A", result: "Accepted", letters: [{ who: "a", state: 3 }] }), P({ name: "B", letters: [{ who: "a", state: 3, nudged: 99 }] }), P({ name: "C", letters: [{ who: "a", state: 1, nudged: 7 }] })];
  const m = C.email("thanks", dr, l, "Sam", now); assert.match(m.body, /A: I got in\n- B: still waiting to hear/); assert.doesNotMatch(m.body, /- C/); assert.equal(C.lastNudge(dr, l), 7);
});
