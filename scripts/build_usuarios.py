"""Metas + source/usuarios/PERSONAL.csv -> data/usuarios.js (usuarios con contraseña cifrada) y source/usuarios/CREDENCIALES.csv
Usuario = correo. Contraseña = nombre + primer apellido (minúsculas, sin acentos) + 3 números al azar; se conserva entre actualizaciones."""
import csv, hashlib, json, os, secrets, sys, unicodedata
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comun import *

N = 3000   # iteraciones del hash (deben coincidir con assets/js/auth.js)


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


def main(rep, cfg):
    d = json.load(open(RUTA('data', 'json', 'metas.json'), encoding='utf-8'))
    gente = []   # (correo, nombre, rol, extra)
    for a in d['metrics'][0]['agents']:
        if a.get('correo'): gente.append((a['correo'].strip().lower(), a['name'], 'a', {'id': a['id']}))
        else: rep.aviso('Usuarios: %s no tiene correo en Metas, no se le creó acceso.' % a['name'])
    fijas = {}
    ruta_p = RUTA('source', 'usuarios', 'PERSONAL.csv')
    if os.path.exists(ruta_p):
        for f in csv.DictReader(open(ruta_p, encoding='utf-8-sig')):
            r0 = f['rol'].strip().lower(); rol = 'c' if r0.startswith('coord') else 'g' if r0.startswith('ger') else 'd' if r0.startswith('dir') else 'x' if r0.startswith('admin') else 's'
            extra = {'sup': f['nombre'].strip().upper()} if rol == 's' else {}
            if (f.get('nomina') or '').strip(): extra['id'] = f['nomina'].strip()
            gente.append((f['correo'].strip().lower(), f['nombre'].strip(), rol, extra))
            if (f.get('contrasena') or '').strip(): fijas[f['correo'].strip().lower()] = f['contrasena'].strip()
    ruta_c = RUTA('source', 'usuarios', 'CREDENCIALES.csv')
    claves = {}
    if os.path.exists(ruta_c):
        claves = {f['correo'].strip().lower(): f['contrasena'] for f in csv.DictReader(open(ruta_c, encoding='utf-8-sig'))}
    claves.update(fijas)   # contraseña fija escrita en PERSONAL.csv (p. ej. admin)
    usuarios, filas, nuevos = [], [], 0
    for correo, nombre, rol, extra in gente:
        if correo not in claves:
            claves[correo] = base_clave(nombre) + str(100 + secrets.randbelow(900)); nuevos += 1
        sal = secrets.token_hex(8)
        usuarios.append(dict(u=correo, r=rol, n=nombre, s=sal, h=cifra(sal, claves[correo]), **extra))
        filas.append((correo, nombre, {'a': 'agente', 's': 'supervisor', 'c': 'coordinador', 'g': 'gerente', 'd': 'director', 'x': 'admin'}[rol], claves[correo]))
    with open(ruta_c, 'w', encoding='utf-8-sig', newline='') as fh:
        w = csv.writer(fh); w.writerow(['correo', 'nombre', 'rol', 'contrasena']); w.writerows(sorted(filas, key=lambda x: ({'admin': 0, 'director': 1, 'gerente': 2, 'coordinador': 3, 'supervisor': 4, 'agente': 5}[x[2]], x[1])))
    escribir_js('DATA_USUARIOS', {'n': N, 'u': usuarios}, RUTA('data', 'usuarios.js'), 'scripts/build_usuarios.py')
    rep.ok('Usuarios: %d (%d nuevos). Contraseñas en source/usuarios/CREDENCIALES.csv (no publicar).' % (len(usuarios), nuevos))
