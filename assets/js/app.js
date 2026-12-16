/* Pestañas (hojas) + tema. Cada hoja se dibuja al mostrarse para que Chart.js mida bien. */
(() => {
  const views = { perfil: Perfil, cuartiles: Cuartiles, metas: Metas, agentes: Agentes, usuarios: window.Usuarios };
  const tabs = [...document.querySelectorAll('.tabs button')];
  Object.keys(views).forEach(k => { if (window.AUTH && !AUTH.can(k)) delete views[k]; });
  let active = null;
  function show(name, push = true) {
    if (!views[name] || (window.AUTH && !AUTH.can(name))) name = 'perfil';
    active = name;
    tabs.forEach(b => b.setAttribute('aria-selected', b.dataset.view === name));
    Object.keys(views).forEach(k => { document.getElementById('v-' + k).hidden = k !== name; });
    if (push) { try { history.replaceState(null, '', '#' + name); } catch (e) { /* file:// */ } }
    views[name].render();
  }
  tabs.forEach(b => b.addEventListener('click', () => show(b.dataset.view)));
  window.addEventListener('hashchange', () => show(location.hash.slice(1), false));
  /* tema: auto → claro → oscuro */
  const tb = document.getElementById('theme'), nxt = { auto: 'light', light: 'dark', dark: 'auto' }, lab = { auto: 'Tema: auto', light: 'Tema: claro', dark: 'Tema: oscuro' };
  let t = UI.theme.get(); UI.theme.apply(t); tb.textContent = lab[t];
  tb.addEventListener('click', () => { t = nxt[t]; UI.theme.apply(t); tb.textContent = lab[t]; views[active].render(); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => views[active] && views[active].render());
  /* año y pie con la información de la última actualización */
  const anio = (window.DATA_VACACIONES && DATA_VACACIONES.anio) || '';
  document.querySelectorAll('[data-anio]').forEach(e => { e.textContent = anio; });
  document.title += anio ? ' · ' + anio : '';
  const pie = document.getElementById('pie'), I = window.DATA_INFO;
  if (pie && I) {
    const av = (I.avisos || []).map(a => `<li>${UI.E(a)}</li>`).join('');
    pie.innerHTML = `Datos generados el ${UI.E(I.generado)} · fecha de corte ${UI.E(I.corte)}.${av ? ` <details><summary>${I.avisos.length} aviso(s) de la última actualización</summary><ul>${av}</ul></details>` : ' Sin avisos.'}`;
  }
  show(location.hash.slice(1) || 'perfil', false);
})();
