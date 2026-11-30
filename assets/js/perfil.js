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
  const TH = [[51, 2], [71, 3], [91, 4]];                    // alcance mínimo para entrar a Q2, Q3 y Q4

  function datos(a) {
    const m = me.enrich(a.m, 'bono', 0), s = cu.st(a.c, cu.CUR), v = Agentes.api.vstats(a), z = cu.personStats(a.c);
    const bono = a.m.bono || 0, day = Math.max(1, me.S.day), rest = Math.max(0, me.D.dias_mes - day);
    const mesIni = new Date().toISOString().slice(0, 7), vacMes = a.days.filter(d => d > new Date().toISOString().slice(0, 10) && d.startsWith(mesIni)).length;
    const faltan = Math.max(0, bono - m.nov), dias = Math.max(rest - vacMes, 0), u = rest >= 7 ? 7 : 1;   // si queda menos de una semana, el ritmo se da por día
    return { a, m, s, v, z, bono, day, rest, vacMes, faltan, u, un: u === 7 ? 'semana' : 'día', need: dias > 0 ? faltan / (dias / u) : faltan, rate: m.nov / (day / u), mesIni };
  }
  function recs(d) {
    const { m, s, v, bono, faltan, need, rate, rest, vacMes, z, un } = d, out = [];
    if (!bono) out.push(['Meta', 'Aún no tienes meta bono en el archivo. Pide a tu supervisor que la confirme para poder darte un plan.']);
    else if (!faltan) out.push(['Meta bono', `Ya cumpliste tu meta bono (${f(m.nov)} de ${f(bono)}). Lo que sumes ahora es excedente: fija una meta personal para cerrar el mes arriba de ${f(m.nov + Math.max(2, Math.round(bono * .25)))} y sube tu cuartil.`]);
    else out.push(['Meta bono', `Te faltan ${f(faltan)} ventas en ${rest} días${vacMes ? ` (con ${vacMes} de ausencia)` : ''}: necesitas ≈ ${f(need)} por ${un} y hoy llevas ≈ ${f(rate)}. ` +
      (need <= rate * 1.05 ? 'Con mantener tu ritmo llegas; no lo sueltes.' : need <= Math.max(m.best || 0, rate) * 1.2 ? 'Es alcanzable si subes un poco tu ritmo: reparte el faltante en metas pequeñas y revísalas cada día.' : `Exige más que tu ritmo y que tu mejor mes (${f(m.best)}). Prioriza los prospectos con más probabilidad de cierre y pide apoyo a tu supervisor pronto, no al final del mes.`)]);
    if (s && s.q < 4) {
      const [th, q] = TH.find(t => t[1] > s.q), nv = Math.max(1, Math.ceil((th - .5) / 100 * s.meta - s.v));
      out.push(['Cuartil', `Estás en Q${s.q} (${s.v} de ${s.meta} ventas en la semana ${s.i + 1}). Con ≈ ${nv} venta(s) más pasarías a Q${q}. Es la meta corta más cercana.`]);
    } else if (s) out.push(['Cuartil', `Estás en Q4 (${s.v} de ${s.meta}). Tu reto es sostenerlo hasta el cierre del mes: no bajes el ritmo en la última semana.`]);
    if (m.last != null && m.proj != null) {
      const dl = m.proj - m.last;
      out.push(['Contra el mes pasado', dl >= 0 ? `Al ritmo actual cerrarías ≈ ${f(m.proj)}, ${f(dl)} más que el mes anterior (${f(m.last)}). Identifica qué hiciste distinto y hazlo costumbre.` : `Al ritmo actual cerrarías ≈ ${f(m.proj)}, ${f(-dl)} menos que el mes anterior (${f(m.last)}). Piensa qué cambió (horarios, seguimiento, cartera) y ajusta una cosa esta semana.`]);
    }
    const h = m.v ? m.v.slice(-6).filter(x => x != null) : [];
    if (bono && h.length) { const ok = h.filter(x => x >= bono).length;
      out.push(['Constancia', `En ${h.length} meses con datos superaste tu meta bono ${ok} vez(ces). Tu promedio es ${f(avg(h))} y tu mejor mes ${f(m.best)}. ` + (ok >= h.length / 2 ? 'Tu meta está dentro de lo que ya has logrado: se puede repetir.' : avg(h) < bono * .7 ? 'La meta está lejos de tu promedio: mejor trabaja por escalones (primero tu promedio, luego la meta).' : 'Estás cerca; la diferencia suele estar en las últimas semanas del mes.')]); }
    if (vacMes) out.push(['Planeación', `Tienes ${vacMes} día(s) de ausencia lo que resta del mes${v.nr ? ` (próxima: ${rangeTxt(v.nr)})` : ''}. Adelanta seguimientos antes de salir y deja tus prospectos calientes agendados.`]);
    if (v.byT.NOA) out.push(['Asistencia', `Hay ${v.byT.NOA} día(s) marcados como no autorizados en ${DATA_VACACIONES.anio}. Revísalos con tu supervisor para aclararlos.`]);
    return out;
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
    g('goal').innerHTML = bono ? `<div class="pgb"><i style="width:${Math.min(100, pct * 100)}%"></i><u style="left:${Math.min(99, d.day / me.D.dias_mes * 100)}%" title="Avance esperado hoy"></u></div>
<p class="hint" style="margin:6px 0 0">La marca vertical es dónde deberías ir hoy (día ${d.day} de ${me.D.dias_mes}) para llegar a la meta al ritmo parejo.</p>
<div class="chips pfc"><div><span>Faltan</span><b>${f(d.faltan)}</b></div><div><span>Días restantes</span><b>${d.rest}</b></div><div><span>Necesitas por ${d.un}</span><b>${f(d.need)}</b></div><div><span>Llevas por ${d.un}</span><b>${f(d.rate)}</b></div>${team.length ? `<div><span>Avance prom. de tu equipo</span><b>${me.pc(avg(team))}</b></div>` : ''}</div>` : '<p class="hint">Sin meta bono.</p>';
    const w = a.c.m[cu.CUR];
    if (w) { const n = s ? s.i + 1 : 0, ix = [...Array(n)].map((_, i) => i);
      chart('pf-c1', { type: 'line', data: { labels: ix.map(i => 'Sem ' + (i + 1)), datasets: [{ label: 'Mis ventas acumuladas', data: ix.map(i => w.w[i][1]), borderColor: css('--pri'), backgroundColor: css('--pri'), tension: .2 }, { label: 'Meta Q acumulada', data: ix.map(i => w.w[i][0]), borderColor: css('--ink'), borderDash: [6, 4], pointRadius: 0 }] }, options: { scales: { y: { beginAtZero: true } } } }); }
    me.histChart('pf-c2', m); cu.trendChart('pf-c3', d.z.ss);
    g('rec').innerHTML = recs(d).map(([t, x]) => `<div class="rc"><h3>${E(t)}</h3><p>${E(x)}</p></div>`).join('');
    g('ref').innerHTML = [`¿Qué hice distinto en ${m.bi != null && me.LB && me.LB[m.bi] ? String(me.LB[m.bi]).toLowerCase() : 'mi mejor mes'}, cuando tuve mi mejor resultado (${f(m.best)})? ¿Puedo repetirlo?`,
      'De mis ventas de la semana, ¿cuáles vinieron de seguimiento y cuáles de prospectos nuevos? ¿Dónde pierdo más oportunidades?',
      '¿Qué acción concreta haré esta semana para vender más de lo que llevo hasta hoy? ¿A quién le doy seguimiento primero?'].map(x => `<li>${E(x)}</li>`).join('');
    g('vac').innerHTML = `<p style="margin:0">${v.total} día(s) marcados en ${DATA_VACACIONES.anio}: ${v.done} ya tomados y ${v.up} por venir. ${v.nr ? 'Próxima ausencia: <b>' + rangeTxt(v.nr) + '</b>.' : 'Sin ausencias próximas.'}</p>`;
  }
  function setup() {
    g('sel').innerHTML = R.map(a => `<option value="${E(a.id)}">${E(a.name)} · ${E(a.id)}</option>`).join('');
    if (SOLO) g('sel').closest('.flt').hidden = true;
    g('sel').value = S.id; g('sel').addEventListener('input', e => { S.id = e.target.value; render(); });
  }
  setup();
  return { render };
})();
