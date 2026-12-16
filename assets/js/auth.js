/* Acceso: login por correo y contraseña, y recorte de datos según el rol.
   agente → solo Mi perfil con sus datos · supervisor → todo, solo su equipo · coordinador → todo.
   OJO: es un control del lado del navegador. Los archivos data/*.js siguen existiendo en el sitio; para una protección real
   hay que publicar el sitio detrás de un acceso del servidor (ver GUIA_ACTUALIZACION.md). */
(() => {
  const US = window.DATA_USUARIOS || { n: 1, u: [] }, KEY = 'dip-sesion', HORAS = 10;
  const nm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  /* SHA-256 en JS puro (funciona también abriendo index.html como archivo) */
  const pr = []; for (let n = 2; pr.length < 64; n++) if (pr.every(p => n % p)) pr.push(n);
  const fr = x => Math.floor((x - Math.floor(x)) * 4294967296);
  const K = pr.map(p => fr(Math.cbrt(p))), H0 = pr.slice(0, 8).map(p => fr(Math.sqrt(p)));
  const rr = (x, n) => (x >>> n) | (x << (32 - n));
  function sha(s) {
    const b = new TextEncoder().encode(s), l = b.length, n = ((l + 8) >> 6) + 1, w = new Uint32Array(n * 16), x = new Uint32Array(64);
    for (let i = 0; i < l; i++) w[i >> 2] |= b[i] << (24 - (i % 4) * 8);
    w[l >> 2] |= 0x80 << (24 - (l % 4) * 8); w[n * 16 - 1] = l * 8;
    let H = H0.slice();
    for (let o = 0; o < n * 16; o += 16) {
      for (let i = 0; i < 16; i++) x[i] = w[o + i];
      for (let i = 16; i < 64; i++) x[i] = (x[i - 16] + (rr(x[i - 15], 7) ^ rr(x[i - 15], 18) ^ (x[i - 15] >>> 3)) + x[i - 7] + (rr(x[i - 2], 17) ^ rr(x[i - 2], 19) ^ (x[i - 2] >>> 10))) >>> 0;
      let [a, b2, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + x[i]) >>> 0, t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & b2) ^ (a & c) ^ (b2 & c))) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b2; b2 = a; a = (t1 + t2) >>> 0;
      }
      H = [H[0] + a, H[1] + b2, H[2] + c, H[3] + d, H[4] + e, H[5] + f, H[6] + g, H[7] + h].map(v => v >>> 0);
    }
    return H.map(v => v.toString(16).padStart(8, '0')).join('');
  }
  const cifra = (sal, pw) => { let h = ''; for (let i = 0; i < US.n; i++) h = sha(h + sal + pw); return h; };
  /* sesión (se borra al cerrar la pestaña) */
  let mem = null;
  const leer = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { return mem; } };
  const guardar = v => { mem = v; try { v ? sessionStorage.setItem(KEY, JSON.stringify(v)) : sessionStorage.removeItem(KEY); } catch (e) { /* sin almacenamiento */ } };
  const se = leer(), user = se && Date.now() - se.t < HORAS * 36e5 ? US.u.find(x => x.u === se.u && !x.b) : null;

  function recorta(u) {
    if (u.r !== 'a' && u.r !== 's') return;   // coordinador, gerente y admin ven todo
    const M = DATA_METAS, C = DATA_CUARTILES, V = DATA_VACACIONES;
    const eq = M.metrics[0].agents.filter(a => u.r === 'a' ? a.id === u.id : nm(a.sup) === nm(u.sup));
    const ids = new Set(eq.map(a => a.id)), mails = new Set(eq.map(a => nm(a.correo)));
    M.metrics.forEach(m => { m.agents = m.agents.filter(a => ids.has(a.id)); });
    C.p = C.p.filter(p => mails.has(nm(p.e)));
    V.agentes = V.agentes.filter(a => ids.has(a.nom) || mails.has(nm(a.email)));
    if (u.r === 'a' && window.DATA_INFO) { DATA_INFO.avisos = []; DATA_INFO.resumen = {}; DATA_INFO.archivos = []; }
  }
  function entra(u) {
    recorta(u);
    const todo = u.r !== 'a', permitidas = todo ? ['perfil', 'agentes', 'cuartiles', 'metas'] : ['perfil'];
    if (u.r === 'x') permitidas.push('usuarios');                       // solo el administrador ve Crear usuarios
    else document.getElementById('v-usuarios')?.remove();
    window.AUTH = { user: u, can: v => permitidas.includes(v), first: 'perfil', logout() { guardar(null); location.reload(); } };
    document.body.classList.remove('locked');
    const rol = { a: 'Agente', s: 'Supervisor', c: 'Coordinador', g: 'Gerente', d: 'Director', x: 'Administrador' }[u.r];
    document.querySelectorAll('.tabs button').forEach(b => { if (!AUTH.can(b.dataset.view)) b.remove(); });
    const box = document.createElement('div'); box.className = 'usr';
    box.innerHTML = `<span><b>${u.n.split(' ').slice(0, 3).join(' ').toLowerCase().replace(/(^| )\S/g, c => c.toUpperCase())}</b><small>${rol}</small></span><button class="theme" id="out" type="button">Cerrar sesión</button>`;
    const top = document.querySelector('.top'); top.insertBefore(box, document.getElementById('theme'));
    document.getElementById('out').onclick = AUTH.logout;
    ['core', 'cuartiles', 'metas', 'agentes', 'seguimiento', 'perfil', 'usuarios', 'app'].forEach(n => { const s = document.createElement('script'); s.src = `assets/js/${n}.js`; s.async = false; document.body.appendChild(s); });
  }
  if (user) return entra(user);

  /* ---------- pantalla de acceso ---------- */
  document.body.classList.add('locked');
  const anio = (window.DATA_VACACIONES && DATA_VACACIONES.anio) || '';
  const lg = document.createElement('div'); lg.className = 'lg';
  lg.innerHTML = `<aside class="lg-b" aria-hidden="true"><i class="o1"></i><i class="o2"></i>
  <div class="lg-bt"><span class="lg-mk">D</span>Diplomados ${anio}</div>
  <div><h1>Tu desempeño,<br>claro y a tu ritmo.</h1><p>Ventas, metas, cuartiles y vacaciones en un solo lugar, con recomendaciones para llegar más lejos.</p>
  <ul><li>Meta bono</li><li>Cuartiles</li><li>Vacaciones</li></ul></div><small>Acceso exclusivo para el equipo de diplomados</small></aside>
  <main class="lg-f"><form class="lg-c" id="lg-form" autocomplete="on" novalidate>
    <h2>Bienvenido</h2><p class="lg-s">Ingresa con tu correo institucional (o tu usuario).</p>
    <label for="lg-u">Correo o usuario</label><input id="lg-u" name="username" type="text" autocomplete="username" placeholder="correo o usuario" required>
    <label for="lg-p">Contraseña</label><div class="lg-pw"><input id="lg-p" name="password" type="password" autocomplete="current-password" placeholder="••••••••••" required><button type="button" id="lg-t" aria-label="Mostrar contraseña">Mostrar</button></div>
    <p class="lg-e" id="lg-e" role="alert" aria-live="polite"></p>
    <button class="lg-go" id="lg-go" type="submit">Ingresar</button>
    <p class="lg-h">¿Problemas para entrar? Pide tu acceso a tu supervisor.</p></form></main>`;
  document.body.appendChild(lg);
  const $ = id => document.getElementById(id); let fallos = 0, hasta = 0;
  $('lg-t').onclick = () => { const p = $('lg-p'), v = p.type === 'password'; p.type = v ? 'text' : 'password'; $('lg-t').textContent = v ? 'Ocultar' : 'Mostrar'; };
  $('lg-form').addEventListener('submit', ev => {
    ev.preventDefault();
    const err = t => { $('lg-e').textContent = t; };
    if (Date.now() < hasta) return err(`Demasiados intentos. Espera ${Math.ceil((hasta - Date.now()) / 1000)} s.`);
    const mail = nm($('lg-u').value), pw = $('lg-p').value; if (!mail || !pw) return err('Escribe tu correo y contraseña.');
    $('lg-go').disabled = true; $('lg-go').textContent = 'Verificando…';
    setTimeout(() => {   // deja pintar el botón antes del cálculo
      const u = US.u.find(x => x.u === mail);
      if (u && u.b) { $('lg-go').disabled = false; $('lg-go').textContent = 'Ingresar'; return err('Esta cuenta está dada de baja. Pide a tu administrador que la reactive.'); }
      if (u && cifra(u.s, pw) === u.h) { guardar({ u: u.u, t: Date.now() }); location.reload(); return; }
      fallos++; if (fallos >= 5) { fallos = 0; hasta = Date.now() + 30000; }
      err(Date.now() < hasta ? 'Demasiados intentos. Espera 30 s.' : 'Correo o contraseña incorrectos.');
      $('lg-go').disabled = false; $('lg-go').textContent = 'Ingresar'; $('lg-p').select();
    }, 30);
  });
  $('lg-u').focus();
})();
