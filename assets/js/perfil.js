/* Hoja Mi perfil: vista individual del agente (ventas, meta bono, cuartil, vacaciones) con recomendaciones.
   Hoy se elige al agente con el selector; cuando exista el login, solo habrá que fijar S.id con el usuario que entró. */
window.Perfil = (() => {
  const { E, sum, avg, f, chart, css } = UI;
  const g = id => document.getElementById('pf-' + id);
  const cu = Cuartiles.api, me = Metas.api, R = Agentes.roster.slice().sort((a, b) => a.name.localeCompare(b.name));
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const fd = s => { const d = new Date(s + 'T12:00:00'); return `${d.getDate()} de ${MES[d.getMonth()]}`; };
  const par = new URLSearchParams(location.search).get('agente');
  let saved = null; try { saved = localStorage.getItem('dip-perfil'); } catch (e) { /* sin almacenamiento */ }
  const U = window.AUTH && AUTH.user, SOLO = !!U && U.r === 'a';   // un agente solo ve su propio perfil
  const S = { id: SOLO ? U.id : [par, saved].find(x => x && R.some(a => a.id === x)) || (R[0] && R[0].id) };
  const TH = [[51, 2], [71, 3], [91, 4]];
  const VIVO = { verde: '#10B981', azul: '#2B55E6', violeta: '#8B5CF6', naranja: '#F97316', rosa: '#EC4899', ambar: '#F59E0B', cielo: '#0EA5E9', falta: '#FDBA74' };
  const TENDENCIA = { line: VIVO.violeta, th: { 50: VIVO.ambar, 70: VIVO.cielo, 90: VIVO.verde } };                    // alcance mínimo para entrar a Q2, Q3 y Q4

  function datos(a) {
    const m = me.enrich(a.m, 'bono', 0), s = cu.st(a.c, cu.CUR), v = Agentes.api.vstats(a), z = cu.personStats(a.c);
    const bono = a.m.bono || 0, day = Math.min(me.D.dias_mes, Math.max(1, me.S.day, new Date().getDate())), rest = Math.max(0, me.D.dias_mes - day);
    const mesIni = new Date().toISOString().slice(0, 7), vacMes = a.days.filter(d => d > new Date().toISOString().slice(0, 10) && d.startsWith(mesIni)).length;
    const faltan = Math.max(0, bono - m.nov), dias = Math.max(rest - vacMes, 0), u = rest >= 7 ? 7 : 1;   // si queda menos de una semana, el ritmo se da por día
    return { a, m, s, v, z, bono, day, rest, vacMes, faltan, u, un: u === 7 ? 'semana' : 'día', need: dias > 0 ? faltan / (dias / u) : faltan, rate: m.nov / (day / u), mesIni };
  }
  function recs(d) {
    const { m, s, v, bono, faltan, need, rate, rest, vacMes, un } = d, o = [];
    if (!bono) o.push(['🎯', 'Meta bono', 'Todavía no tienes meta. Pídele a tu supervisor que la confirme.', 'y']);
    else if (!faltan) o.push(['🏆', 'Meta bono', `¡Lo lograste! Llevas ${f(m.nov)} de ${f(bono)}. Todo lo que vendas ahora es extra.`, 'g']);
    else if (need <= rate * 1.05) o.push(['✅', 'Meta bono', `Vas bien. Te faltan ${f(faltan)} ventas: sigue igual y llegas.`, 'g']);
    else o.push(['🎯', 'Meta bono', `Te faltan ${f(faltan)} ventas. Necesitas ${f(need)} por ${un} y hoy llevas ${f(rate)}. Da seguimiento primero a tus prospectos más cercanos a cerrar.`, need <= rate * 1.4 ? 'y' : 'r']);
    if (s && s.q < 4) { const [th, q] = TH.find(t => t[1] > s.q), nv = Math.max(1, Math.ceil((th - .5) / 100 * s.meta - s.v)); o.push(['📈', 'Cuartil', `Estás en Q${s.q}. Con ${nv} venta(s) más subes a Q${q}.`, 'y']); }
    else if (s) o.push(['⭐', 'Cuartil', 'Estás en Q4. Mantén el ritmo hasta el final del mes.', 'g']);
    const h = m.v ? m.v.slice(-6).filter(x => x != null) : [];
    if (bono && h.length) { const ok = h.filter(x => x >= bono).length; o.push(['📊', 'Constancia', `Cumpliste tu meta en ${ok} de tus últimos ${h.length} meses.`, ok >= h.length / 2 ? 'g' : 'y']); }
    if (vacMes) o.push(['🗓️', 'Planeación', `Tienes ${vacMes} día(s) fuera este mes. Deja tus seguimientos adelantados antes de salir.`, 'y']);
    if (v.byT.NOA) o.push(['⚠️', 'Asistencia', `Tienes ${v.byT.NOA} día(s) no autorizados. Aclara con tu supervisor.`, 'r']);
    return o;
  }
  const rangeTxt = r => r[0] === r[1] ? fd(r[0]) : `${fd(r[0])} al ${fd(r[1])}`;

  function render() {
    const a = R.find(x => x.id === S.id); if (!a) { g('bd').innerHTML = '<p class="emp">No hay agentes activos.</p>'; return; }
    try { if (!SOLO) localStorage.setItem('dip-perfil', a.id); } catch (e) { /* sin almacenamiento */ }
    const d = datos(a), { m, s, v, bono } = d, pct = bono ? m.nov / bono : null, mes = me.MA.toLowerCase();
    const team = R.filter(x => x.sup === a.sup && x.id !== a.id).map(x => { const y = x.m.bono ? me.enrich(x.m, 'bono', 0).pct : null; return y; }).filter(x => x != null);
    g('hero').innerHTML = `<h2 style="font-size:24px;margin:0">${E(a.name)}</h2><p class="sub">Nómina ${E(a.id)} · Equipo ${E(a.sup || '—')} · ${E(a.lap || '—')}${a.coord ? ' · Coord. ' + E(a.coord) : ''}</p>
<p style="margin:8px 0 0"><span class="pl ${m.st}">${me.SL[m.st]}</span> ${v.out ? '<span class="pl b">Fuera hoy</span>' : '<span class="pl ok">Disponible hoy</span>'}</p>`;
    g('kp').innerHTML = [
      [`Ventas de ${mes}`, f(m.nov), bono ? `Meta bono ${f(bono)} · te faltan ${f(d.faltan)}` : 'Sin meta bono'],
      ['Avance de meta bono', pct == null ? '–' : me.pc(pct), m.pp == null ? '' : `Proyección ${f(m.proj)} (${me.pc(m.pp)})`],
      [`Cuartil · semana ${cu.CW + 1}`, s ? cu.qb(s.q) : '—', s ? `${s.v} de ${s.meta} ventas · ${cu.pc(s.a)}` : 'Sin datos'],
      [`Ventas de ${me.MP.toLowerCase()}`, f(m.last), m.last != null && m.proj != null ? `${m.proj >= m.last ? '▲' : '▼'} ${f(Math.abs(m.proj - m.last))} vs. proyección` : ''],
      ['Mi mejor mes', f(m.best), `Prom. de cierre en cuartiles ${cu.pc(d.z.avg)} · ${d.z.q4} mes(es) en Q4`]
    ].map(([t, b, c]) => `<div><span>${t}</span><b>${b}</b><small>${c}</small></div>`).join('');
    g('goal').innerHTML = bono ? `<div class="gz"><div class="gg"><canvas id="pf-c0"></canvas><b>${me.pc(pct)}<small>de tu meta</small></b></div><div><div class="pgb"><i style="width:${Math.min(100, pct * 100)}%"></i><u style="left:${Math.min(99, d.day / me.D.dias_mes * 100)}%" title="Avance esperado hoy"></u></div>
<p class="hint" style="margin:6px 0 0">La marca vertical es dónde deberías ir hoy (día ${d.day} de ${me.D.dias_mes}) para llegar a la meta al ritmo parejo.</p>
<div class="chips pfc"><div><span>Faltan</span><b>${f(d.faltan)}</b></div><div><span>Días restantes</span><b>${d.rest}</b></div><div><span>Necesitas por ${d.un}</span><b>${f(d.need)}</b></div><div><span>Llevas por ${d.un}</span><b>${f(d.rate)}</b></div>${team.length ? `<div><span>Avance prom. de tu equipo</span><b>${me.pc(avg(team))}</b></div>` : ''}</div></div></div>` : '<p class="hint">Sin meta bono.</p>';
    if (bono) chart('pf-c0', { type: 'doughnut', data: { labels: ['Vendido', 'Falta'], datasets: [{ data: [Math.min(m.nov, bono), d.faltan], backgroundColor: [pct >= 1 ? VIVO.verde : VIVO.azul, VIVO.falta], borderWidth: 0, borderRadius: 8, spacing: 3 }] }, options: { cutout: '78%', plugins: { legend: { display: false } } } });
    const w = a.c.m[cu.CUR];
    if (w) { const n = s ? s.i + 1 : 0, ix = [...Array(n)].map((_, i) => i);
      chart('pf-c1', { type: 'line', data: { labels: ix.map(i => 'Sem ' + (i + 1)), datasets: [{ label: 'Mis ventas acumuladas', data: ix.map(i => w.w[i][1]), borderColor: VIVO.azul, backgroundColor: VIVO.azul + '26', pointBackgroundColor: VIVO.azul, fill: true, borderWidth: 3, pointRadius: 5, tension: .35 }, { label: 'Meta Q acumulada', data: ix.map(i => w.w[i][0]), borderColor: VIVO.naranja, borderDash: [6, 4], borderWidth: 2, pointRadius: 0 }] }, options: { scales: { y: { beginAtZero: true } } } }); }
    const hv = (m.v || []).slice(-6), hl = (me.LB || []).slice(-6);
    chart('pf-c2', { type: 'bar', data: { labels: hl, datasets: [{ label: 'Ventas', data: hv, borderRadius: 8, backgroundColor: hv.map(x => x != null && bono && x >= bono ? VIVO.verde : VIVO.violeta) }, ...(bono ? [{ type: 'line', label: 'Meta bono', data: hv.map(() => bono), borderColor: VIVO.rosa, borderDash: [6, 4], borderWidth: 2, pointRadius: 0 }] : [])] }, options: { scales: { y: { beginAtZero: true } } } }); cu.trendChart('pf-c3', d.z.ss, TENDENCIA);
    g('rec').innerHTML = recs(d).map(([i, t, x, c]) => `<div class="rc ${c}"><i>${i}</i><div><h3>${E(t)}</h3><p>${E(x)}</p></div></div>`).join('');
    Seg.render(g('seg'), a, { v: m.nov, p: pct, q: s && s.q });
    g('ref').innerHTML = [`¿Qué hice distinto en ${m.bi != null && me.LB && me.LB[m.bi] ? String(me.LB[m.bi]).toLowerCase() : 'mi mejor mes'}, cuando tuve mi mejor resultado (${f(m.best)})? ¿Puedo repetirlo?`,
      'De mis ventas de la semana, ¿cuáles vinieron de seguimiento y cuáles de prospectos nuevos? ¿Dónde pierdo más oportunidades?',
      '¿Qué acción concreta haré esta semana para vender más de lo que llevo hasta hoy? ¿A quién le doy seguimiento primero?'].map(x => `<li>${E(x)}</li>`).join('');
    g('vac').innerHTML = `<p style="margin:0">${v.total} día(s) marcados en ${DATA_VACACIONES.anio}: ${v.done} ya tomados y ${v.up} por venir. ${v.nr ? 'Próxima ausencia: <b>' + rangeTxt(v.nr) + '</b>.' : 'Sin ausencias próximas.'}</p>`;
  }
  function setup() {
    g('sel').innerHTML = R.map(a => { const n = Seg.unread(a.id); return `<option value="${E(a.id)}">${n ? '● ' + n + ' nuevo(s) · ' : ''}${E(a.name)} · ${E(a.id)}</option>`; }).join('');
    if (SOLO) g('sel').closest('.flt').hidden = true;
    g('sel').value = S.id; g('sel').addEventListener('input', e => { S.id = e.target.value; render(); });
  }
  setup();
  return { render };
})();
