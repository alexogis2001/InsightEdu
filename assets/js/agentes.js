/* Hoja Agentes activos: cruza Cuartiles (mes en curso) + Metas + Vacaciones.
   Activo = aparece en Cuartiles del mes en curso Y en Metas. El puente entre fuentes es
   la nómina (Metas ↔ Vacaciones) y el correo (Cuartiles ↔ Vacaciones). */
window.Agentes = (() => {
  const { E, css, sum, avg, nm, f, chart } = UI;
  const g = id => document.getElementById('ag-' + id);
  const V = window.DATA_VACACIONES, cu = Cuartiles.api, me = Metas.api;
  const MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const MC = MES.map(m => m.slice(0, 3));
  const DOW = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const TIPOS = Object.assign({}, V.tipos, { SIN: 'Sin clasificar' });
  const TK = ['AUT', 'PRO', 'NOA', 'PER', 'DES', 'HAP', 'SIN'];
  const LET = { AUT: 'A', PRO: 'E', NOA: 'N', PER: 'P', DES: 'D', HAP: 'H', SIN: '·' };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dt = s => new Date(s + 'T12:00:00');
  const addDays = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return iso(d); };
  const fd = s => { const d = dt(s); return `${d.getDate()} ${MC[d.getMonth()].toLowerCase()}`; };
  const S = { q: '', sup: '', lap: '', cq: '', st: '', vac: '', ref: iso(new Date()), view: 'ficha', sort: 'name', dir: 1, mes: null };
  S.mes = dt(S.ref).getMonth();

  /* ---------- construcción del padrón de activos ---------- */
  const vByNom = new Map(V.agentes.map(a => [a.nom, a]));
  const cuByEmail = new Map(cu.P.map(p => [p.e, p]));
  const cuByName = new Map(cu.P.map(p => [nm(p.n), p]));
  const roster = [];
  me.agents().forEach(m => {
    const v = vByNom.get(m.id) || null;
    const c = (v && cuByEmail.get(v.email)) || cuByName.get(nm(m.name)) || null;
    if (!c || !cu.st(c, cu.CUR)) return; // solo si también está en Cuartiles del mes en curso
    const map = new Map(), per = [];
    if (v) V.periodos.forEach(p => {
      const x = v.periodos[p.id]; if (!x) return;
      per.push(Object.assign({ id: p.id, etq: p.etq }, x));
      x.dias.forEach(d => map.set(d, x.tipos[d] || 'SIN'));
    });
    const days = [...map.keys()].sort();
    const last = per.length ? per[per.length - 1] : null;
    roster.push({ id: m.id, name: m.name, email: v ? v.email : c.e, m, c, v, per, map, days, last,
      sup: m.sup || (last && last.sup) || '', lap: m.lap || c.l || '', coord: last ? last.coord : '', proyecto: last ? last.proyecto : '' });
  });
  const total = roster.length;

  /* ---------- cálculos de vacaciones ---------- */
  function ranges(days) {
    const out = []; let s = null, p = null;
    days.forEach(d => { if (s && addDays(p, 1) === d) { p = d; } else { if (s) out.push([s, p]); s = p = d; } });
    if (s) out.push([s, p]);
    return out;
  }
  const rangeTxt = ([a, b]) => a === b ? fd(a) : `${fd(a)} – ${fd(b)}`;
  function vstats(a) {
    const ref = S.ref, byM = Array(12).fill(0), byT = {}; TK.forEach(k => byT[k] = 0);
    a.days.forEach(d => { byM[+d.slice(5, 7) - 1]++; byT[a.map.get(d)]++; });
    const done = a.days.filter(d => d <= ref).length, nxt = a.days.filter(d => d > ref);
    const nr = ranges(nxt)[0] || null, out = a.map.has(ref);
    const win = a.days.filter(d => d > ref && d <= addDays(ref, 14)).length;
    const req = sum(a.per, p => p.req);
    return { byM, byT, total: a.days.length, done, up: nxt.length, nr, out, win, req, rg: ranges(a.days) };
  }
  const enrich = a => Object.assign({}, a, { me: me.enrich(a.m, 'bono', 0), cs: cu.st(a.c, cu.CUR), vs: vstats(a) });

  /* ---------- filtros ---------- */
  function rows() {
    const q = nm(S.q);
    return roster.map(enrich).filter(a =>
      (!q || nm(a.name + ' ' + a.id + ' ' + a.email).includes(q)) && (!S.sup || a.sup === S.sup) && (!S.lap || a.lap === S.lap) &&
      (!S.cq || (a.cs && a.cs.q === +S.cq)) && (!S.st || a.me.st === S.st) &&
      (!S.vac || (S.vac === 'hoy' && a.vs.out) || (S.vac === 'prox' && a.vs.up > 0) || (S.vac === 'noa' && a.vs.byT.NOA > 0) || (S.vac === 'sin' && a.vs.total === 0)));
  }
  const pc = cu.pc;
  const legend = () => `<div class="leg">${TK.map(k => `<span class="vt vt-${k}"><i></i>${TIPOS[k]}</span>`).join('')}</div>`;

  /* ---------- render principal ---------- */
  function render() {
    const R = rows();
    g('sub').textContent = `${total} agentes presentes en Cuartiles (${cu.MN}) y en Metas · vacaciones ${V.anio} · fecha de referencia ${fd(S.ref)} (${DOW[dt(S.ref).getDay()]})`;
    kpis(R);
    g('p-ficha').hidden = S.view !== 'ficha'; g('p-cal').hidden = S.view !== 'cal'; g('p-vac').hidden = S.view !== 'vac';
    if (S.view === 'ficha') tabla(R); else if (S.view === 'cal') calendario(R); else vacaciones(R);
  }
  function kpis(R) {
    const cs = R.filter(a => a.cs), tv = sum(cs, a => a.cs.v), tm = sum(cs, a => a.cs.meta), hi = cs.filter(a => a.cs.q >= 3).length;
    const nov = sum(R, a => a.me.nov), mt = sum(R, a => a.me.meta), proj = sum(R, a => a.me.proj);
    const out = R.filter(a => a.vs.out), win = R.filter(a => a.vs.win > 0);
    const tdias = sum(R, a => a.vs.total), noa = sum(R, a => a.vs.byT.NOA);
    const short = l => l.length ? l.slice(0, 3).map(a => a.name.split(' ').slice(0, 2).join(' ')).join(', ') + (l.length > 3 ? '…' : '') : 'Nadie';
    g('kp').innerHTML = [
      ['Agentes activos', `${R.length} de ${total}`, 'En Cuartiles y en Metas'],
      [`Cuartiles · semana ${cu.CW + 1} de ${cu.MN}`, tm ? pc(tv / tm * 100) : '–', `Ventas ${f(tv)} · Meta Q ${f(tm)} · Q3–Q4: ${hi} de ${cs.length}`],
      [`Meta bono · ${me.MA.toLowerCase()}`, mt ? me.pc(nov / mt) : '–', `Ventas ${f(nov)} · Meta bono ${f(mt)} · proyección ${f(proj)}`],
      [`Fuera el ${fd(S.ref)}`, out.length, E(short(out))],
      ['Ausencias en 14 días', win.length, `${sum(win, a => a.vs.win)} días marcados`],
      [`Días marcados ${V.anio}`, tdias, `${R.length ? f(tdias / R.length) : '–'} por agente · ${noa} no autorizados`]
    ].map(([a, b, c]) => `<div><span>${a}</span><b>${b}</b><small>${c}</small></div>`).join('');
  }

  /* ---------- hoja 1: tabla ---------- */
  const COLS = [['name', 'Agente'], ['sup', 'Equipo'], ['', 'Semanas (Q)'], ['cv', 'Ventas Q', 'n'], ['cq', 'Meta Q', 'n'], ['a', 'Alcance Q'], ['q', 'Cuartil'],
    ['nov', `Ventas ${me.MA.slice(0, 3)}.`, 'n'], ['cm', 'Meta bono', 'n'], ['pct', 'Avance'], ['st', 'Estado meta'], ['last', `Ventas ${me.MP.slice(0, 3)}.`, 'n'], ['vt', `Vac. ${V.anio}`, 'n'], ['', 'Por mes'], ['nx', 'Hoy / próxima ausencia']];
  const KEY = { name: a => a.name, sup: a => a.sup, cv: a => a.cs ? a.cs.v : -1, cq: a => a.cs ? a.cs.meta : -1, cm: a => a.m.bono ?? -1, a: a => a.cs ? a.cs.a : -1, q: a => a.cs ? a.cs.q * 1000 + a.cs.a : -1,
    nov: a => a.me.nov, pct: a => a.me.pct ?? -1, st: a => a.me.pp ?? -1, last: a => a.me.last ?? -1, vt: a => a.vs.total, nx: a => a.vs.out ? '0' : (a.vs.nr ? a.vs.nr[0] : '9') };
  function mini(a) {
    return `<span class="mini">${a.vs.byM.map((n, i) => `<i class="${n ? '' : 'z'}" style="height:${n ? Math.min(22, 5 + n * 3) : 2}px" title="${MES[i]}: ${n} día(s)"></i>`).join('')}</span>`;
  }
  /* Una fila de la tabla de agentes (también la usa Mi perfil). */
  function fila(a) {
      const s = a.cs, m = a.me, v = a.vs;
      const hoy = v.out ? '<span class="pl b">Fuera hoy</span>' : '<span class="pl ok">Disponible</span>';
      return `<tr data-id="${a.id}" tabindex="0"><td>${E(a.name)}<small>${a.id} · ${E(a.email)}</small></td>
<td>${E(a.sup)}<small>${E(a.lap)} · ${E(a.coord || '—')}</small></td><td>${cu.wk(a.c, cu.CUR)}</td>
<td class="n">${s ? s.v : '—'}</td><td class="n">${s ? s.meta : '—'}</td><td><span class="pb"><i style="width:${Math.min(100, s ? s.a : 0)}%;background:var(--pri)"></i></span>${s ? pc(s.a) : '—'}</td><td>${s ? cu.qb(s.q) : '—'}</td>
<td class="n">${f(m.nov)}</td><td class="n">${m.meta > 0 ? f(m.meta) : '–'}</td><td>${m.pct == null ? '–' : `<span class="pb"><i style="width:${Math.min(m.pct * 100, 100)}%;background:${css(me.SC[m.st])}"></i></span><b>${me.pc(m.pct)}</b><small>Lleva ${f(m.nov)} de ${f(m.meta)}</small>`}</td>
<td><span class="pl ${m.st}">${me.SL[m.st]}</span>${m.pp == null ? '' : `<small>Proy. ${f(m.proj)} (${me.pc(m.pp)})</small>`}</td><td class="n">${f(m.last)}</td>
<td class="n">${v.total}<small>${v.done} tomados · ${v.up} por venir</small></td><td>${mini(a)}</td>
<td>${hoy}<small>${v.nr ? 'Próx.: ' + rangeTxt(v.nr) : 'Sin ausencias próximas'}</small></td></tr>`;
}
  function tabla(R) {
    R.sort((a, b) => { const x = KEY[S.sort](a), y = KEY[S.sort](b); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * S.dir; });
    g('th').innerHTML = COLS.map(([k, t, c]) => `<th class="${c || ''}" data-k="${k}"${k ? ' tabindex="0"' : ''}${k === S.sort ? ` aria-sort="${S.dir > 0 ? 'ascending' : 'descending'}"` : ''}>${t}</th>`).join('');
    g('tb').innerHTML = R.map(fila).join('') || `<tr><td class="emp" colspan="${COLS.length}">Ningún agente coincide con los filtros. Usa “Limpiar filtros”.</td></tr>`;
  }

  /* ---------- hoja 2: calendario de equipo ---------- */
  function calendario(R) {
    const mi = S.mes, y = V.anio, nd = new Date(y, mi + 1, 0).getDate(), days = [...Array(nd)].map((_, i) => `${y}-${String(mi + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`);
    R.sort((a, b) => a.name.localeCompare(b.name));
    const we = d => [0, 6].includes(dt(d).getDay());
    const head = `<thead><tr><th>Agente</th>${days.map(d => `<th class="${we(d) ? 'we' : ''}${d === S.ref ? ' td' : ''}" title="${DOW[dt(d).getDay()]} ${fd(d)}">${DOW[dt(d).getDay()][0].toUpperCase()}<br>${+d.slice(8)}</th>`).join('')}<th>Días</th></tr></thead>`;
    const body = R.map(a => {
      const t = a.days.filter(d => d.startsWith(days[0].slice(0, 7))).length;
      return `<tr data-id="${a.id}" tabindex="0"><td>${E(a.name)}<small>${E(a.sup)}</small></td>${days.map(d => { const k = a.map.get(d); return k ? `<td class="d d-${k}${d === S.ref ? ' td' : ''}" title="${E(a.name)} · ${fd(d)} · ${TIPOS[k]}">${LET[k]}</td>` : `<td class="${we(d) ? 'we' : ''}${d === S.ref ? ' td' : ''}"></td>`; }).join('')}<td><b>${t}</b></td></tr>`;
    }).join('');
    const cnt = days.map(d => R.filter(a => a.map.has(d)).length);
    const foot = `<tr class="cnt"><td>Fuera por día (de ${R.length})</td>${cnt.map((n, i) => `<td class="${days[i] === S.ref ? 'td' : ''}" style="${n ? 'color:var(--ink)' : ''}">${n || ''}</td>`).join('')}<td><b>${sum(cnt)}</b></td></tr>`;
    g('cal-t').innerHTML = head + `<tbody>${body}${R.length ? foot : ''}</tbody>`;
    if (!R.length) g('cal-t').innerHTML = '<tbody><tr><td class="emp">Ningún agente coincide con los filtros.</td></tr></tbody>';
    g('cal-h').textContent = `${MES[mi]} ${y}`;
    g('cal-leg').innerHTML = legend();
  }

  /* ---------- hoja 3: resumen de vacaciones ---------- */
  function vacaciones(R) {
    const byT = {}; TK.forEach(k => byT[k] = Array(12).fill(0));
    R.forEach(a => a.days.forEach(d => byT[a.map.get(d)][+d.slice(5, 7) - 1]++));
    chart('ag-c1', { type: 'bar', data: { labels: MC, datasets: TK.map(k => ({ label: TIPOS[k], data: byT[k], backgroundColor: css('--v-' + k) })) }, options: { scales: { x: { stacked: true }, y: { stacked: true, title: { display: true, text: 'Días marcados' } } } } });
    R.sort((a, b) => b.vs.total - a.vs.total || a.name.localeCompare(b.name));
    const mx = Math.max(1, ...R.flatMap(a => a.vs.byM));
    g('vac-t').innerHTML = `<thead><tr><th>Agente</th>${MC.map(m => `<th class="n">${m}</th>`).join('')}<th class="n">Total</th><th class="n">Autoriz.</th><th class="n">No autoriz.</th><th class="n">Otros</th><th class="n">Sin clasif.</th><th class="n">Solicitados (archivo)</th></tr></thead><tbody>${R.map(a => {
      const t = a.vs.byT, otros = t.PRO + t.PER + t.DES + t.HAP;
      return `<tr data-id="${a.id}" tabindex="0"><td>${E(a.name)}<small>${E(a.sup)}</small></td>${a.vs.byM.map(n => `<td class="n" style="${n ? `background:color-mix(in srgb,var(--pri) ${Math.round(12 + n / mx * 55)}%,transparent)` : 'color:var(--mut)'}">${n || '·'}</td>`).join('')}<td class="n"><b>${a.vs.total}</b></td><td class="n">${t.AUT}</td><td class="n">${t.NOA ? `<b style="color:var(--bd)">${t.NOA}</b>` : 0}</td><td class="n">${otros}</td><td class="n">${t.SIN}</td><td class="n">${a.vs.req}</td></tr>`;
    }).join('') || '<tr><td class="emp" colspan="19">Ningún agente coincide con los filtros.</td></tr>'}</tbody>`;
    g('vac-leg').innerHTML = legend();
  }

  /* ---------- ficha de la persona ---------- */
  function miniMonth(a, mi) {
    const y = V.anio, first = (new Date(y, mi, 1).getDay() + 6) % 7, nd = new Date(y, mi + 1, 0).getDate();
    let h = '<div>' + '<i></i>'.repeat(first);
    for (let d = 1; d <= nd; d++) {
      const s = `${y}-${String(mi + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, k = a.map.get(s);
      h += `<i class="${k ? 'd d-' + k : ''}${s === S.ref ? ' t' : ''}" title="${fd(s)}${k ? ' · ' + TIPOS[k] : ''}">${d}</i>`;
    }
    return `<div class="mc"><h4>${MES[mi]}</h4>${h}</div></div>`;
  }
  /* en = elemento donde mostrar la ficha dentro de la página (Mi perfil); sin él, se abre en la ventana */
  function ficha(id, en) {
    const a = enrich(roster.find(x => x.id === id)), d = en || g('dlg'), m = a.me, s = a.cs, v = a.vs, z = cu.personStats(a.c);
    const kv = (k, val) => `<div><span>${k}</span><b>${val}</b></div>`;
    const hist = a.per.map(p => `<tr><td>${p.etq}</td><td>${E(p.proyecto)}</td><td>${E(p.sup)}</td><td>${E(p.coord)}</td><td class="n">${p.req ?? '–'}</td><td class="n">${p.dias.length}</td></tr>`).join('');
    const tipos = TK.filter(k => v.byT[k]).map(k => `<span class="vt vt-${k}"><i></i>${TIPOS[k]}: <b>${v.byT[k]}</b></span>`).join(' &nbsp; ') || `<span style="color:var(--mut)">Sin días marcados en ${V.anio}</span>`;
    d.innerHTML = `<div class="dh"><div><h2 style="font-size:22px;margin:0">${E(a.name)}</h2><p>Nómina ${a.id} · ${E(a.sup)} · ${E(a.lap)}</p></div>${en ? '' : '<button class="rs" id="ag-x">Cerrar</button>'}</div>
<div class="sec"><h3>Datos de la persona</h3><div class="kv">${kv('Nómina', a.id)}${kv('Correo', a.v ? `<a href="mailto:${E(a.email)}">${E(a.email)}</a>` : E(a.email))}${kv('Proyecto', E(a.proyecto || '—'))}${kv('Supervisor', E(a.sup || '—'))}${kv('Coordinador', E(a.coord || '—'))}${kv('LAP', E(a.lap || '—'))}${kv('Estado en la fecha de referencia (' + fd(S.ref) + ')', v.out ? `<span class="st-out">Fuera · ${TIPOS[a.map.get(S.ref)]}</span>` : '<span class="st-in">Disponible</span>')}${kv('Próxima ausencia', v.nr ? rangeTxt(v.nr) : 'Ninguna registrada')}</div></div>
<div class="sec"><h3>Cuartiles</h3><div class="chips">${kv('Cuartil actual', s ? cu.qb(s.q) : '—')}${kv('Ventas / meta', s ? s.v + ' / ' + s.meta : '—')}${kv('Alcance', s ? pc(s.a) : '—')}${kv('Meta mensual (cuartiles)', s && s.g != null ? s.g : '—')}${kv('Meses con datos', z.ok.length)}${kv('Meses en Q4', z.q4)}${kv('Alcance promedio de cierre', pc(z.avg))}${kv('Mejor mes', z.best ? MES[z.bi] + ' · ' + pc(z.best.a) : '—')}</div>
<p style="margin:0 0 6px;color:var(--mut);font-size:13px">Semanas de ${cu.MN}: ${cu.wk(a.c, cu.CUR)}</p><div class="cv" style="height:200px"><canvas id="ag-c2"></canvas></div>${cu.histTable(a.c, z.ss)}</div>
<div class="sec"><h3>Metas</h3><div class="chips">${me.chips(m)}${kv('Estado', `<span class="pl ${m.st}">${me.SL[m.st]}</span>`)}${kv('Avance', m.pct == null ? '–' : me.pc(m.pct))}${kv('Métrica Q del archivo', f(a.m.q))}${kv('Prom. 3 / 6 / 12 meses', `${f(m.bases.p3)} / ${f(m.bases.p6)} / ${f(m.bases.p12)}`)}</div>
<p class="hint" style="margin:0 0 8px">Meta: ${me.BL.bono}, corte al día ${me.S.day}.</p><div class="cv" style="height:240px"><canvas id="ag-c3"></canvas></div>${me.yearTable(m)}</div>
<div class="sec"><h3>Vacaciones ${V.anio}</h3><div class="chips">${kv('Días marcados', v.total)}${kv('Ya tomados (a la fecha)', v.done)}${kv('Por venir', v.up)}${kv('Solicitados según archivo', v.req)}${kv('Rangos de ausencia', v.rg.length)}</div>
<p style="margin:0 0 8px">${tipos}</p>${legend()}<div class="yr">${[...Array(12)].map((_, i) => miniMonth(a, i)).join('')}</div>
${en ? '' : `<h3>Rangos</h3><div class="rg">${v.rg.map(r => `<span>${rangeTxt(r)}${r[0] === r[1] ? '' : ` · ${Math.round((dt(r[1]) - dt(r[0])) / 864e5) + 1} d`}</span>`).join('') || '<span style="color:var(--mut)">Sin registros</span>'}</div>`}
${en ? '' : `<h3>Detalle por periodo del archivo</h3><div class="tw"><table><thead><tr><th>Periodo</th><th>Proyecto</th><th>Supervisor</th><th>Coordinador</th><th class="n">Solicitados</th><th class="n">Marcados</th></tr></thead><tbody>${hist || '<tr><td class="emp" colspan="6">Sin registro en los archivos de vacaciones.</td></tr>'}</tbody></table></div>
<p class="hint">“Solicitados” es la columna del archivo y no siempre coincide con los días marcados. El tipo (autorizada, no autorizada…) solo se conoce cuando el resumen del supervisor lo hace inequívoco.</p>`}</div>`;
    if (!en) { g('x').onclick = () => d.close(); d.showModal(); }
    cu.trendChart('ag-c2', z.ss); me.histChart('ag-c3', m);
  }

  /* ---------- eventos ---------- */
  function setup() {
    const u = k => [...new Set(roster.map(a => a[k]).filter(Boolean))].sort();
    g('sup').innerHTML = '<option value="">Todos los supervisores</option>' + u('sup').map(s => `<option>${E(s)}</option>`).join('');
    g('lap').innerHTML = '<option value="">Todos los LAP</option>' + u('lap').map(s => `<option>${E(s)}</option>`).join('');
    g('mes').innerHTML = MES.map((m, i) => `<option value="${i}">${m}</option>`).join(''); g('mes').value = S.mes;
    g('ref').value = S.ref;
    g('n-cu').textContent = `${cu.fechaCorte}, semana ${cu.CW + 1}`;
    ['q', 'sup', 'lap', 'cq', 'st', 'vac'].forEach(k => g(k).addEventListener('input', e => { S[k] = e.target.value; render(); }));
    g('ref').addEventListener('input', e => { if (e.target.value) { S.ref = e.target.value; render(); } });
    g('mes').addEventListener('input', e => { S.mes = +e.target.value; render(); });
    g('rst').onclick = () => { Object.assign(S, { q: '', sup: '', lap: '', cq: '', st: '', vac: '' });['q', 'sup', 'lap', 'cq', 'st', 'vac'].forEach(k => g(k).value = ''); render(); };
    g('views').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.view = b.dataset.v;[...g('views').children].forEach(x => x.setAttribute('aria-pressed', x === b)); render(); };
    g('th').addEventListener('click', e => { const h = e.target.closest('th[data-k]'); if (!h || !h.dataset.k) return; S.dir = S.sort === h.dataset.k ? -S.dir : (['name', 'sup', 'nx'].includes(h.dataset.k) ? 1 : -1); S.sort = h.dataset.k; render(); });
    g('th').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('th[data-k]')) e.target.click(); });
    const pick = e => { const r = e.target.closest('tbody tr[data-id]'); if (r) ficha(r.dataset.id); };
    ['tb', 'cal-t', 'vac-t'].forEach(id => { g(id).addEventListener('click', pick); g(id).addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('tr[data-id]')) pick(e); }); });
    g('dlg').addEventListener('click', e => { if (e.target.id === 'ag-dlg') e.target.close(); });
  }
  setup();
  return { render, roster, api: { vstats, ranges, enrich, fila, COLS, ficha } };
})();
