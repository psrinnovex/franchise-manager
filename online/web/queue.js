// What was done with no internet: kept on the phone, in order, and sent the moment the internet is back.
// The two kinds of work the staff app does: a call to the join service (a report, a check, a roster) and a message it adds to its
// own record (a leave request, a reply). A call is sent again as it was — the service sets a value, so sending it twice is the same
// as once. A message keeps the id it was given, so a second try cannot make two of it (the database refuses the duplicate id).
export function makeQueue({ key = 'fm-queue', storage = globalThis.localStorage, post, add, onCount = () => {} }) {
  const get = () => { try { const L = JSON.parse(storage.getItem(key) || '[]'); return Array.isArray(L) ? L : []; } catch { return []; } };
  const put = L => { try { L.length ? storage.setItem(key, JSON.stringify(L)) : storage.removeItem(key); } catch {} onCount(L.length); };
  let busy = false;
  const push = it => { const L = get(); L.push(it); put(L); };
  // Sends what waits, oldest first, and stops at the first one that cannot go yet. Returns how many went and how many are left.
  async function flush() {
    if (busy) return { sent: 0, left: get().length }; busy = true; let sent = 0;
    try {
      while (get().length) {
        const it = get()[0]; let ok = false, drop = false;
        if (it.k === 'call') { const r = await post(it.b, it.s); if (r === null) break; ok = true; }
        else {
          try { await add(it.id, it.d); ok = true; }
          catch (e) {
            const c = e && e.cause && e.cause.code;
            if (c === '23505') ok = true;                       // it was already sent: the same id is there
            else if (e && e.code === 'permission_denied') drop = true;   // it will never be allowed: do not keep trying
            else { const L = get(); L[0].n = (it.n || 0) + 1; if (L[0].n > 10) drop = true; else { put(L); break; } }
          }
        }
        if (!ok && !drop) break;
        const L = get(); L.shift(); put(L); sent++;
      }
    } finally { busy = false; }
    return { sent, left: get().length };
  }
  return { get, push, flush, count: () => get().length };
}
