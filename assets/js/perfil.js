/* Hoja Mi perfil: espacio tipo red social del agente (portada y foto, logros, publicaciones con recomendaciones, progreso, equipo y vacaciones).
   Las fotos se guardan en este navegador (localStorage). Para verlas desde otro equipo se necesita un servidor. */
window.Perfil = (() => {
  const { E, sum, avg, f, chart, css } = UI;
  const g = id => document.getElementById('pf-' + id);
  const cu = Cuartiles.api, me = Metas.api, AG = Agentes.api, R = Agentes.roster.slice().sort((a, b) => a.name.localeCompare(b.name));
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const fd = s => { const d = new Date(s + 'T12:00:00'); return `${d.getDate()} de ${MES[d.getMonth()]}`; };
  const par = new URLSearchParams(location.search).get('agente');
  let saved = null; try { saved = localStorage.getItem('dip-perfil'); } catch (e) { /* sin almacenamiento */ }
  const U = window.AUTH && AUTH.user, SOLO = !!U && U.r === 'a';   // un agente solo ve su propio perfil
  const S = { id: SOLO ? U.id : [par, saved].find(x => x && R.some(a => a.id === x)) || (R[0] && R[0].id) };
  const TH = [[51, 2], [71, 3], [91, 4]];                    // alcance mínimo para entrar a Q2, Q3 y Q4
  const VIVO = { verde: '#10B981', azul: '#2B55E6', violeta: '#8B5CF6', naranja: '#F97316', rosa: '#EC4899', ambar: '#F59E0B', cielo: '#0EA5E9', falta: '#FDBA74' };
  const TENDENCIA = { line: VIVO.violeta, th: { 50: VIVO.ambar, 70: VIVO.cielo, 90: VIVO.verde } };
  const AV = [VIVO.azul, VIVO.violeta, VIVO.rosa, VIVO.naranja, VIVO.verde, VIVO.cielo, VIVO.ambar];
  const avColor = id => AV[[...String(id)].reduce((s, c) => s + c.charCodeAt(0), 0) % AV.length];
  const iniciales = n => String(n || '').trim().split(/\s+/).slice(0, 2).map(p => p[0] || '').join('').toUpperCase() || '?';

  /* fotos de perfil y portada (por agente, en este navegador) */
  const IMG = id => { try { return JSON.parse(localStorage.getItem('dip-img-' + id)) || {}; } catch (e) { return {}; } };
  const setImg = (id, o) => { try { localStorage.setItem('dip-img-' + id, JSON.stringify(o)); } catch (e) { alert('No hay espacio en este navegador para guardar la imagen. Prueba con una más pequeña.'); } };
  function leerImg(file, maxW, cb) {
    const r = new FileReader();
    r.onload = () => { const im = new Image(); im.onload = () => {
      const k = Math.min(1, maxW / im.width), c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); cb(c.toDataURL('image/jpeg', .85));
    }; im.src = r.result; };
    r.readAsDataURL(file);
  }

  function datos(a) {
    const m = me.enrich(a.m, 'bono', 0), s = cu.st(a.c, cu.CUR), v = AG.vstats(a), z = cu.personStats(a.c);
    const bono = a.m.bono || 0, day = Math.min(me.D.dias_mes, Math.max(1, me.S.day, new Date().getDate())), rest = Math.max(0, me.D.dias_mes - day);
    const mesIni = new Date().toISOString().slice(0, 7), vacMes = a.days.filter(d => d > new Date().toISOString().slice(0, 10) && d.startsWith(mesIni)).length;
    const faltan = Math.max(0, bono - m.nov), dias = Math.max(rest - vacMes, 0), u = rest >= 7 ? 7 : 1;   // si queda menos de una semana, el ritmo se da por día
    return { a, m, s, v, z, bono, day, rest, vacMes, faltan, u, un: u === 7 ? 'semana' : 'día', need: dias > 0 ? faltan / (dias / u) : faltan, rate: m.nov / (day / u), mesIni };
  }
  function recs(d) {
    const { m, s, v, bono, faltan, need, rate, vacMes, un } = d, o = [];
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
  function logros(d) {
    const { m, v, bono, faltan, z } = d, h = m.v ? m.v.slice(-6).filter(x => x != null) : [], ok = bono ? h.filter(x => x >= bono).length : 0;
    return [
      ['🏆', 'Meta bono cumplida', !!bono && !faltan],
      ['⭐', 'Llegué a Q4', z.q4 > 0],
      ['🔥', 'Metas en 2+ meses', ok >= 2],
      ['🚀', 'Mejor mes del historial', !!m.best && m.nov > 0 && m.nov >= m.best]
    ];
  }
  const LAPS = { 1: 'menos de 30 días laborando', 2: 'de 30 a 60 días laborando', 3: 'de 60 a 90 días laborando', 4: 'más de 90 días laborando' };
  const lapN = lap => { const n = (String(lap || '').match(/\d/) || [])[0]; return LAPS[n] ? n : ''; };
  const lapTxt = lap => lapN(lap) ? ` <span class="sn-lapx">· ${LAPS[lapN(lap)]}</span>` : '';
  const rangeTxt = r => r[0] === r[1] ? fd(r[0]) : `${fd(r[0])} al ${fd(r[1])}`;

  function vacHTML(v) {
    const T = DATA_VACACIONES, ref = new Date().toISOString().slice(0, 10);
    const pe = T.periodos.map(p => ({ e: p.etq, n: p.meses.reduce((s, m) => s + (v.byM[m - 1] || 0), 0) }));
    const mx = Math.max(1, ...pe.map(p => p.n));
    const tip = Object.entries(v.byT).filter(([, n]) => n > 0).map(([k, n]) => `<span class="sn-tip"><b>${n}</b> ${E(T.tipos[k] || (k === 'SIN' ? 'Sin clasificar' : k))}</span>`).join('') || '<span class="hint">Sin tipos registrados</span>';
    const est = r => r[1] < ref ? ['Tomada', 'ok'] : r[0] > ref ? ['Por venir', 'b'] : ['En curso', 'r'];
    const rg = (v.rg || []).map(r => { const [t, c] = est(r); return `<li><span>${E(rangeTxt(r))}</span><span class="pl ${c}">${t}</span></li>`; }).join('');
    return `<div class="sn-vs">
  <div><span>Días marcados ${T.anio}</span><b>${v.total}</b></div>
  <div><span>Ya tomados</span><b>${v.done}</b></div>
  <div><span>Por venir</span><b>${v.up}</b></div>
  <div><span>No autorizados</span><b>${v.byT.NOA || 0}</b></div>
</div>
<h3>Días por periodo</h3>
<div class="sn-bars">${pe.map(p => `<div><span>${E(p.e)}</span><i><u style="width:${p.n / mx * 100}%"></u></i><b>${p.n}</b></div>`).join('')}</div>
<h3>Tipos de ausencia</h3>
<div class="sn-tips">${tip}</div>
<h3>Periodos de ausencia</h3>
${rg ? `<ul class="sn-rg">${rg}</ul>` : '<p class="hint">Sin ausencias registradas.</p>'}`;
  }

  function render() {
    const a = R.find(x => x.id === S.id); if (!a) { g('hero').innerHTML = '<p class="emp">No hay agentes activos.</p>'; return; }
    try { if (!SOLO) localStorage.setItem('dip-perfil', a.id); } catch (e) { /* sin almacenamiento */ }
    const d = datos(a), { m, s, v, bono } = d, pct = bono ? m.nov / bono : null, mes = me.MA.toLowerCase();
    const L = logros(d), ganados = L.filter(x => x[2]).length, im = IMG(a.id);

    g('hero').innerHTML = `<div class="sn-cover" style="${im.c ? `background-image:url(${im.c})` : ''}">
  <label class="sn-edit sn-edit-c">📷 Cambiar portada<input type="file" accept="image/*" data-img="c" hidden></label>
  ${im.c ? '<button type="button" class="sn-x" data-rm="c" title="Quitar portada">✕ Quitar</button>' : ''}
</div>
<div class="sn-hd">
  <div class="sn-av" style="background:${avColor(a.id)}${im.p ? `;background-image:url(${im.p})` : ''}">
    ${im.p ? '' : E(iniciales(a.name))}
    <label class="sn-edit sn-edit-p" title="Cambiar foto de perfil">📷<input type="file" accept="image/*" data-img="p" hidden></label>
  </div>
  <div class="sn-who">
    <h2>${E(a.name)}</h2>
    <p class="sn-role">${E(a.lap || '—')}${lapTxt(a.lap)}</p>
    <p class="sn-role">Equipo ${E(a.sup || '—')}</p>
    <p class="sn-role">Coordinador ${E(a.coord || '—')}</p>
  </div>
</div>`;
    g('hero').querySelectorAll('input[type=file]').forEach(inp => inp.onchange = () => {
      const fl = inp.files[0]; if (!fl) return;
      leerImg(fl, inp.dataset.img === 'c' ? 1400 : 600, url => { const o = IMG(a.id); o[inp.dataset.img] = url; setImg(a.id, o); render(); });
    });
    g('hero').querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { const o = IMG(a.id); delete o[b.dataset.rm]; setImg(a.id, o); render(); });

    g('kp').innerHTML = [
      [`Ventas de ${mes}`, f(m.nov), bono ? `Meta bono ${f(bono)} · te faltan ${f(d.faltan)}` : 'Sin meta bono'],
      [`Cuartil · semana ${cu.CW + 1}`, s ? cu.qb(s.q) : '—', s ? `${s.v} de ${s.meta} ventas · ${cu.pc(s.a)}` : 'Sin datos'],
      [`Ventas de ${me.MP.toLowerCase()}`, f(m.last), ''],
      ['Mi mejor mes', f(m.best), '']
    ].map(([t, b, c]) => `<div><span>${t}</span><b>${b}</b><small>${c}</small></div>`).join('');

    g('about').innerHTML = `<h2 class="sn-h">Acerca de mí</h2>
<ul class="sn-info">
  <li><span>Nómina</span><b>${E(a.id)}</b></li>
  <li><span>Equipo</span><b>${E(a.sup || '—')}</b></li>
  <li><span>LAP</span><b>${E(a.lap || '—')}</b></li>
  ${a.coord ? `<li><span>Coordinador</span><b>${E(a.coord)}</b></li>` : ''}
  <li><span>Próxima ausencia</span><b>${v.nr ? E(rangeTxt(v.nr)) : 'Ninguna'}</b></li>
</ul>
${lapN(a.lap) ? `<p class="hint sn-lapleg">LAP ${lapN(a.lap)}: ${LAPS[lapN(a.lap)]}.</p>` : ''}
<h2 class="sn-h" style="margin-top:18px">Logros <small class="sn-cnt">${ganados} de ${L.length}</small></h2>
<div class="sn-badges">${L.map(([ic, t, ok]) => `<div class="sn-bd ${ok ? 'on' : ''}" title="${E(t)}"><i>${ic}</i><span>${E(t)}</span></div>`).join('')}</div>`;

    g('goal').innerHTML = bono ? `<div class="gz"><div class="gg"><canvas id="pf-c0"></canvas><b>${me.pc(pct)}<small>de tu meta</small></b></div><div><div class="pgb"><i style="width:${Math.min(100, pct * 100)}%"></i><u style="left:${Math.min(99, d.day / me.D.dias_mes * 100)}%" title="Avance esperado hoy"></u></div>
<p class="hint" style="margin:6px 0 0">La marca vertical es dónde deberías ir hoy (día ${d.day} de ${me.D.dias_mes}) para llegar a la meta al ritmo parejo.</p>
<div class="chips pfc"><div><span>Faltan</span><b>${f(d.faltan)}</b></div><div><span>Días restantes</span><b>${d.rest}</b></div><div><span>Necesitas por ${d.un}</span><b>${f(d.need)}</b></div></div></div></div>` : '<p class="hint">Sin meta bono.</p>';
    if (bono) chart('pf-c0', { type: 'doughnut', data: { labels: ['Vendido', 'Falta'], datasets: [{ data: [Math.min(m.nov, bono), d.faltan], backgroundColor: [pct >= 1 ? VIVO.verde : VIVO.azul, VIVO.falta], borderWidth: 0, borderRadius: 8, spacing: 3 }] }, options: { cutout: '78%', plugins: { legend: { display: false } } } });

    const w = a.c.m[cu.CUR];
    if (w) { const n = s ? s.i + 1 : 0, ix = [...Array(n)].map((_, i) => i);
      chart('pf-c1', { type: 'line', data: { labels: ix.map(i => 'Sem ' + (i + 1)), datasets: [{ label: 'Mis ventas acumuladas', data: ix.map(i => w.w[i][1]), borderColor: VIVO.azul, backgroundColor: VIVO.azul + '26', pointBackgroundColor: VIVO.azul, fill: true, borderWidth: 3, pointRadius: 5, tension: .35 }, { label: 'Meta Q acumulada', data: ix.map(i => w.w[i][0]), borderColor: VIVO.naranja, borderDash: [6, 4], borderWidth: 2, pointRadius: 0 }] }, options: { scales: { y: { beginAtZero: true } } } }); }
    const hv = (m.v || []).slice(-6), hl = (me.LB || []).slice(-6);
    chart('pf-c2', { type: 'bar', data: { labels: hl, datasets: [{ label: 'Ventas', data: hv, borderRadius: 8, backgroundColor: hv.map(x => x != null && bono && x >= bono ? VIVO.verde : VIVO.violeta) }, ...(bono ? [{ type: 'line', label: 'Meta bono', data: hv.map(() => bono), borderColor: VIVO.rosa, borderDash: [6, 4], borderWidth: 2, pointRadius: 0 }] : [])] }, options: { scales: { y: { beginAtZero: true } } } });
    cu.trendChart('pf-c3', d.z.ss, TENDENCIA);

    g('rec').innerHTML = recs(d).map(([i, t, x, c]) => `<article class="sn-post ${c}"><div class="sn-pav">${i}</div><div class="sn-pb"><div class="sn-pm"><b>${E(t)}</b><span>Para ti · hoy</span></div><p>${E(x)}</p></div></article>`).join('');
    Seg.render(g('seg'), a, { v: m.nov, p: pct, q: s && s.q });
    g('ref').innerHTML = [`¿Qué hice distinto en ${m.bi != null && me.LB && me.LB[m.bi] ? String(me.LB[m.bi]).toLowerCase() : 'mi mejor mes'}, cuando tuve mi mejor resultado (${f(m.best)})? ¿Puedo repetirlo?`,
      'De mis ventas de la semana, ¿cuáles vinieron de seguimiento y cuáles de prospectos nuevos? ¿Dónde pierdo más oportunidades?',
      '¿Qué acción concreta haré esta semana para vender más de lo que llevo hasta hoy? ¿A quién le doy seguimiento primero?'].map(x => `<li>${E(x)}</li>`).join('');
    g('vac').innerHTML = vacHTML(v);

    AG.ficha(a.id, g('ficha'));   // la misma ficha de Agentes activos, dentro de la página
  }
  function setup() {
    document.querySelectorAll('.sn-tab').forEach(b => b.onclick = () => { const t = document.getElementById(b.dataset.go); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    g('sel').innerHTML = R.map(a => { const n = Seg.unread(a.id); return `<option value="${E(a.id)}">${n ? '● ' + n + ' nuevo(s) · ' : ''}${E(a.name)} · ${E(a.id)}</option>`; }).join('');
    if (SOLO) { g('sel').closest('.flt').hidden = true; g('cab').hidden = true; }   // el agente no ve el encabezado ni el selector
    g('sel').value = S.id; g('sel').addEventListener('input', e => { S.id = e.target.value; render(); });
  }
  setup();
  return { render };
})();
