"""Utilidades compartidas por los scripts de actualización (solo librería estándar)."""
import csv, datetime, glob, json, os, re, sys

for _s in (sys.stdout, sys.stderr):      # que Windows no falle al imprimir ✓ ⚠ acentos
    try:
        _s.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE']
RUTA = lambda *p: os.path.join(ROOT, *p)


class Reporte:
    """Junta mensajes para mostrarlos al final y guardarlos en data/info.js."""
    def __init__(self):
        self.info, self.avisos, self.archivos = [], [], {}

    def ok(self, msg):
        self.info.append(msg); print('  ✓ ' + msg)

    def aviso(self, msg):
        self.avisos.append(msg); print('  ⚠ AVISO: ' + msg)


class ErrorDatos(Exception):
    """Error pensado para que lo lea una persona (sin traza técnica)."""


def config():
    p = RUTA('config.json')
    cfg = {'anio': 2026, 'corte': None}
    if os.path.exists(p):
        try:
            cfg.update(json.load(open(p, encoding='utf-8-sig')))
        except ValueError as e:
            raise ErrorDatos('config.json no es un JSON válido (%s). Revisa comillas y comas.' % e)
    for i, a in enumerate(sys.argv):
        if a == '--corte' and i + 1 < len(sys.argv):
            cfg['corte'] = sys.argv[i + 1]
    c = cfg.get('corte')
    cfg['corte_fijo'] = bool(c)
    if c:
        try:
            cfg['corte'] = datetime.date.fromisoformat(str(c))
        except ValueError:
            raise ErrorDatos('La fecha de corte "%s" no es válida. Usa el formato AAAA-MM-DD, por ejemplo 2026-11-25.' % c)
    else:
        cfg['corte'] = datetime.date.today()
    return cfg


def leer_csv(path):
    """Lee un CSV tolerando UTF-8 (con o sin BOM), Windows-1252 y separador , ; o tabulador.
    Devuelve (filas, coma_decimal)."""
    raw = open(path, 'rb').read()
    for enc in ('utf-8-sig', 'cp1252'):
        try:
            txt = raw.decode(enc); break
        except UnicodeDecodeError:
            continue
    lineas = txt.splitlines()
    muestra = lineas[:12]
    delim = max(',;\t', key=lambda d: sum(l.count(d) for l in muestra))
    filas = list(csv.reader(lineas, delimiter=delim))
    return filas, delim == ';'


def num(s, coma_decimal=False):
    s = (s or '').strip().replace('%', '').replace('$', '').replace(' ', '')
    if coma_decimal:
        s = s.replace('.', '').replace(',', '.')
    else:
        s = s.replace(',', '')
    try:
        return float(s)
    except ValueError:
        return None


def celda(fila, i):
    return fila[i].strip() if i < len(fila) else ''


def csvs(carpeta):
    return sorted(glob.glob(RUTA('source', carpeta, '*.csv')) + glob.glob(RUTA('source', carpeta, '*.CSV')))


def mas_reciente(rutas, rep, que):
    """Si hay varios archivos para lo mismo, usa el modificado más recientemente y avisa."""
    rutas = sorted(rutas, key=lambda p: (os.path.getmtime(p), p))
    if len(rutas) > 1:
        rep.aviso('Hay %d archivos de %s; se usó el más reciente (%s). Ignorados: %s. Borra los viejos para evitar confusiones.'
                  % (len(rutas), que, os.path.basename(rutas[-1]), ', '.join(os.path.basename(r) for r in rutas[:-1])))
    return rutas[-1]


def escribir_js(nombre_global, datos, destino, generador):
    txt = '/* Generado por %s — no editar a mano */\nwindow.%s=%s;\n' % (generador, nombre_global, json.dumps(datos, ensure_ascii=False, separators=(',', ':')))
    open(destino, 'w', encoding='utf-8').write(txt)
    return os.path.getsize(destino) // 1024
