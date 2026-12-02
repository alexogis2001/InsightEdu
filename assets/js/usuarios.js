/* Página "Crear usuarios": solo para la cuenta de administrador.
   El sitio es estático y no puede escribir archivos. Aquí se genera el texto exacto que hay que pegar en
   source/usuarios/PERSONAL.csv (personal) o en source/usuarios/CREDENCIALES.csv (contraseñas); después se corre ACTUALIZAR_DATOS.
   Las contraseñas en claro NO se muestran aquí: el sitio solo guarda su versión cifrada. */
window.Usuarios = (() => {
  if (!window.AUTH || !AUTH.can('usuarios')) return { render() {} };
  const { E } = UI;
  const g = id => document.getElementById('us-' + id);
  const ROLES = [['gerente', 'Gerente'], ['director', 'Director'], ['coordinador', 'Coordinador'], ['supervisor', 'Supervisor'], ['admin', 'Administrador']];
  const CLAVE = { s: 'supervisor', c: 'coordinador', g: 'gerente', d: 'director', x: 'admin', a: 'agente' };   // letra del sistema -> rol en los CSV
  const ETQ = { s: 'Supervisor', c: 'Coordinador', g: 'Gerente', d: 'Director', x: 'Administrador', a: 'Agente' };
  const ORDEN = { x: 0, d: 1, g: 2, c: 3, s: 4, a: 5 };
  const limpia = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  // misma regla que scripts/build_usuarios.py: APELLIDO1 APELLIDO2 NOMBRE1 -> nombre1 + apellido1
  const base = n => { const t = String(n || '').trim().split(/\s+/); if (t.length <= 1) return limpia(n); if (t.length === 2) return limpia(t[1] + t[0]); return limpia(t[2] + t[0]); };
  const nueva = n => base(n) + String(100 + Math.floor(Math.random() * 900));
  const campo = c => /[",\n]/.test(String(c)) ? '"' + String(c).replace(/"/g, '""') + '"' : String(c);
  const linea = (...c) => c.map(campo).join(',');
  const todos = () => DATA_USUARIOS.u.slice().sort((a, b) => (ORDEN[a.r] - ORDEN[b.r]) || a.n.localeCompare(b.n));
  const buscar = correo => DATA_USUARIOS.u.find(u => u.u === String(correo || '').trim().toLowerCase());

  let modo = 'crear', actual = null;

  /* ---------- lista de todos los usuarios ---------- */
  function pintaTabla() {
    const q = (g('q').value || '').trim().toLowerCase();
    const filas = todos().filter(u => !q || (u.n + ' ' + u.u + ' ' + (u.id || '')).toLowerCase().includes(q));
    g('cnt').textContent = `${filas.length} de ${DATA_USUARIOS.u.length} usuarios`;
    g('tb').innerHTML = filas.map(u => `<tr>
      <td>${E(u.n)}</td><td class="us-mail">${E(u.u)}</td>
      <td><span class="pl ${u.r === 'a' ? 'n' : u.r === 'd' ? 'b' : 'ok'}">${E(ETQ[u.r] || u.r)}</span></td>
      <td class="n">${E(u.id || '—')}</td>
      <td class="n us-pwc">••••••••</td>
      <td class="us-acc"><button type="button" class="theme" data-ed="${E(u.u)}">${u.r === 'a' ? 'Ver' : 'Editar'}</button> <button type="button" class="theme" data-rs="${E(u.u)}">Nueva contraseña</button></td>
    </tr>`).join('') || '<tr><td colspan="6" class="emp">Sin resultados</td></tr>';
  }
  function pintaLista() {
    g('p-list').innerHTML = `<div class="us-lh"><h2>Todos los usuarios</h2><input id="us-q" type="search" placeholder="Buscar nombre o correo"></div>
<p class="hint" id="us-cnt"></p>
<div class="tw"><table class="us-t"><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th class="n">Nómina</th><th class="n">Contraseña</th><th></th></tr></thead><tbody id="us-tb"></tbody></table></div>
<p class="hint">Las contraseñas no se muestran en la página: el sitio solo guarda su versión cifrada. Las contraseñas en claro están en <code>source/usuarios/CREDENCIALES.csv</code>, en tu computadora (no lo subas al hosting).</p>`;
    g('q').oninput = pintaTabla;
    g('tb').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.ed) editar(buscar(b.dataset.ed));
      if (b.dataset.rs) resetPw(buscar(b.dataset.rs));
    };
    pintaTabla();
  }

  /* ---------- formulario: crear o editar ---------- */
  function pintaForm() {
    g('p-form').innerHTML = `<div class="us-fh"><h2 id="us-ft"></h2><button type="button" class="theme" id="us-cancel" hidden>Cancelar</button></div>
<p class="hint" id="us-fh"></p>
<form id="us-form" class="us-form" autocomplete="off">
  <label>Nombre completo<input id="us-n" placeholder="AGUILAR PARRALES DENNYS" required></label>
  <label>Correo institucional<input id="us-c" type="email" placeholder="nombre@utel.edu.mx" required></label>
  <label>Rol<select id="us-r">${ROLES.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
  <label class="us-full" id="us-pwl">Contraseña propuesta<span class="us-pw"><input id="us-p" readonly><button type="button" class="theme" id="us-gen">Generar otra</button></span></label>
  <div class="us-full"><button type="submit" class="theme" id="us-go"></button></div>
</form>
<div id="us-out"></div>`;
    g('n').addEventListener('input', () => { if (modo === 'crear') g('p').value = base(g('n').value) ? nueva(g('n').value) : ''; });
    g('gen').onclick = () => { if (base(g('n').value)) g('p').value = nueva(g('n').value); };
    g('cancel').onclick = () => crear();
    g('form').onsubmit = e => { e.preventDefault(); modo === 'crear' ? prepararCrear() : prepararCambios(); };
    g('out').onclick = e => {
      const b = e.target.closest('.us-cp'); if (!b) return;
      const t = b.previousElementSibling; t.select();
      (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).catch(() => document.execCommand('copy'));
      b.textContent = '¡Copiado!';
    };
  }
  function crear() {
    modo = 'crear'; actual = null;
    g('ft').textContent = 'Crear usuario';
    g('fh').textContent = 'Escribe el nombre como viene en Metas (APELLIDO1 APELLIDO2 NOMBRE). La contraseña se propone sola; puedes generar otra.';
    g('n').value = ''; g('c').value = ''; g('r').value = 'gerente'; g('r').disabled = false; g('n').disabled = false; g('c').disabled = false;
    g('p').value = ''; g('pwl').hidden = false; g('gen').hidden = false;
    g('go').textContent = 'Preparar usuario'; g('cancel').hidden = true; g('out').innerHTML = '';
  }
  function editar(u) {
    if (!u) return;
    modo = 'editar'; actual = u;
    const agente = u.r === 'a';
    g('ft').textContent = (agente ? 'Agente: ' : 'Editar: ') + u.n;
    g('fh').textContent = agente
      ? 'Los datos de los agentes vienen de la hoja de Metas. Aquí solo puedes cambiar su contraseña.'
      : 'Cambia lo que necesites y genera la línea para PERSONAL.csv. La contraseña no cambia, salvo que pidas una nueva.';
    g('n').value = u.n; g('c').value = u.u; g('r').value = ROLES.some(([k]) => k === CLAVE[u.r]) ? CLAVE[u.r] : 'gerente';
    g('n').disabled = agente; g('c').disabled = agente; g('r').disabled = agente || u.r === 'x';
    g('pwl').hidden = true; g('gen').hidden = true;
    g('go').textContent = agente ? 'Nueva contraseña' : 'Generar cambios';
    g('cancel').hidden = false; g('out').innerHTML = '';
    g('form').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function resetPw(u) {
    if (!u) return;
    const pw = nueva(u.n);
    salida(`<p><b>Nueva contraseña de ${E(u.n)}:</b> <span class="us-clave">${E(pw)}</span></p>` +
      bloque('CREDENCIALES.csv', linea(u.u, u.n, ETQ[u.r] ? { a: 'agente', s: 'supervisor', c: 'coordinador', g: 'gerente', d: 'director', x: 'admin' }[u.r] : '', pw),
        'Reemplaza la fila de este correo en CREDENCIALES.csv (o agrégala si no existe), guarda y corre ACTUALIZAR_DATOS. Entrégala en persona.'));
    g('form').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- generar líneas ---------- */
  function bloque(archivo, texto, nota) {
    return `<div class="us-blk"><b>${E(archivo)}</b><textarea readonly rows="${Math.min(4, texto.split('\n').length)}">${E(texto)}</textarea><button type="button" class="theme us-cp">Copiar</button><p class="hint">${nota}</p></div>`;
  }
  function salida(html) { g('out').innerHTML = `<div class="us-ok">${html}</div>`; }
  const err = t => { g('out').innerHTML = `<p class="us-err">${E(t)}</p>`; };
  const validos = () => {
    const nombre = g('n').value.trim().replace(/\s+/g, ' '), correo = g('c').value.trim().toLowerCase(), rol = g('r').value;
    if (nombre.split(' ').length < 2) return err('Escribe nombre y apellidos (ej. AGUILAR PARRALES DENNYS).'), null;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return err('Escribe un correo válido.'), null;
    return { nombre, correo, rol };
  };

  function prepararCrear() {
    const v = validos(); if (!v) return;
    const pw = g('p').value;
    if (!pw) return err('Falta la contraseña. Usa "Generar otra".');
    if (buscar(v.correo)) return err(`Ese correo ya tiene acceso (${ETQ[buscar(v.correo).r]}). Búscalo en la lista y edítalo.`);
    salida(`<p><b>Listo.</b> Entrega la contraseña a ${E(v.nombre)} en persona: <span class="us-clave">${E(pw)}</span></p>` +
      bloque('PERSONAL.csv', linea(v.nombre, v.correo, v.rol, pw, ''),
        'Pega esta línea al final de PERSONAL.csv, guarda y corre ACTUALIZAR_DATOS.'));
    pintaTabla();
  }

  function prepararCambios() {
    const v = validos(); if (!v) return;
    const a = actual, cambioCorreo = v.correo !== a.u;
    if (cambioCorreo && buscar(v.correo)) return err('Ese correo ya está en uso por otra cuenta.');
    const bloques = [bloque('PERSONAL.csv', linea(v.nombre, v.correo, a.r === 'x' ? 'admin' : v.rol, '', a.id || ''),
      `Reemplaza la línea de ${a.u} en PERSONAL.csv (sin contraseña: se conserva la actual). Luego corre ACTUALIZAR_DATOS.`)];
    let extra = '';
    if (cambioCorreo) {
      const pw = nueva(v.nombre);
      extra = `<p>Como cambió el correo, la cuenta nueva necesita una contraseña. <span class="us-clave">${E(pw)}</span></p>`;
      bloques.push(bloque('CREDENCIALES.csv', linea(v.correo, v.nombre, ETQ[a.r] ? { s: 'supervisor', c: 'coordinador', g: 'gerente', d: 'director', x: 'admin' }[a.r] || '' : '', pw),
        'Agrega esta fila a CREDENCIALES.csv y corre ACTUALIZAR_DATOS.'));
    }
    salida(`<p><b>Listo.</b> Cambios de ${E(v.nombre)}.</p>${extra}${bloques.join('')}`);
  }

  /* ---------- inicio ---------- */
  let listo = false;
  function render() {
    if (!listo) { pintaForm(); pintaLista(); crear(); listo = true; }
    pintaTabla();
  }
  return { render };
})();
