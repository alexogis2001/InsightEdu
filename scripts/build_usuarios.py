"""Metas + source/usuarios/PERSONAL.csv -> data/usuarios.js (usuarios con contraseña cifrada) y source/usuarios/CREDENCIALES.csv
Usuario = correo. Contraseña = nombre + primer apellido (minúsculas, sin acentos) + 3 números al azar; se conserva entre actualizaciones.

PERSONAL.csv (columnas): nombre, correo, rol, contrasena, nomina, activo
- rol: supervisor, coordinador, gerente, director, admin (personal), o agente.
- contrasena: si se llena, esa es la contraseña (se usa al dar de alta o cambiarla).
- activo: si / no. "no" = dado de baja: no puede entrar (la cuenta sigue existiendo para reactivarla).
- Agentes: se identifican por nomina (sus nombre y correo vienen de Metas). Solo se usan activo y contrasena.
  Un agente que aún no está en Metas se da de alta llenando nombre, correo y nomina.
"""
import csv, hashlib, json, os, secrets, sys, unicodedata
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comun import *

N = 3000   # iteraciones del hash (deben coincidir con assets/js/auth.js)
ROLCSV = {'a': 'agente', 's': 'supervisor', 'c': 'coordinador', 'g': 'gerente', 'd': 'director', 'x': 'admin'}


def limpia(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if c.isalnum() and ord(c) < 128)


def base_clave(nombre):
    """'APELLIDO1 APELLIDO2 NOMBRE1 [NOMBRE2]' -> nombre1 + apellido1."""
    t = nombre.split()
    if len(t) <= 1: return limpia(nombre)
    if len(t) == 2: return limpia(t[1] + t[0])
    return limpia(t[2] + t[0])


def cifra(sal, clave):
    h = ''
    for _ in range(N):
        h = hashlib.sha256((h + sal + clave).encode('utf-8')).hexdigest()
    return h


def activo_de(v):
    return (v or '').strip().lower() not in ('no', 'n', '0', 'false', 'baja')


def rol_de(r0):
    r0 = r0.strip().lower()
    return 'c' if r0.startswith('coord') else 'g' if r0.startswith('ger') else 'd' if r0.startswith('dir') else 'x' if r0.startswith('admin') else 's'


def main(rep, cfg):
    d = json.load(open(RUTA('data', 'json', 'metas.json'), encoding='utf-8'))
    gente = []   # [correo, nombre, rol, extra, activo]
    for a in d['metrics'][0]['agents']:
        if a.get('correo'): gente.append([a['correo'].strip().lower(), a['name'], 'a', {'id': a['id']}, True])
        else: rep.aviso('Usuarios: %s no tiene correo en Metas, no se le creó acceso.' % a['name'])
    fijas = {}
    ruta_p = RUTA('source', 'usuarios', 'PERSONAL.csv')
    personal = list(csv.DictReader(open(ruta_p, encoding='utf-8-sig'))) if os.path.exists(ruta_p) else []
    nominas = {g[3]['id']: g for g in gente}
    staff = []
    for f in personal:
        r0 = (f.get('rol') or '').strip().lower()
        pw = (f.get('contrasena') or '').strip()
        if r0.startswith('agen'):
            nom = (f.get('nomina') or '').strip()
            if nom not in nominas:
                nombre, correo = (f.get('nombre') or '').strip(), (f.get('correo') or '').strip().lower()
                if nom and nombre and correo:   # agente nuevo dado de alta desde Crear usuarios
                    nuevo = [correo, nombre, 'a', {'id': nom}, activo_de(f.get('activo'))]
                    gente.append(nuevo); nominas[nom] = nuevo
                    if pw: fijas[correo] = pw
                    rep.aviso('Usuarios: el agente %s (nómina %s) tiene acceso, pero aún no está en Metas; verá sus datos cuando lo agregues al archivo.' % (nombre, nom))
                else:
                    rep.aviso('PERSONAL.csv: no encuentro al agente con nómina "%s" en Metas; se ignora su fila.' % nom)
                continue
            ag = nominas[nom]
            ag[4] = activo_de(f.get('activo'))
            if pw: fijas[ag[0]] = pw
            continue
        staff.append(f)
    for f in staff:
        rol = rol_de(f['rol'])
        extra = {'sup': f['nombre'].strip().upper()} if rol == 's' else {}
        if (f.get('nomina') or '').strip(): extra['id'] = f['nomina'].strip()
        correo = f['correo'].strip().lower()
        gente.append([correo, f['nombre'].strip(), rol, extra, activo_de(f.get('activo'))])
        if (f.get('contrasena') or '').strip(): fijas[correo] = f['contrasena'].strip()
    ruta_c = RUTA('source', 'usuarios', 'CREDENCIALES.csv')
    claves = {}
    if os.path.exists(ruta_c):
        claves = {f['correo'].strip().lower(): f['contrasena'] for f in csv.DictReader(open(ruta_c, encoding='utf-8-sig'))}
    claves.update(fijas)   # contraseña escrita en PERSONAL.csv gana (alta o cambio)
    usuarios, filas, nuevos = [], [], 0
    vistos = set()
    for correo, nombre, rol, extra, act in gente:
        if correo in vistos:
            rep.aviso('Usuarios: el correo %s aparece dos veces; se usa la primera fila.' % correo); continue
        vistos.add(correo)
        if correo not in claves:
            claves[correo] = base_clave(nombre) + str(100 + secrets.randbelow(900)); nuevos += 1
        sal = secrets.token_hex(8)
        u = dict(u=correo, r=rol, n=nombre, s=sal, h=cifra(sal, claves[correo]), **extra)
        if not act: u['b'] = True   # dado de baja
        usuarios.append(u)
        filas.append((correo, nombre, ROLCSV[rol], claves[correo]))
    with open(ruta_c, 'w', encoding='utf-8-sig', newline='') as fh:
        w = csv.writer(fh); w.writerow(['correo', 'nombre', 'rol', 'contrasena'])
        w.writerows(sorted(filas, key=lambda x: ({'admin': 0, 'director': 1, 'gerente': 2, 'coordinador': 3, 'supervisor': 4, 'agente': 5}[x[2]], x[1])))
    escribir_js('DATA_USUARIOS', {'n': N, 'u': usuarios}, RUTA('data', 'usuarios.js'), 'scripts/build_usuarios.py')
    bajas = sum(1 for u in usuarios if u.get('b'))
    rep.ok('Usuarios: %d (%d nuevos, %d dados de baja). Contraseñas en source/usuarios/CREDENCIALES.csv (no publicar).' % (len(usuarios), nuevos, bajas))
