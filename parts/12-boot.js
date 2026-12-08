
/* ================= boot ================= */
(async function boot() {
  applyStyle(S.style);
  const bar = $('#loadBar'), msg = $('#loadMsg');
  let a = 0, b = 0; const upd = () => { bar.style.width = Math.min(100, 5 + 95 * (a + b) / 390000) + '%'; msg.textContent = `Loading map and countries · ${Math.round((a + b) / 1024)} KB`; };
  try {
    const [cs, mp] = await Promise.all([getJSON('countries.json', n => { a = n; upd(); }), getJSON('map.json', n => { b = n; upd(); })]);
    D.list = cs;
    const [head, ...recs] = mp;
    D.M = { W: head.W, H: head.H, pj: head.pj, other: head.other, recs, by: Object.fromEntries(recs.map(r => [r.c, r])) };
    buildIndex();
    const go = snap => {
      if (snap && Array.isArray(snap.sel)) Object.assign(S, snap);
      initSetup();
      setTimeout(() => { loadRegions(); loadBorders(); }, 400);
      const jc = new URLSearchParams(location.search).get('join');
      if (jc && /^[A-Za-z0-9]{5}$/.test(jc)) setTimeout(() => openJoin(jc.toUpperCase()), 50);
      window.claude?.hot?.snapshot?.(() => ({ sel: [...SEL], cats: S.cats, mode: S.mode, opts: S.opts, name: S.name, color: S.color }));
      $('#loading').remove();
    };
    window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data ?? {});
  } catch (err) {
    msg.textContent = 'Could not load the atlas data (' + err.message + '). Try reloading the page.';
  }
})();
}
</script>
</body>
</html>
