// The yellow bar at the top of the phone: what the app says about the internet.
// The staff app adds how many things wait to be sent (its queue, online/web/queue.js); the owner app only says that the
// numbers on the screen are the last saved ones. One place, so both apps use the same words and the same bar.
export function netBar(el, { owner = false, lang = 0, tr }) {
  let off = false, waiting = 0;
  const draw = () => {
    if (!el) return;
    if (waiting) { el.hidden = false; el.textContent = tr(lang, 'qwait', { n: waiting }); }
    else if (off) { el.hidden = false; el.textContent = owner ? 'No internet. You are looking at the last saved numbers.' : tr(lang, 'jnet'); }
    else el.hidden = true;
  };
  return { off: v => { off = !!v; draw(); }, waiting: n => { waiting = n | 0; draw(); }, draw };
}
