/* Routes, language and theme switches, keyboard shortcuts. */
{
  const view = $('#view');
  const go = () => {
    const [, where = 'learn', a, b] = location.hash.split('/');
    $$('[data-nav]').forEach(n => n.toggleAttribute('aria-current', n.dataset.nav === where));
    view.onclick = view.onchange = null;
    if (where === 'sandbox') sandboxView(view); else if (where === 'phrasebook') phrasebookView(view); else learnView(view, a, b);
    if (where !== 'learn') scrollTo(0, 0);
  };
  const paint = () => $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang()));
  $$('[data-lang]').forEach(b => b.onclick = () => { store.set('lang', b.dataset.lang); paint(); learnView.relang?.(); });
  $('#theme').onclick = () => { const r = document.documentElement, dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches, t = dark ? 'light' : 'dark'; r.dataset.theme = t; try { localStorage.setItem('simbench.theme', t); } catch { } };
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && stage?.escape) { stage.escape(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,select,textarea,pre,[role=slider]') || !stage) return;
    const on = e.target.closest('button,a,summary');
    if (page !== 'sandbox' && e.key === 'ArrowRight') $('#next')?.click();
    else if (page !== 'sandbox' && e.key === 'ArrowLeft') $('#back')?.click();
    else if (e.key === ' ' && !on) { e.preventDefault(); stage.toggle(); }
    else if (e.key === 'r' || e.key === 'R') stage.replay();
    else if (e.key === 'Escape') stage.inspect(null);
  });
  addEventListener('hashchange', go); paint(); go();
}
