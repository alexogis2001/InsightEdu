/* Hoja Cuartiles (port del dashboard diplomados_cuartiles, sin cambios de lógica) */
window.Cuartiles = (() => {
  const { E, css, sum, nm, chart } = UI;
  const g = id => document.getElementById('cu-' + id);
  const D = window.DATA_CUARTILES;
  const P = D.p, CUR = D.cur, MO = D.mo;
  const MF = D.meses;                       // meses con datos, en orden (viene de data/cuartiles.js)
  const MS = MF.map(m => m.slice(0, 3));
  const MN = MF[CUR].toLowerCase();         // mes en curso, ej. "noviembre"
  /* Fecha de corte: la de hoy (se recalcula cada vez que se abre la página). Solo si config.json fija "corte" se usa esa fecha. */
  const hoy = new Date(), [CY, CM, CD] = D.fijo ? D.corte.split('-').map(Number) : [hoy.getFullYear(), hoy.getMonth() + 1, hoy.getDate()];
  const fechaCorte = `${CD} de ${new Date(CY, CM - 1, 1).toLocaleDateString('es-MX', { month: 'long' })}`;
  const nums = s => (String(s).match(/\d+/g) || []).map(Number);
  const NMES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'].indexOf(MN) + 1;
  /* Semana en curso = la última que ya empezó a la fecha de corte (mes posterior al de los datos → última semana; anterior → primera). */
  const iniSem0 = i => Math.min(...nums(MO[CUR].r[i]));
  const CW = D.fw != null ? D.fw : (CY * 12 + CM > D.anio * 12 + NMES ? MO[CUR].r.length - 1 : CY * 12 + CM < D.anio * 12 + NMES ? 0 : MO[CUR].r.reduce((c, _, i) => CD >= iniSem0(i) ? i : c, 0));
  const semCerrada = CM > NMES || (CM === NMES && CD >= Math.max(...nums(MO[CUR].r[CW])));
  const iniSem = i => Math.min(...nums(MO[CUR].r[i]));
  const iniciada = i => CM > NMES || (CM === NMES && CD >= iniSem(i));   // la semana i ya empezó a la fecha de corte
  const sigTxt = () => CW + 1 >= MO[CUR].r.length ? '' : iniciada(CW + 1) ? `; la semana ${CW + 2} (${MO[CUR].r[CW + 1]}) también ya inició` : `; la semana ${CW + 2} aún no inicia`;
  const subTxt = () => `Corte al ${fechaCorte} · semana ${CW + 1} de ${MN} (${MO[CUR].r[CW]}) ${semCerrada ? 'cerrada' : 'en curso, con las ventas acumuladas al día'}${sigTxt()}. Cada mes cierra con su última semana.`;
  P.forEach(p => p.k = nm(p.n + ' ' + p.e));
  const S = { q: '', mes: CUR, sup: '', lap: '', qs: new Set(), sort: 'a', dir: -1 };
  const pc = x => x == null ? '—' : Math.round(x) + '%';
  const qb = q => q ? `<span class="q q${q}">Q${q}</span>` : '<span class="q q0">—</span>';

  function st(p, mi) {
    const m = p.m[mi]; if (!m) return null;
    let i = mi === CUR ? CW : m.w.length - 1;
    while (i > 0 && !m.w[i][3]) i--;
    const x = m.w[i]; if (!x[3]) return null;
    return { i, meta: x[0], v: x[1], a: x[2], q: x[3], g: m.g };
  }
  function base() {
    return P.filter(p => (!S.q || p.k.includes(nm(S.q))) && (!S.sup || (S.sup === '_' ? !p.s : p.s === S.sup)) && (!S.lap || (S.lap === '_' ? !p.l : p.l === S.lap)));
  }
  function setup() {
    g('sub').textContent = subTxt();
    g('corte-nota').textContent = `${MF[CUR]} muestra el corte al ${fechaCorte} (semana ${CW + 1}${semCerrada ? ', cerrada' : ', en curso'}${sigTxt()}).`;
    g('mes').innerHTML = MF.map((m, i) => `<option value="${i}">${m}${i === CUR ? ' (en curso)' : ''}</option>`).join(''); g('mes').value = CUR;
    const sp = [...new Set(P.map(p => p.s).filter(Boolean))].sort(), lp = [...new Set(P.map(p => p.l).filter(Boolean))].sort();
    g('sup').innerHTML = '<option value="">Todos los supervisores</option>' + sp.map(s => `<option value="${E(s)}">${E(s)}</option>`).join('') + `<option value="_">Fuera de plantilla en ${MN}</option>`;
    g('lap').innerHTML = '<option value="">Todos los LAP</option>' + lp.map(s => `<option>${E(s)}</option>`).join('') + '<option value="_">Sin LAP</option>';
    g('th').innerHTML = [['n', 'Agente'], ['', 'Semanas'], ['v', 'Ventas'], ['meta', 'Meta'], ['a', 'Alcance'], ['q', 'Cuartil'], ['', 'Histórico ' + CY]]
      .map(([k, t]) => `<th data-k="${k}" class="${['v', 'meta'].includes(k) ? 'n' : ''}">${t}</th>`).join('');
    g('q').oninput = e => { S.q = e.target.value; render(); };
    g('mes').onchange = e => { S.mes = +e.target.value; render(); };
    g('sup').onchange = e => { S.sup = e.target.value; render(); };
    g('lap').onchange = e => { S.lap = e.target.value; render(); };
    g('rs').onclick = () => { S.q = ''; S.sup = S.lap = ''; S.qs.clear(); S.mes = CUR; g('q').value = ''; g('mes').value = CUR; g('sup').value = ''; g('lap').value = ''; render(); };
    g('th').onclick = e => { const k = e.target.dataset.k; if (!k) return; S.dir = S.sort === k ? -S.dir : (k === 'n' ? 1 : -1); S.sort = k; render(); };
    g('tb').onclick = e => { const r = e.target.closest('tr'); if (r && r.dataset.e) openP(r.dataset.e); };
    g('dlg').addEventListener('click', e => { if (e.target.id === 'cu-dlg') e.target.close(); });
  }
  function strip(p) {
    return `<span class="hm">${MS.map((m, i) => { const s = st(p, i); return s ? `<i class="q${s.q}${i === CUR ? ' pr' : ''}" title="${MF[i]}: ${pc(s.a)} · Q${s.q} · ${s.v}/${s.meta}${i === CUR ? ' (en curso)' : ''}"></i>` : `<i title="${MF[i]}: sin datos"></i>`; }).join('')}</span>`;
  }
  function wk(p, mi) {
    const m = p.m[mi]; if (!m) return '';
    return `<span class="wk">${m.w.map((x, i) => { const fut = mi === CUR && i > CW; return `<span class="q q${fut ? 0 : x[3] || 0}${mi === CUR && i === CW ? ' cur' : ''}${fut ? ' f' : ''}" title="Semana ${i + 1} (${MO[mi].r[i]}): ${fut ? (iniciada(i) ? 'en curso (se cuenta al cerrar)' : 'aún no inicia') : pc(x[2])}">${fut || !x[3] ? '·' : x[3]}</span>`; }).join('')}</span>`;
  }
  function render() {
    const B = base(), rows = B.map(p => ({ p, s: st(p, S.mes) })).filter(r => r.s);
    const cnt = [0, 0, 0, 0]; rows.forEach(r => cnt[r.s.q - 1]++);
    g('qc').innerHTML = [1, 2, 3, 4].map(i => `<button class="chip" data-q="${i}" aria-pressed="${S.qs.has(i)}" style="color:${css('--q' + i)}"><i></i><span style="color:var(--ink)">Q${i} · ${cnt[i - 1]}</span></button>`).join('');
    g('qc').onclick = e => { const b = e.target.closest('button'); if (!b) return; const q = +b.dataset.q; S.qs.has(q) ? S.qs.delete(q) : S.qs.add(q); render(); };
    const tr = rows.filter(r => !S.qs.size || S.qs.has(r.s.q));
    const key = { n: r => r.p.n, v: r => r.s.v, meta: r => r.s.meta, a: r => r.s.a ?? -1, q: r => r.s.q * 1000 + (r.s.a || 0) }[S.sort] || (r => r.s.a);
    tr.sort((x, y) => { const a = key(x), b = key(y); return (a < b ? -1 : a > b ? 1 : 0) * S.dir; });
    const tv = sum(tr, r => r.s.v), tm = sum(tr, r => r.s.meta), hi = tr.filter(r => r.s.q >= 3).length, top = [...tr].sort((a, b) => (b.s.a || 0) - (a.s.a || 0))[0];
    const k = (l, v, sm) => `<div><span>${l}</span><b${sm ? ' style="font-size:18px"' : ''}>${v}</b></div>`;
    g('kpis').innerHTML = k('Agentes con datos en ' + MF[S.mes].toLowerCase(), tr.length) + k('Ventas contra meta acumulada', tv + ' de ' + tm) + k('Alcance del grupo', tm ? pc(tv / tm * 100) : '—') +
      k('Agentes en Q3 o Q4', hi + (tr.length ? ' (' + Math.round(hi / tr.length * 100) + '%)' : '')) + k('Mayor alcance', top ? E(top.p.n.split(' ').slice(0, 2).join(' ')) + ' · ' + pc(top.s.a) : '—', true);
    g('tt').textContent = `Agentes en ${MF[S.mes].toLowerCase()}${S.mes === CUR ? ' (corte semana ' + (CW + 1) + ')' : ''} · ${tr.length}`;
    [...g('th').children].forEach(th => th.dataset.k === S.sort ? th.setAttribute('aria-sort', S.dir > 0 ? 'ascending' : 'descending') : th.removeAttribute('aria-sort'));
    g('tb').innerHTML = tr.length ? tr.map(({ p, s }) => `<tr data-e="${E(p.e)}"><td>${E(p.n)}<small>${p.s ? E(p.s) + ' · ' + E(p.l) : E(p.e)}</small></td><td>${wk(p, S.mes)}</td><td class="n">${s.v ?? '—'}</td><td class="n">${s.meta ?? '—'}</td><td><span class="bw"><i style="width:${Math.min(100, s.a || 0)}%"></i></span>${pc(s.a)}</td><td>${qb(s.q)}</td><td>${strip(p)}</td></tr>`).join('')
      : '<tr><td colspan="7" class="emp">Ningún agente coincide con los filtros. Limpia los filtros o cambia el mes.</td></tr>';
    area(); charts(B);
  }
  function ds(arr) { const QC = [1, 2, 3, 4].map(i => css('--q' + i)); return [0, 1, 2, 3].map(i => ({ label: 'Q' + (i + 1), data: arr.map(a => a[i]), backgroundColor: QC[i] })); }
  function charts(B) {
    const mc = MS.map((_, i) => { const c = [0, 0, 0, 0]; B.forEach(p => { const s = st(p, i); if (s) c[s.q - 1]++; }); return c; });
    chart('cu-c1', { type: 'bar', data: { labels: MS.map((m, i) => i === CUR ? m + '*' : m), datasets: ds(mc) }, options: { scales: { x: { stacked: true }, y: { stacked: true, title: { display: true, text: 'Agentes' } } } } });
    const m = MO[S.mes], nw = S.mes === CUR ? CW + 1 : m.r.length, wc = [];
    for (let i = 0; i < nw; i++) { const c = [0, 0, 0, 0]; B.forEach(p => { const x = p.m[S.mes] && p.m[S.mes].w[i]; if (x && x[3]) c[x[3] - 1]++; }); wc.push(c); }
    g('t2').textContent = 'Cuartiles por semana en ' + MF[S.mes].toLowerCase();
    chart('cu-c2', { type: 'bar', data: { labels: m.r.slice(0, nw).map((r, i) => 'S' + (i + 1) + ' · ' + r), datasets: ds(wc) }, options: { scales: { x: { stacked: true }, y: { stacked: true } } } });
    const vs = MS.map((_, i) => sum(B.map(p => st(p, i)).filter(Boolean), s => s.v)), ms = MS.map((_, i) => sum(B.map(p => st(p, i)).filter(Boolean), s => s.meta));
    chart('cu-c3', { type: 'bar', data: { labels: MS.map((x, i) => i === CUR ? x + '*' : x), datasets: [{ type: 'bar', label: 'Ventas', data: vs, backgroundColor: css('--pri') }, { type: 'line', label: 'Meta', data: ms, borderColor: css('--q2'), backgroundColor: css('--q2'), tension: .25 }] } });
  }
  function personStats(p) {
    const ss = MS.map((_, i) => st(p, i)), ok = ss.filter(Boolean);
    const best = ok.reduce((a, s) => !a || (s.a || 0) > (a.a || 0) ? s : a, null), bi = ss.indexOf(best);
    return { ss, ok, best, bi, q4: ok.filter(s => s.q === 4).length, avg: ok.length ? sum(ok, s => s.a) / ok.length : 0 };
  }
  function histTable(p, ss) {
    return `<div class="tw" style="max-height:300px;margin-top:10px"><table style="min-width:560px"><thead><tr><th>Mes</th><th>Semanas</th><th class="n">Ventas</th><th class="n">Meta</th><th>Alcance</th><th>Cuartil</th></tr></thead><tbody>${MF.map((f, i) => i).reverse().filter(i => ss[i]).map(i => { const s = ss[i]; return `<tr><td>${MF[i]}${i === CUR ? ' (en curso)' : ''}</td><td>${wk(p, i)}</td><td class="n">${s.v}</td><td class="n">${s.meta}</td><td>${pc(s.a)}</td><td>${qb(s.q)}</td></tr>`; }).join('')}</tbody></table></div>`;
  }
  function trendChart(id, ss, cl = {}) {
    const th = v => ({ label: v + '%', data: MS.map(() => v), borderColor: (cl.th && cl.th[v]) || css('--ln'), borderDash: [4, 4], pointRadius: 0, borderWidth: cl.th ? 2 : 1 });
    chart(id, { type: 'line', data: { labels: MS, datasets: [{ label: 'Alcance de cierre', data: ss.map(s => s ? s.a : null), borderColor: cl.line || css('--pri'), pointRadius: 5, pointBackgroundColor: ss.map(s => s ? css('--q' + s.q) : 'transparent'), tension: .2, spanGaps: false }, th(50), th(70), th(90)] }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { callback: v => v + '%' } } } } });
  }
  function openP(e) {
    const p = P.find(x => x.e === e), z = personStats(p), d = g('dlg');
    d.innerHTML = `<div class="dh"><div><h2 style="font-size:18px;margin:0">${E(p.n)}</h2><div style="color:var(--mut)">${E(p.e)}${p.s ? ' · ' + E(p.s) + ' · ' + E(p.l) : ' · Fuera de plantilla en ' + MN}</div></div><button class="rs" id="cu-x" aria-label="Cerrar">Cerrar</button></div>
<div class="st"><span>Meses con datos <b>${z.ok.length}</b></span><span>Meses en Q4 <b>${z.q4}</b></span><span>Alcance promedio de cierre <b>${pc(z.avg)}</b></span><span>Mejor mes <b>${z.best ? MF[z.bi] + ' · ' + pc(z.best.a) : '—'}</b></span></div>
<div class="cv" style="height:200px"><canvas id="cu-c4"></canvas></div>${histTable(p, z.ss)}`;
    g('x').onclick = () => d.close(); d.showModal(); trendChart('cu-c4', z.ss);
  }
  function area() {
    const R = MS.map((_, i) => { const c = [0, 0, 0, 0]; P.forEach(p => { const s = st(p, i); if (s) c[s.q - 1]++; }); return c; });
    g('ar').innerHTML = '<thead><tr><th>Mes</th><th class="n">Q1</th><th class="n">Q2</th><th class="n">Q3</th><th class="n">Q4</th><th class="n">Agentes</th><th class="n">En Q3 o Q4</th></tr></thead><tbody>' +
      R.map((c, i) => { const n = c[0] + c[1] + c[2] + c[3]; return `<tr><td>${MF[i]}${i === CUR ? ' (corte semana ' + (CW + 1) + ')' : ''}</td>${c.map((v, j) => `<td class="n"><span class="q q${j + 1}${v ? '' : ' f'}">${v}</span></td>`).join('')}<td class="n">${n}</td><td class="n">${n ? Math.round((c[2] + c[3]) / n * 100) + '%' : '—'}</td></tr>`; }).join('') + '</tbody>';
  }
  setup();
  return { render, api: { P, st, wk, strip, qb, pc, MS, MF, CUR, CW, MO, MN, fechaCorte, semCerrada, personStats, histTable, trendChart } };
})();
