// Clips: play only while on screen, with a pause button. Reduced motion starts paused.
const ICON = { play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>', pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>' };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const seen = new IntersectionObserver(list => list.forEach(({ target: v, isIntersecting }) => {
  if (isIntersecting && !v.dataset.off) v.play().catch(() => {}); else v.pause();
}), { threshold: .25 });
document.querySelectorAll('video').forEach(v => {
  const b = document.createElement('button'); b.type = 'button';
  const draw = () => { b.innerHTML = v.paused ? ICON.play : ICON.pause; b.setAttribute('aria-label', v.paused ? 'شغّل المقطع' : 'وقّف المقطع'); };
  b.onclick = () => { if (v.paused) { delete v.dataset.off; v.play().catch(() => {}); } else { v.dataset.off = 1; v.pause(); } };
  v.onplay = v.onpause = draw; if (still) v.dataset.off = 1;
  draw(); v.after(b); seen.observe(v);
});

// Lists any other public repo that has a live GitHub Pages site.
(async () => {
  const user = 'vocuslocus', own = user + '.github.io';
  const have = new Set([own, 'velnova-privacy', 'qanadeel-privacy', ...[...document.querySelectorAll('[data-r]')].map(e => e.dataset.r)]);
  const res = await fetch(`https://api.github.com/users/${user}/repos?per_page=100&sort=created`);
  if (!res.ok) return;
  const repos = (await res.json()).filter(r => r.has_pages && !r.fork && !r.archived && !have.has(r.name));
  const el = (t, x) => { const e = document.createElement(t); e.textContent = x; return e; };
  const rows = (await Promise.all(repos.map(async r => {
    try {
      const href = `/${encodeURIComponent(r.name)}/`, page = await fetch(href);
      if (!page.ok) return; // not live, so not listed
      const d = new DOMParser().parseFromString(await page.text(), 'text/html');
      const a = document.createElement('a'), li = document.createElement('li'); a.href = href;
      a.append(el('strong', d.title.trim() || r.name), el('p', d.querySelector('meta[name=description]')?.content || r.description || ''), el('span', 'افتح الموقع'));
      li.append(a); return li;
    } catch { }
  }))).filter(Boolean);
  if (!rows.length) return;
  document.querySelector('#more ul').append(...rows); document.getElementById('more').hidden = false;
})().catch(() => { });
