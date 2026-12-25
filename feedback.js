{
  const f = document.getElementById('fb'), box = f.robot, send = f.querySelector('.btn'), state = document.getElementById('fb-robot-s'), msg = document.getElementById('fb-msg');
  let pass = null, busy = false;
  const text = 'أنا مو روبوت';
  const reset = (s = text) => { pass = null; box.checked = false; box.disabled = false; state.textContent = s; send.disabled = true; f.classList.remove('ok', 'wait'); };
  const say = (s, bad) => { msg.textContent = s; msg.className = bad ? 'bad' : ''; };

  // Finds the number whose hash the server sent. Takes a second or two; the server checks it again.
  const solve = async ({ id, max, hash }) => {
    const enc = new TextEncoder(), want = hash.match(/../g).map(h => parseInt(h, 16));
    for (let n = 0; n < max; n += 400) {
      const all = await Promise.all(Array.from({ length: Math.min(400, max - n) }, (_, i) => crypto.subtle.digest('SHA-256', enc.encode(id + ':' + (n + i)))));
      const i = all.findIndex(b => { const u = new Uint8Array(b); return want.every((x, k) => x === u[k]); });
      if (i >= 0) return n + i;
    }
    throw new Error('unsolved');
  };
  box.onchange = async () => {
    if (!box.checked) return reset();
    box.checked = false; box.disabled = true; f.classList.add('wait'); state.textContent = 'عم نتأكد…'; say('');
    try {
      const c = await api('feedback_challenge');
      if (c.error) throw new Error(c.error);
      pass = { id: c.id, answer: await solve(c) };
      f.classList.remove('wait'); f.classList.add('ok'); box.checked = true; state.textContent = 'تمام، إنت مو روبوت'; send.disabled = false;
    } catch (e) { reset(); say(e.message === 'slow_down' ? 'محاولات كتيرة. جرّب بعد نص ساعة.' : 'ما زبط الاختبار. تأكد من النت وجرّب مرة تانية.', 1); }
  };
  f.onsubmit = async e => {
    e.preventDefault();
    if (!pass || busy) return;
    if (f.body.value.trim().length < 3) { say('اكتب ملاحظتك أول.', 1); f.body.focus(); return; }
    busy = true; send.disabled = true; send.textContent = 'عم تنبعت…'; say('');
    try {
      const r = await api('feedback_send', { p_id: pass.id, p_answer: pass.answer, p_about: f.about.value, p_body: f.body.value, p_name: f.who.value, p_contact: f.contact.value });
      if (r.ok) { f.reset(); reset(); say('وصلت ملاحظتك، شكراً إلك.'); }
      else { reset(); say({ robot: 'خلصت مدة الاختبار. علّم المربّع مرة تانية وابعت.', slow_down: 'وصلنا منك كذا ملاحظة. جرّب بعد ساعة.' }[r.error] || 'في شي ناقص بالملاحظة. راجعها وجرّب.', 1); }
    } catch { reset(); say('ما انبعتت. نصّك لسا موجود، علّم المربّع وجرّب مرة تانية.', 1); }
    busy = false; send.textContent = 'ابعت الملاحظة';
  };
  reset();
}
