// Saving, sharing, email and reminders. Each has a plain-browser fallback.
(function () {
  const native = !!window.Capacitor?.isNativePlatform?.(), P = native ? window.Capacitor.Plugins : {}, KEY = "lettersin1";
  function save(s) { s = JSON.stringify(s); let ok = true; try { localStorage.setItem(KEY, s); } catch (e) { ok = false; } P.Preferences?.set({ key: KEY, value: s }).catch(() => { }); return ok || native; }
  async function load() { let s = null; if (P.Preferences) try { s = (await P.Preferences.get({ key: KEY })).value; } catch (e) { } if (!s) try { s = localStorage.getItem(KEY); } catch (e) { } try { return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  async function copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { const a = document.createElement("textarea"); a.value = t; document.body.append(a); a.select(); const ok = document.execCommand("copy"); a.remove(); return ok; } }
  async function file(name, data, type, binary) {
    const bytes = binary ? Uint8Array.from(data, c => c.charCodeAt(0)) : new TextEncoder().encode(data);
    if (P.Share) { let b = ""; for (const x of bytes) b += String.fromCharCode(x); try { const { uri } = await P.Filesystem.writeFile({ path: name, data: btoa(b), directory: "CACHE" }); await P.Share.share({ files: [uri] }); return "ok"; } catch (e) { return /cancel/i.test(e?.message || "") ? "ok" : "failed"; } }
    const f = new File([bytes], name, { type });
    if (navigator.canShare?.({ files: [f] }) && matchMedia("(pointer:coarse)").matches) try { await navigator.share({ files: [f] }); return "ok"; } catch (e) { if (e.name === "AbortError") return "ok"; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return "ok";
  }
  const mail = (to, m) => { location.href = `mailto:${encodeURIComponent(to || "").replace(/%40/g, "@")}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body.replace(/\n/g, "\r\n"))}`; };
  async function allowed(ask) { const L = P.LocalNotifications; if (!L) return false; try { let p = await L.checkPermissions(); if (ask && p.display !== "granted") p = await L.requestPermissions(); return p.display === "granted"; } catch (e) { return false; } }
  async function remind(list) {
    const L = P.LocalNotifications; if (!L) return;
    try { const old = await L.getPending(); if (old.notifications.length) await L.cancel({ notifications: old.notifications.map(n => ({ id: n.id })) }); if (list.length && await allowed()) await L.schedule({ notifications: list.map((r, i) => ({ id: 1000 + i, title: r.title, body: r.body, extra: { p: r.p }, schedule: { at: new Date(r.at) } })) }); } catch (e) { }
  }
  window.Phone = { native, save, load, copy, file, mail, allowed, remind, onTap: f => P.LocalNotifications?.addListener("localNotificationActionPerformed", e => f(e.notification?.extra?.p)), onResume: f => { document.addEventListener("visibilitychange", () => document.hidden || f()); } };
})();
