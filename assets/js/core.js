/* Utilidades compartidas por las tres hojas */
window.UI = (() => {
  const E = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const sum = (a, f = x => x) => a.reduce((t, x) => t + (f(x) || 0), 0);
  const avg = a => a.length ? sum(a) / a.length : 0;
  const nm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const f = v => (v == null || isNaN(v)) ? '–' : (Math.round(v * 10) / 10).toLocaleString('es-MX');
  const charts = {};
  function chart(id, cfg) {
    if (charts[id]) { charts[id].destroy(); delete charts[id]; }
    const c = document.getElementById(id);
    if (!c || typeof Chart === 'undefined') return null;
    Chart.defaults.color = css('--mut');
    Chart.defaults.borderColor = css('--ln');
    Chart.defaults.font.family = '"Hanken Grotesk",system-ui,sans-serif';
    cfg.options = Object.assign({ animation: false, maintainAspectRatio: false, responsive: true }, cfg.options || {});
    return (charts[id] = new Chart(c, cfg));
  }
  const theme = {
    get() { try { return localStorage.getItem('dip-theme') || 'auto'; } catch (e) { return 'auto'; } },
    apply(t) {
      const r = document.documentElement;
      t === 'auto' ? r.removeAttribute('data-theme') : r.setAttribute('data-theme', t);
      try { localStorage.setItem('dip-theme', t); } catch (e) { /* sin almacenamiento */ }
    }
  };
  return { E, css, sum, avg, nm, f, chart, theme, charts };
})();
