/* Página "Crear usuarios": solo para la cuenta de administrador.
   El sitio es estático y no puede escribir archivos. Esta página prepara las líneas exactas para
   source/usuarios/PERSONAL.csv (alta, edición, baja, reactivación y contraseñas). Los cambios se acumulan
   en "Cambios pendientes"; se pegan en PERSONAL.csv y al final se corre ACTUALIZAR_DATOS.
   Las contraseñas en claro no se listan: solo aparecen al preparar un cambio. */
window.Usuarios = (() => {
  if (!window.AUTH || !AUTH.can('usuarios')) return { render() {} };
  const { E } = UI;
  const g = id => document.getElementById('us-' + id);
  const ROLES_ALTA = [['agente', 'Agente'], ['supervisor', 'Supervisor'], ['coordinador', 'Coordinador'], ['gerente', 'Gerente'], ['director', 'Director'], ['admin', 'Administrador']];
  const ROLES = [['supervisor', 'Supervisor'], ['coordinador', 'Coordinador'], ['gerente', 'Gerente'], ['director', 'Director'], ['admin', 'Administrador']];
  const LETRA = { agente: 'a', supervisor: 's', coordinador: 'c', gerente: 'g', director: 'd', admin: 'x' };   // rol del CSV -> letra del sistema
  const ROLCSV = { a: 'agente', s: 'supervisor', c: 'coordinador', g: 'gerente', d: 'director', x: 'admin' };
  const ETQ = { a: 'Agente', s: 'Supervisor', c: 'Coordinador', g: 'Gerente', d: 'Director', x: 'Administrador' };
  const ORDEN = { x: 0, d: 1, g: 2, c: 3, s: 4, a: 5 };
  const KEY = 'dip-us-pend';
  const limpia = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  // misma regla que scripts/build_usuarios.py: APELLIDO1 APELLIDO2 NOMBRE1 -> nombre1 + apellido1
  const base = n => { const t = String(n || '').trim().split(/\s+/); if (t.length <= 1) return limpia(n); if (t.length === 2) return limpia(t[1] + t[0]); return limpia(t[2] + t[0]); };
  const nueva = n => base(n) + String(100 + Math.floor(Math.random() * 900));
  const campo = c => /[",\n]/.test(String(c)) ? '"' + String(c).replace(/"/g, '""') + '"' : String(c);
  const linea = (...c) => c.map(campo).join(',');
  const yo = () => (AUTH.user || {}).u;
  const buscar = correo => DATA_USUARIOS.u.find(u => u.u === String(correo || '').trim().toLowerCase());

  /* ---------- cambios pendientes (se guardan en esta pestaña) ---------- */
  let pend = [];
  try { pend = JSON.parse(sessionStorage.getItem(KEY)) || []; } catch (e) { pend = []; }
  const guarda = () => { try { sessionStorage.setItem(KEY, JSON.stringify(pend)); } catch (e) { /* sin almacenamiento */ } };
  const pendDe = k => pend.find(p => p.k === k);
  // forma de un usuario: k = clave, ant = correo original, nuevo = alta pendiente
  const base0 = u => ({ k: 'u:' + u.u, ant: u.u, nuevo: false, n: u.n, c: u.u, r: u.r === 'a' ? 'agente' : ROLCSV[u.r], nom: u.id || '', act: !u.b, pw: '' });
  const vista = u => Object.assign(base0(u), pendDe('u:' + u.u) || {});
  const todas = () => DATA_USUARIOS.u.map(vista).concat(pend.filter(p => p.nuevo));
  const fila = p => p.r === 'agente' && !p.nuevo
    ? linea('', '', 'agente', p.pw || '', p.nom || '', p.act ? 'si' : 'no')
    : linea(p.n, p.c, p.r, p.pw || '', p.nom || '', p.act ? 'si' : 'no');
  function cambios(p) {
    if (p.nuevo) return ['alta'];
    const b = DATA_USUARIOS.u.find(u => u.u === p.ant); if (!b) return [];
    const v0 = base0(b), o = [];
    if (p.n !== v0.n) o.push('nombre');
    if (p.c !== v0.c) o.push('correo');
    if (p.r !== v0.r) o.push('rol');
    if ((p.nom || '') !== (v0.nom || '')) o.push('nómina');
    if (p.act !== v0.act) o.push(p.act ? 'reactivar' : 'dar de baja');
    if (p.pw) o.push('contraseña');
    return o;
  }
  function pon(p) {
    const i = pend.findIndex(x => x.k === p.k);
    if (!p.nuevo && !cambios(p).length) { if (i >= 0) pend.splice(i, 1); }   // sin diferencias: no hace falta
    else if (i >= 0) pend[i] = p; else pend.push(p);
    guarda();
  }

  /* ---------- lista de todos los usuarios ---------- */
  function pintaTabla() {
    const q = (g('q').value || '').trim().toLowerCase(), rol = g('rol').value;
    const lista = todas()
      .filter(p => (!rol || LETRA[p.r] === rol) && (!q || (p.n + ' ' + p.c + ' ' + (p.nom || '')).toLowerCase().includes(q)))
      .sort((a, b) => (ORDEN[LETRA[a.r]] - ORDEN[LETRA[b.r]]) || a.n.localeCompare(b.n));
    g('cnt').textContent = `${lista.length} de ${DATA_USUARIOS.u.length + pend.filter(p => p.nuevo).length} usuarios`;
    g('tb').innerHTML = lista.map(p => {
      const L = LETRA[p.r], propio = p.c === yo();
      const est = p.nuevo ? '<span class="pl b">Pendiente de aplicar</span>'
        : `<span class="pl ${p.act ? 'ok' : 'r'}">${p.act ? 'Activo' : 'De baja'}</span>${pendDe(p.k) ? ' <span class="pl n">cambio pendiente</span>' : ''}`;
      return `<tr class="${p.act ? '' : 'us-off'}">
      <td>${E(p.n)}</td><td class="us-mail">${E(p.c)}</td>
      <td><span class="pl ${L === 'a' ? 'n' : L === 'd' ? 'b' : 'ok'}">${E(ETQ[L])}</span></td>
      <td class="n">${E(p.nom || '—')}</td><td>${est}</td>
      <td class="us-acc"><button type="button" class="theme" data-a="ed" data-k="${E(p.k)}">Editar</button>
        <button type="button" class="theme" data-a="pw" data-k="${E(p.k)}">Contraseña</button>
        <button type="button" class="theme" data-a="est" data-k="${E(p.k)}" ${propio && p.act ? 'disabled title="No puedes darte de baja a ti mismo"' : ''}>${p.act ? 'Dar de baja' : 'Reactivar'}</button></td>
    </tr>`;
    }).join('') || '<tr><td colspan="6" class="emp">Sin resultados</td></tr>';
  }
  function pintaLista() {
    g('p-list').innerHTML = `<div class="us-lh"><h2>Todos los usuarios</h2><div class="us-fl">
  <select id="us-rol" aria-label="Filtrar por rol"><option value="">Todos los roles</option><option value="a">Agentes</option><option value="s">Supervisores</option><option value="c">Coordinadores</option><option value="g">Gerentes</option><option value="d">Directores</option><option value="x">Administradores</option></select>
  <input id="us-q" type="search" placeholder="Buscar nombre, correo o nómina"></div></div>
<p class="hint" id="us-cnt"></p>
<div class="tw"><table class="us-t"><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th class="n">Nómina</th><th>Estado</th><th></th></tr></thead><tbody id="us-tb"></tbody></table></div>
<p class="hint">Los agentes existentes vienen de Metas: su nombre, correo y nómina se cambian allá. Aquí puedes darlos de baja o cambiarles la contraseña. Para un agente nuevo elige Agente en Rol. Dar de baja no borra la cuenta: se puede reactivar.</p>`;
    g('q').oninput = pintaTabla;
    g('rol').onchange = pintaTabla;
    g('tb').onclick = e => {
      const b = e.target.closest('button[data-a]'); if (!b || b.disabled) return;
      const p = todas().find(x => x.k === b.dataset.k); if (!p) return;
      if (b.dataset.a === 'ed') abreEditar(p, false);
      if (b.dataset.a === 'pw') abreEditar(p, true);
      if (b.dataset.a === 'est') cambiaEstado(p);
    };
  }

  /* ---------- formulario: alta o edición ---------- */
  let modo = 'crear', actual = null, pwNueva = '';
  const aviso = t => { const m = g('msg'); m.textContent = t; m.hidden = !t; };
  function pintaForm() {
    g('p-form').innerHTML = `<div class="us-fh"><h2 id="us-ft"></h2><button type="button" class="theme" id="us-cancel" hidden>Cancelar</button></div>
<p class="hint" id="us-fh"></p>
<form id="us-form" class="us-form" autocomplete="off">
  <label>Nombre completo<input id="us-n" placeholder="JUAREZ MARTINEZ PAOLA"></label>
  <label>Correo institucional<input id="us-c" type="email" placeholder="nombre@utel.edu.mx"></label>
  <label>Rol<select id="us-r"></select></label>
  <label>Nómina<input id="us-nom" placeholder="opcional"></label>
  <label>Estado<select id="us-act"><option value="si">Activo</option><option value="no">De baja</option></select></label>
  <label class="us-full">Contraseña<span class="us-pw"><input id="us-p" readonly><button type="button" class="theme" id="us-gen">Generar nueva</button></span></label>
  <p class="us-err" id="us-msg" hidden></p>
  <div class="us-full"><button type="submit" class="theme" id="us-go">Preparar cambios</button></div>
</form>
<div id="us-out"></div>`;
    g('n').addEventListener('change', () => { if (modo === 'crear' && base(g('n').value)) g('p').value = nueva(g('n').value); });
    g('gen').onclick = () => { pwNueva = nueva(modo === 'crear' ? g('n').value : actual.n); g('p').value = pwNueva; };
    g('r').onchange = () => { g('nom').placeholder = g('r').value === 'agente' ? 'obligatoria para agentes' : 'opcional'; };
    g('cancel').onclick = () => abreCrear();
    g('form').onsubmit = e => { e.preventDefault(); guardar(); };
    g('out').onclick = e => {
      const b = e.target.closest('.us-cp'); if (b) {
        const t = b.closest('.us-blk').querySelector('textarea'); t.select();
        (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).catch(() => document.execCommand('copy'));
        b.textContent = '¡Copiado!';
      }
      if (e.target.closest('#us-clr')) { pend = []; guarda(); pintaTabla(); salida(); }
    };
  }
  function llenaRoles(opciones) { g('r').innerHTML = opciones.map(([k, t]) => `<option value="${k}">${t}</option>`).join(''); }
  function abreCrear() {
    modo = 'crear'; actual = null; pwNueva = '';
    g('ft').textContent = 'Dar de alta a un usuario';
    g('fh').textContent = 'Escribe el nombre como viene en Metas (APELLIDO1 APELLIDO2 NOMBRE). La contraseña se propone sola; puedes generar otra. Para un agente la nómina es obligatoria y, para que vea sus datos, también debe estar en Metas.';
    llenaRoles(ROLES_ALTA);
    g('n').value = ''; g('c').value = ''; g('r').value = 'agente'; g('nom').value = ''; g('act').value = 'si'; g('nom').placeholder = 'obligatoria para agentes';
    ['n', 'c', 'r', 'nom', 'act'].forEach(k => { g(k).disabled = false; g(k).readOnly = false; });
    g('p').value = ''; g('p').placeholder = ''; g('gen').hidden = false;
    g('go').textContent = 'Preparar alta'; g('cancel').hidden = true; aviso('');
  }
  function abreEditar(p, soloPw) {
    modo = 'editar'; actual = p; pwNueva = '';
    const agente = p.r === 'agente';
    g('ft').textContent = (agente ? 'Agente: ' : 'Editar: ') + p.n;
    g('fh').textContent = agente
      ? 'Nombre, correo y nómina del agente vienen de Metas: se cambian allá. Aquí puedes darlo de baja o cambiar su contraseña.'
      : 'Cambia lo que necesites y prepara los cambios. Si cambias el nombre de un supervisor, cámbialo también en Metas (columna SUPERVISOR), o sus agentes dejarán de verse en su equipo.';
    llenaRoles(agente ? [['agente', 'Agente']] : ROLES);
    g('n').value = p.n; g('c').value = p.c; g('r').value = agente ? 'agente' : p.r; g('nom').value = p.nom || ''; g('act').value = p.act ? 'si' : 'no';
    g('n').readOnly = agente; g('c').readOnly = agente; g('nom').readOnly = agente;
    g('r').disabled = agente; g('act').disabled = p.c === yo();
    g('p').placeholder = 'Se conserva la actual';
    if (soloPw) { pwNueva = nueva(p.n); }
    g('p').value = pwNueva || p.pw || '';
    g('gen').hidden = false;
    g('go').textContent = 'Preparar cambios'; g('cancel').hidden = false; aviso('');
    if (soloPw) g('fh').textContent = 'Se generó una contraseña nueva. Prepara el cambio y entrégala en persona.';
    g('form').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function guardar() {
    aviso('');
    const edita = modo === 'editar', agente = edita && actual.r === 'agente';
    const n = agente ? actual.n : g('n').value.trim().replace(/\s+/g, ' ');
    const c = agente ? actual.c : g('c').value.trim().toLowerCase();
    const r = agente ? 'agente' : g('r').value;
    const nom = agente ? (actual.nom || '') : g('nom').value.trim();
    const act = g('act').value === 'si';
    if (n.split(' ').length < 2) return aviso('Escribe nombre y apellidos (ej. JUAREZ MARTINEZ PAOLA).');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) return aviso('Escribe un correo válido.');
    if (r === 'agente' && !nom) return aviso('Para un agente escribe su nómina.');
    if (r === 'agente' && (!edita || actual.nuevo) && DATA_USUARIOS.u.some(u => u.r === 'a' && String(u.id) === nom)) return aviso('Esa nómina ya tiene acceso. Búscala en la lista y edítala.');
    const origen = edita && !actual.nuevo ? actual.ant : null;   // correo con el que existe hoy
    if (DATA_USUARIOS.u.some(u => u.u === c && u.u !== origen)) return aviso('Ese correo ya tiene acceso. Búscalo en la lista y edítalo.');
    const k = edita ? actual.k : 'n:' + c;
    if (pend.some(p => p.c === c && p.k !== k)) return aviso('Ese correo ya está en otro cambio pendiente.');
    let pw = edita ? (pwNueva || actual.pw || '') : g('p').value;
    if (!edita && !pw) return aviso('Escribe el nombre para proponer la contraseña.');
    if (!pw && origen !== c) pw = nueva(n);   // correo nuevo sin contraseña: se genera una
    const item = { k, ant: edita && !actual.nuevo ? actual.ant : '', nuevo: edita ? !!actual.nuevo : true, n, c, r, nom, act, pw };
    if (!item.nuevo && !cambios(item).length) return aviso('No hay cambios que preparar.');
    pon(item);
    abreCrear();
    pintaTabla(); salida();
  }
  function cambiaEstado(p) {
    if (p.act && p.c === yo()) return;
    if (p.act && !confirm(`¿Dar de baja a ${p.n}? No podrá entrar al sitio cuando apliques los cambios.`)) return;
    pon(Object.assign({}, p, { act: !p.act }));
    pintaTabla(); salida();
  }

  /* ---------- salida: líneas para PERSONAL.csv ---------- */
  function salida() {
    const out = g('out');
    if (!pend.length) { out.innerHTML = '<p class="hint">No hay cambios pendientes. Da de alta, edita, da de baja o cambia una contraseña y aparecerá aquí.</p>'; return; }
    const txt = pend.map(fila).join('\n');
    const lista = pend.map(p => {
      const c = cambios(p).join(', ') || 'sin cambios';
      const mueve = !p.nuevo && p.ant !== p.c ? ` Si cambió el correo, borra la fila de <b>${E(p.ant)}</b>.` : '';
      return `<li><b>${E(p.n)}</b> · ${E(c)}${p.pw ? ` · contraseña: <span class="us-clave">${E(p.pw)}</span>` : ''}${mueve}</li>`;
    }).join('');
    out.innerHTML = `<div class="us-ok">
  <p><b>${pend.length} cambio(s) pendiente(s).</b> Para aplicarlos: pega estas líneas en <code>source/usuarios/PERSONAL.csv</code>, reemplazando la fila del mismo correo o nómina (o agregándolas si son nuevas), guarda el archivo y corre <code>ACTUALIZAR_DATOS</code>.</p>
  <ul class="us-pl">${lista}</ul>
  <div class="us-blk"><textarea readonly rows="${Math.min(8, pend.length)}">${E(txt)}</textarea>
    <div class="us-bts"><button type="button" class="theme us-cp">Copiar líneas</button><button type="button" class="theme" id="us-clr">Limpiar pendientes</button></div></div>
  <p class="hint">Las contraseñas solo se muestran aquí, al preparar el cambio. Entrégalas en persona y no subas PERSONAL.csv ni CREDENCIALES.csv al hosting.</p>
</div>`;
  }

  /* ---------- inicio ---------- */
  let listo = false;
  function render() {
    if (!listo) { pintaForm(); pintaLista(); abreCrear(); listo = true; }
    pintaTabla(); salida();
  }
  return { render };
})();
