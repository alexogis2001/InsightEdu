/* Página "Crear usuarios": solo para la cuenta de administrador.
   El sitio es estático y no puede escribir archivos. Aquí se arma la fila lista para pegar en
   source/usuarios/PERSONAL.csv; después se corre ACTUALIZAR_DATOS y el usuario queda creado.
   La contraseña sigue la misma regla de scripts/build_usuarios.py: nombre + primer apellido + 3 números al azar. */
window.Usuarios = (() => {
  if (!window.AUTH || !AUTH.can('usuarios')) return { render() {} };
  const { E } = UI;
  const g = id => document.getElementById('us-' + id);
  const ROLES = [['gerente', 'Gerente'], ['director', 'Director'], ['coordinador', 'Coordinador'], ['supervisor', 'Supervisor'], ['admin', 'Administrador']];
  const ETQ = { s: 'Supervisor', c: 'Coordinador', g: 'Gerente', d: 'Director', x: 'Administrador' };
  const ORDEN = { x: 0, d: 1, g: 2, c: 3, s: 4 };
  const limpia = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const base = n => { const t = String(n || '').trim().split(/\s+/); if (t.length <= 1) return limpia(n); if (t.length === 2) return limpia(t[1] + t[0]); return limpia(t[2] + t[0]); };
  const nueva = n => base(n) + String(100 + Math.floor(Math.random() * 900));
  const campo = c => /[",\n]/.test(String(c)) ? '"' + String(c).replace(/"/g, '""') + '"' : String(c);
  const personal = () => DATA_USUARIOS.u.filter(u => u.r !== 'a').sort((a, b) => (ORDEN[a.r] - ORDEN[b.r]) || a.n.localeCompare(b.n));

  function pintaLista() {
    const p = personal(), agentes = DATA_USUARIOS.u.filter(u => u.r === 'a').length;
    g('p-list').innerHTML = `<h2>Usuarios del personal</h2>
<p class="hint">${p.length} cuentas de personal · ${agentes} agentes (se crean solos desde Metas).</p>
<div class="tw"><table class="us-t"><thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Nómina</th></tr></thead>
<tbody>${p.map(u => `<tr><td>${E(u.n)}</td><td>${E(u.u)}</td><td><span class="pl ${u.r === 'd' ? 'b' : 'n'}">${E(ETQ[u.r] || u.r)}</span></td><td>${E(u.id || '—')}</td></tr>`).join('')}</tbody></table></div>`;
  }

  function pintaForm() {
    g('p-form').innerHTML = `<h2>Crear usuario</h2>
<p class="hint">Escribe el nombre como viene en Metas (APELLIDO1 APELLIDO2 NOMBRE). La contraseña se propone sola; puedes generar otra.</p>
<form id="us-form" class="us-form" autocomplete="off">
  <label>Nombre completo<input id="us-n" placeholder="AGUILAR PARRALES DENNYS" required></label>
  <label>Correo institucional<input id="us-c" type="email" placeholder="nombre@utel.edu.mx" required></label>
  <label>Rol<select id="us-r">${ROLES.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label>
  <label>Nómina (opcional)<input id="us-i" inputmode="numeric" placeholder="643"></label>
  <label class="us-full">Contraseña propuesta<span class="us-pw"><input id="us-p" readonly><button type="button" class="theme" id="us-gen">Generar otra</button></span></label>
  <div class="us-full"><button type="submit" class="theme" id="us-go">Preparar usuario</button></div>
</form>
<div id="us-out"></div>`;
    const n = g('n'), gen = () => { g('p').value = base(n.value) ? nueva(n.value) : ''; };
    n.addEventListener('input', gen);
    g('gen').onclick = () => { if (base(n.value)) g('p').value = nueva(n.value); };
    g('form').onsubmit = e => { e.preventDefault(); prepara(); };
  }

  function prepara() {
    const nombre = g('n').value.trim().replace(/\s+/g, ' '), correo = g('c').value.trim().toLowerCase(), rol = g('r').value, nom = g('i').value.trim(), pw = g('p').value;
    const out = g('out'), err = t => { out.innerHTML = `<p class="us-err">${E(t)}</p>`; };
    if (nombre.split(' ').length < 2) return err('Escribe nombre y apellidos (ej. AGUILAR PARRALES DENNYS).');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return err('Escribe un correo válido.');
    if (!pw) return err('Falta la contraseña. Usa "Generar otra".');
    const existe = DATA_USUARIOS.u.find(u => u.u === correo);
    if (existe) return err(`Ese correo ya tiene acceso (${ETQ[existe.r] || existe.r}). Para cambiar su rol, edita su línea en PERSONAL.csv.`);
    const fila = [nombre, correo, rol, pw, nom].map(campo).join(',');
    out.innerHTML = `<div class="us-ok">
  <p><b>Listo.</b> Entrega esta contraseña a ${E(nombre)} en persona: <b class="us-clave">${E(pw)}</b></p>
  <p>Pega esta línea al final de <code>source/usuarios/PERSONAL.csv</code>, guarda el archivo y corre <code>ACTUALIZAR_DATOS</code>:</p>
  <textarea id="us-row" readonly rows="2">${E(fila)}</textarea>
  <button type="button" class="theme" id="us-copy">Copiar línea</button>
  <p class="hint">Columnas: nombre, correo, rol, contraseña, nómina. Roles: gerente, director, coordinador, supervisor, admin.</p>
</div>`;
    g('copy').onclick = () => { const t = g('row'); t.select(); (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).catch(() => document.execCommand('copy')); g('copy').textContent = '¡Copiado!'; };
  }

  let listo = false;
  function render() {
    if (!listo) { pintaForm(); listo = true; }
    pintaLista();
  }
  return { render };
})();
