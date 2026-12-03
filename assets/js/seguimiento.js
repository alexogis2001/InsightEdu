/* Seguimiento: recomendaciones manuales de líderes + feedback del agente, con histórico.
   Se guarda en Google Sheets mediante Apps Script (ver load()/save()). */
window.Seg = (() => {
  const { E, css, chart } = UI, K = 'dip-seg', U = AUTH.user, LEAD = U.r !== 'a', MS = 'es-MX';
  const AP = ['Meta bono', 'Cuartil', 'Constancia', 'Planeación', 'Asistencia', 'General'];
  const RL = { a: 'Agente', s: 'Supervisor', c: 'Coordinador', g: 'Gerente', d: 'Director', x: 'Admin' };
  let mem = [];
  let apSel = AP[0];                       // apartado elegido en los botones
  const API = 'https://script.google.com/macros/s/AKfycbzmz9B1IvnpCQ1bmmWqCIiWfe_TIpVPbeYAdCI2eI0rNxSIyEwQZDHw-wg9k10Uv5m-Iw/exec';
  const TOKEN = 'admin943';
  let cargado = false;                     // solo se guarda si la carga inicial funcionó
  const ready = fetch(`${API}?k=${encodeURIComponent(K)}&t=${TOKEN}`)
    .then(r => r.json())
    .then(j => {
      if (j.error) throw new Error(j.error);
      if (j.v) mem = JSON.parse(j.v);
      cargado = true;
    })
    .catch(() => alert('No se pudieron cargar los comentarios. Revisa tu conexión o la clave.'));
  const load = () => mem;
  const save = l => {
    if (!cargado) return;                  // evita borrar datos del servidor si la carga falló
    mem = l;
    fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ t: TOKEN, k: K, v: JSON.stringify(l) }) })
      .catch(() => alert('No se pudo guardar el comentario. Revisa tu conexión.'));
  };
  const of = id => load().filter(r => r.ag === id).sort((a, b) => b.ts - a.ts);
  const unread = id => of(id).filter(r => r.de.u !== U.u && !(r.v || {})[U.u]).length;
  const fd = t => new Date(t).toLocaleDateString(MS, { day: 'numeric', month: 'short', year: 'numeric' });
  function render(box, a, snap) {
    const L = of(a.id), l = load();
    l.forEach(r => { if (r.ag === a.id) (r.v = r.v || {})[U.u] = 1; }); save(l);   // marcar como leído
    const item = r => `<div class="sg ${r.tipo}"><div><b>${E(r.de.n.split(' ').slice(0, 2).join(' '))}</b> · ${RL[r.de.r]} <span class="tag">${E(r.ap)}</span><small>${fd(r.ts)}</small></div><p>${E(r.txt)}</p>` +
      (r.tipo === 'reco' ? (r.ok ? `<em class="okk">✔ El agente la aceptó el ${fd(r.ok)}</em>` : LEAD ? '<em>⏳ Pendiente de que el agente la acepte</em>' : `<button class="rs" data-ok="${r.id}">Enterado y acepto</button>`) : '<em>💬 Comentario del agente</em>') + '</div>';
    box.innerHTML = `<div class="sg-f"><div class="sg-chips" role="group" aria-label="Apartado">${AP.map(x => `<button type="button" class="sg-chip${x === apSel ? ' on' : ''}" data-ap="${x}">${x}</button>`).join('')}</div>
<textarea id="sg-t" maxlength="500" placeholder="${LEAD ? 'Escribe una recomendación para ' + E(a.name.split(' ').pop()) + '…' : 'Cuéntale a tu supervisor qué opinas o qué necesitas…'}"></textarea>
<button class="rs" id="sg-go">${LEAD ? 'Guardar recomendación' : 'Enviar comentario'}</button></div>
<h3>Mi evolución</h3><p class="hint">Cada punto es el avance de meta bono el día que se escribió un mensaje.</p><div class="cv" style="height:190px"><canvas id="pf-c4"></canvas></div>
<h3>Historial (${L.length})</h3>${L.map(item).join('') || '<p class="hint">Aún no hay recomendaciones ni comentarios.</p>'}`;
    box.querySelectorAll('.sg-chip').forEach(b => b.onclick = () => { apSel = b.dataset.ap; box.querySelectorAll('.sg-chip').forEach(x => x.classList.toggle('on', x === b)); });
    box.querySelector('#sg-go').onclick = () => {
      const t = box.querySelector('#sg-t').value.trim(); if (!t) return;
      const x = load(); x.push({ id: Date.now().toString(36), ag: a.id, ap: apSel, tipo: LEAD ? 'reco' : 'fb', de: { u: U.u, n: U.n, r: U.r }, txt: t, ts: Date.now(), snap, v: { [U.u]: 1 } });
      save(x); render(box, a, snap);
    };
    box.querySelectorAll('[data-ok]').forEach(b => b.onclick = () => { const x = load(); x.find(r => r.id === b.dataset.ok).ok = Date.now(); save(x); render(box, a, snap); });
    const P = L.filter(r => r.snap && r.snap.p != null).reverse();
    chart('pf-c4', { type: 'line', data: { labels: P.map(r => fd(r.ts)), datasets: [{ label: 'Avance de meta bono (%)', data: P.map(r => Math.round(r.snap.p * 100)), borderColor: css('--pri'), backgroundColor: css('--pri') + '33', fill: true, tension: .3, pointRadius: 6, pointBackgroundColor: P.map(r => r.tipo === 'reco' ? css('--pri') : '#e8a33d') }] },
      options: { plugins: { legend: { display: false }, tooltip: { callbacks: { afterLabel: i => P[i.dataIndex].ap + ': ' + P[i.dataIndex].txt.slice(0, 60) } } }, scales: { y: { beginAtZero: true, ticks: { callback: v => v + '%' } } } } });
  }
  return { render, unread, ready };
})();