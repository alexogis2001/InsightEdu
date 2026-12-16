/* Hoja Metas (port del dashboard diplomados_metas, sin cambios de lógica) */
window.Metas = (() => {
  const { E, css, sum, avg, f, chart } = UI;
  const g = id => document.getElementById('me-' + id);
  const D = window.DATA_METAS;
  /* Convención de datos: cada agente tiene v[] = cierres de meses anteriores y "nov" = acumulado del MES EN CURSO
     (el nombre "nov" es histórico; el mes real sale de D.actual). */
  const NM = D.months.length, LB = D.months.concat([D.actual]), SH = LB.map(m => m.slice(0, 3) + ' ' + m.slice(-2));
  const DM = D.dias_mes, cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const MA = cap(D.actual.split(' ')[0]), MP = cap(D.months[NM - 1].split(' ')[0]);   // mes en curso / mes anterior
  const MNOMS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const OFF = MNOMS.indexOf(D.months[0].split(' ')[0]), Y0 = +D.months[0].split(' ')[1];
  const NY = Math.ceil((OFF + LB.length) / 12);
  const S = { m: 0, q: '', sup: '', lap: '', st: '', yr: '', base: 'bono', adj: 0, day: D.dia, sort: 'pct', dir: -1, view: 'res' };
  const pc = v => Math.round(v * 100) + ' %', cur = () => D.metrics[S.m];
  const SC = { ok: '--ok', r: '--wr', b: '--bd', n: '--mut' }, SL = { ok: 'En ritmo', r: 'En riesgo', b: 'Bajo ritmo', n: 'Sin meta' };
  const BL = { bono: 'la META BONO del archivo', q: 'la Métrica Q del archivo (promedio histórico +10 %)', p3: 'el promedio de los últimos 3 cierres', p6: 'el promedio de los últimos 6 cierres', p12: 'el promedio de los últimos 12 cierres' };

  function enrich(a, bs = S.base, aj = S.adj) {
    const act = a.v.filter(x => x != null);
    const base = { bono: a.bono ?? 0, q: a.q, p3: avg(act.slice(-3)), p6: avg(act.slice(-6)), p12: avg(act.slice(-12)) }[bs];
    const meta = base * (1 + aj / 100), proj = a.nov * DM / S.day, pct = meta > 0 ? a.nov / meta : null, pp = meta > 0 ? proj / meta : null;
    let bi = -1, bv = -1; a.v.forEach((x, i) => { if (x != null && x > bv) { bv = x; bi = i; } });
    return { ...a, act, meta, proj, pct, pp, st: pp == null ? 'n' : pp >= 1 ? 'ok' : pp >= .8 ? 'r' : 'b', best: bv, bi, last: a.v[NM - 1], fv: a.v.concat(a.nov), bases: { p3: avg(act.slice(-3)), p6: avg(act.slice(-6)), p12: avg(act.slice(-12)) } };
  }
  function rows() {
    const q = S.q.toLowerCase();
    return cur().agents.map(a => enrich(a)).filter(a => (!q || (a.name + ' ' + a.id).toLowerCase().includes(q)) && (!S.sup || a.sup === S.sup) && (!S.lap || a.lap === S.lap) && (!S.st || a.st === S.st));
  }
  const cls = (v, m, p) => m > 0 && v != null ? ((p ? v * DM / S.day : v) >= m ? 'h3' : (p ? v * DM / S.day : v) >= .8 * m ? 'h2' : 'h1') : '';
  const paceP = { id: 'pace', afterDatasetsDraw(c, _, o) { const x = c.scales.x.getPixelForValue(o.v), { top: t, bottom: b } = c.chartArea, ctx = c.ctx; ctx.save(); ctx.strokeStyle = css('--ink'); ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(x, t); ctx.lineTo(x, b); ctx.stroke(); ctx.restore(); } };
  const spark = a => { const v = a.v.slice(-12).map(x => x || 0), m = Math.max(...v, 1); return `<svg class="sp" viewBox="0 0 72 22"><polyline fill="none" stroke="currentColor" stroke-width="1.6" points="${v.map((x, i) => (i * 72 / 11).toFixed(1) + ',' + (20 - x / m * 18).toFixed(1)).join(' ')}"/></svg>`; };

  function render() {
    const R = rows(), M = cur(), pri = css('--pri'), acc = css('--amb'), pace = S.day / DM;
    const nov = sum(R.map(a => a.nov)), mt = sum(R.map(a => a.meta)), proj = nov * DM / S.day, wm = R.filter(a => a.st !== 'n'), okn = R.filter(a => a.st === 'ok').length, oct = sum(R.map(a => a.last));
    g('sub').textContent = `Diplomados · ${MA} ${D.actual.split(' ')[1]} · corte al día ${S.day} de ${DM} · ${R.length} de ${M.agents.length} agentes`;
    g('note').textContent = `La meta de cada agente es ${BL[S.base]}${S.adj ? ` ${S.adj > 0 ? '+' : ''}${S.adj} %` : ''}. Puedes cambiar la base con los controles de arriba.`;
    g('kp').innerHTML = [[`Acumulado de ${MA.toLowerCase()}`, f(nov), `${MP} cerró en ${f(oct)}`], ['Meta del mes', f(mt), `${wm.length} de ${R.length} agentes con meta`], ['Avance', mt ? pc(nov / mt) : '–', `Esperado al día ${S.day}: ${pc(pace)}`], ['Proyección al cierre', f(proj), mt ? pc(proj / mt) + ' de la meta' : 'Sin meta'], ['Agentes en ritmo', `${okn} de ${wm.length}`, wm.length ? pc(okn / wm.length) + ' de los que tienen meta' : '–']]
      .map(([a, b, c]) => `<div><span>${a}</span><b>${b}</b><small>${c}</small></div>`).join('');
    const lo = S.yr ? Math.max(0, (S.yr - Y0) * 12 - OFF) : 0, hi = S.yr ? Math.min(NM + 1, (S.yr - Y0 + 1) * 12 - OFF) : NM + 1, ix = [...Array(hi - lo)].map((_, i) => lo + i);
    if (S.view === 'mx') {
      g('mt').innerHTML = `<thead><tr><th>Agente</th>${ix.map(i => `<th>${SH[i]}</th>`).join('')}<th>Total</th></tr></thead><tbody>${R.map(a => `<tr data-id="${a.id}" tabindex="0"><td>${E(a.name)}</td>${ix.map(i => `<td class="${cls(a.fv[i], a.meta, i === NM)}">${a.fv[i] == null ? '' : f(a.fv[i])}</td>`).join('')}<td><b>${f(sum(ix.map(i => a.fv[i])))}</b></td></tr>`).join('') || '<tr><td class="emp">Ningún agente coincide con los filtros.</td></tr>'}</tbody>`;
      return;
    }
    chart('me-c1', { data: { labels: ix.map(i => SH[i]), datasets: [{ type: 'bar', label: 'Cierre del mes', data: ix.map(i => sum(R.map(a => a.fv[i]))), backgroundColor: ix.map(i => i === NM ? acc : pri), order: 1, grouped: false }, { type: 'bar', label: 'Proyección de ' + MA.toLowerCase(), data: ix.map(i => i === NM ? proj : null), backgroundColor: acc + '44', order: 2, grouped: false }] }, options: { interaction: { mode: 'index', intersect: false }, scales: { y: { ticks: { callback: v => f(v) } } }, plugins: { tooltip: { callbacks: { label: c => c.dataset.label + ': ' + f(c.parsed.y) } } } } });
    const rk = R.filter(a => a.pct != null).sort((a, b) => b.pct - a.pct); g('c2w').style.height = Math.max(220, rk.length * 24 + 50) + 'px';
    chart('me-c2', { type: 'bar', plugins: [paceP], data: { labels: rk.map(a => a.name), datasets: [{ data: rk.map(a => a.pct * 100), backgroundColor: rk.map(a => css(SC[a.st])) }] }, options: { indexAxis: 'y', onClick: (e, el) => el.length && openAgent(rk[el[0].index]), scales: { x: { max: 200, ticks: { callback: v => v + ' %' } }, y: { ticks: { autoSkip: false, font: { size: 11 }, callback(v) { const s = this.getLabelForValue(v); return s.length > 26 ? s.slice(0, 25) + '…' : s; } } } }, plugins: { pace: { v: pace * 100 }, legend: { display: false }, tooltip: { callbacks: { label: c => { const a = rk[c.dataIndex]; return `${Math.round(a.pct * 100)} % · ${f(a.nov)} de ${f(a.meta)}`; } } } } } });
    const gs = {}; R.forEach(a => { const o = gs[a.sup] ??= { n: 0, p: 0, m: 0 }; o.n += a.nov; o.p += a.proj; o.m += a.meta; }); const sk = Object.keys(gs);
    chart('me-c3', { type: 'bar', data: { labels: sk.map(s => s.split(' ').slice(0, 2).join(' ')), datasets: [{ label: 'Acumulado', data: sk.map(k => gs[k].n), backgroundColor: pri }, { label: 'Proyección', data: sk.map(k => gs[k].p), backgroundColor: acc }, { label: 'Meta', data: sk.map(k => gs[k].m), backgroundColor: css('--mut') }] }, options: { scales: { y: { ticks: { callback: v => f(v) } } }, plugins: { tooltip: { callbacks: { label: c => c.dataset.label + ': ' + f(c.parsed.y) } } } } });
    const ks = ['ok', 'r', 'b', 'n']; chart('me-c4', { type: 'doughnut', data: { labels: ks.map(k => SL[k]), datasets: [{ data: ks.map(k => R.filter(a => a.st === k).length), backgroundColor: ks.map(k => css(SC[k])), borderColor: css('--pn') }] }, options: { cutout: '62%', plugins: { legend: { position: 'right' } } } });
    const K = { name: a => a.name, sup: a => a.sup, lap: a => a.lap, nov: a => a.nov, meta: a => a.meta, pct: a => a.pct ?? -1, st: a => a.pp ?? -1, last: a => a.last ?? -1 };
    R.sort((a, b) => { const x = K[S.sort](a), y = K[S.sort](b); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * S.dir; });
    const cols = [['name', 'Agente'], ['sup', 'Supervisor'], ['lap', 'LAP'], ['nov', MA, 'n'], ['meta', S.base === 'bono' ? 'Meta bono' : 'Meta', 'n'], ['pct', 'Avance', 'n'], ['st', 'Estado'], ['last', MP, 'n'], ['', 'Últimos 12 meses']];
    g('tb').innerHTML = `<thead><tr>${cols.map(([k, t, c]) => `<th class="${c || ''}" data-k="${k}" ${k ? 'tabindex="0"' : ''}>${t}${S.sort === k ? (S.dir > 0 ? ' ↑' : ' ↓') : ''}</th>`).join('')}</tr></thead><tbody>${R.map(a => `<tr data-id="${a.id}" tabindex="0"><td>${E(a.name)}<small>${a.id}</small></td><td>${E(a.sup)}</td><td>${a.lap}</td><td class="n">${f(a.nov)}</td><td class="n">${a.meta > 0 ? f(a.meta) : '–'}</td><td class="n">${a.pct == null ? '–' : `<span class="pb"><i style="width:${Math.min(a.pct * 100, 100)}%;background:${css(SC[a.st])}"></i></span><b>${pc(a.pct)}</b><small>Lleva ${f(a.nov)} de ${f(a.meta)}</small>`}</td><td><span class="pl ${a.st}">${SL[a.st]}</span>${a.pp == null ? '' : `<small>Proy. ${f(a.proj)} (${pc(a.pp)})</small>`}</td><td class="n">${f(a.last)}</td><td>${spark(a)}</td></tr>`).join('') || '<tr><td class="emp" colspan="9">Ningún agente coincide con los filtros. Usa “Limpiar filtros” para ver a todo el equipo.</td></tr>'}</tbody>`;
  }
  function chips(a) {
    return [[MA + ' (parcial)', f(a.nov)], ['Meta', a.meta > 0 ? f(a.meta) : '–'], ['Proyección', f(a.proj) + (a.pp == null ? '' : ' · ' + pc(a.pp))], ['Último cierre', f(a.last)], ['Promedio activo', f(avg(a.act))], ['Mejor mes', a.bi < 0 ? '–' : f(a.best) + ' · ' + SH[a.bi]]].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
  }
  function yearTable(a) {
    const fv = a.fv, ys = [...Array(NY)].map((_, y) => y);
    const at = (y, m) => { const i = y * 12 + m - OFF; return i >= 0 && i < fv.length ? [i, fv[i]] : [-1, null]; };
    return `<div class="tw" style="margin-top:12px"><table class="mt"><thead><tr><th>Año</th>${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'].map(m => `<th>${m}</th>`).join('')}<th>Total</th></tr></thead><tbody>${ys.map(y => `<tr><td>${Y0 + y}</td>${[...Array(12)].map((_, m) => { const [i, v] = at(y, m); return `<td class="${i < 0 ? '' : cls(v, a.meta, i === NM)}">${v == null ? '' : f(v)}</td>`; }).join('')}<td><b>${f(sum([...Array(12)].map((_, m) => at(y, m)[1])))}</b></td></tr>`).join('')}</tbody></table></div>`;
  }
  function histChart(id, a) {
    chart(id, { type: 'line', data: { labels: SH, datasets: [{ label: 'Cierre', data: a.fv, borderColor: css('--pri'), backgroundColor: css('--pri'), pointRadius: 3, tension: .25, spanGaps: false }, { label: 'Meta', data: SH.map(() => a.meta || null), borderColor: css('--amb'), borderDash: [6, 4], pointRadius: 0 }] }, options: { scales: { y: { ticks: { callback: v => f(v) } } }, plugins: { tooltip: { callbacks: { title: c => LB[c[0].dataIndex], label: c => c.dataset.label + ': ' + f(c.parsed.y) } } } } });
  }
  function openAgent(a) {
    g('dgc').innerHTML = `<form method="dialog" class="dh"><div><h2 style="font-size:22px;margin:0">${E(a.name)}</h2><p>Nómina ${a.id} · ${E(a.sup)} · ${a.lap}</p></div><button class="rs">Cerrar</button></form>
<div class="chips">${chips(a)}</div><div class="cv" style="height:240px"><canvas id="me-c5"></canvas></div>${yearTable(a)}`;
    g('dg').showModal(); histChart('me-c5', a);
  }
  function fill() {
    const A = cur().agents, u = k => [...new Set(A.map(a => a[k]))].sort();
    g('sup').innerHTML = '<option value="">Todos los supervisores</option>' + u('sup').map(s => `<option>${E(s)}</option>`).join('');
    g('lap').innerHTML = '<option value="">Todos los LAP</option>' + u('lap').map(s => `<option>${s}</option>`).join('');
  }
  function setup() {
    g('views').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.view = b.dataset.v;[...g('views').children].forEach(x => x.setAttribute('aria-pressed', x === b)); g('res').hidden = S.view !== 'res'; g('mx').hidden = S.view !== 'mx'; render(); };
    [['q', 'q'], ['sup', 'sup'], ['lap', 'lap'], ['st', 'st'], ['yr', 'yr'], ['base', 'base']].forEach(([i, k]) => g(i).addEventListener('input', e => { S[k] = e.target.value; render(); }));
    g('adj').oninput = e => { S.adj = +e.target.value || 0; render(); };
    g('day').oninput = e => { S.day = Math.min(DM, Math.max(1, +e.target.value || D.dia)); render(); };
    g('rst').onclick = () => { Object.assign(S, { q: '', sup: '', lap: '', st: '', yr: '' });['q', 'sup', 'lap', 'st', 'yr'].forEach(i => g(i).value = ''); render(); };
    const pick = e => { const r = e.target.closest('tbody tr[data-id]'); if (r) openAgent(enrich(cur().agents.find(a => a.id === r.dataset.id))); };
    ['tb', 'mt'].forEach(id => g(id).addEventListener('click', pick));
    g('mx').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('tr[data-id]')) pick(e); });
    g('tb').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('tr[data-id]')) pick(e); if (e.key === 'Enter' && e.target.matches('th[data-k]')) e.target.click(); });
    g('tb').addEventListener('click', e => { const h = e.target.closest('th[data-k]'); if (!h || !h.dataset.k) return; S.dir = S.sort === h.dataset.k ? -S.dir : (['name', 'sup', 'lap'].includes(h.dataset.k) ? 1 : -1); S.sort = h.dataset.k; render(); });
  }
  function fillDyn() {
    g('yr').innerHTML = '<option value="">Todo el histórico</option>' + [...Array(NY)].map((_, y) => `<option>${Y0 + y}</option>`).join('');
    g('day').max = DM; g('day').value = S.day;
    g('t2').textContent = `Avance de cada agente en ${MA.toLowerCase()}`;
    g('hint1').textContent = `Suma de los agentes filtrados. ${MA} es parcial: la barra clara es la proyección al cierre.`;
    g('hint2').textContent = `Color según la meta actual de cada agente: verde la alcanzó, ámbar llegó al 80 %, rojo por debajo. ${MA} se colorea con su proyección.`;
  }
  fill(); fillDyn(); setup();
  return { render, api: { S, D, NM, SH, LB, MA, MP, enrich, cls, spark, SC, SL, BL, pc, chips, yearTable, histChart, agents: () => cur().agents } };
})();
