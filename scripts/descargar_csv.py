"""Descarga los CSV desde Google Sheets y los guarda en source/ con el nombre que usa el sitio.

  metas      -> source/metas/METAS_ACTUAL.csv
  cuartiles  -> source/cuartiles/CUARTILES_ACTUAL.csv
  vacaciones -> source/vacaciones/VACACIONES_0N_XXX-XXX.csv  (el bimestre se detecta del contenido)

Cada archivo se valida ANTES de reemplazar el anterior; si falla, el archivo viejo no se toca.
Requiere que cada Google Sheet esté compartido como "Cualquier persona con el enlace: Lector".
Uso: python3 scripts/descargar_csv.py        (solo librería estándar)
"""
import csv, io, json, os, sys, time, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comun import RUTA, MESES, celda

BIMESTRES = {0: '01_ENE-FEB', 1: '02_MAR-ABR', 2: '03_MAY-JUN', 3: '04_JUL-AGO', 4: '05_SEP-OCT', 5: '06_NOV-DIC'}


def descargar(sheet_id, gid):
    url = 'https://docs.google.com/spreadsheets/d/%s/export?format=csv&gid=%s' % (sheet_id, gid)
    ultimo = None
    for intento in range(3):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 InsightEdu-updater'})
            with urllib.request.urlopen(req, timeout=60) as r:
                raw = r.read()
            if raw.lstrip()[:1] == b'<':
                raise ValueError('Google devolvió una página HTML (¿el Sheet no está compartido como "cualquiera con el enlace"?)')
            return raw
        except Exception as e:
            ultimo = e
            time.sleep(3 * (intento + 1))
    raise RuntimeError(str(ultimo))


def filas_de(raw):
    txt = raw.decode('utf-8-sig')
    return list(csv.reader(io.StringIO(txt)))


def validar_metas(filas):
    if not filas or 'NOMINA' not in [c.strip().upper() for c in filas[0]]:
        raise ValueError('la fila 1 no tiene la columna NOMINA (¿es la pestaña META INDIVIDUAL DIPLOMADOS?)')
    return 'source/metas/METAS_ACTUAL.csv'


def validar_cuartiles(filas):
    if len(filas) < 5 or celda(filas[0], 0).upper() not in MESES:
        raise ValueError('A1 debe ser el nombre del mes (¿es la pestaña mensual de cuartiles?)')
    f4 = [c.strip().upper() for c in filas[3]]
    if 'NOMBRE' not in f4 or 'CORREO' not in f4:
        raise ValueError('la fila 4 debe tener NOMBRE y CORREO')
    return 'source/cuartiles/CUARTILES_ACTUAL.csv'


def validar_vacaciones(filas):
    if len(filas) < 10 or celda(filas[8], 0).upper() != 'NOMINA':
        raise ValueError('la fila 9 debe empezar con NOMINA (¿es la pestaña Vacaciones Asesores?)')
    meses = [c.strip().upper() for i, c in enumerate(filas[6]) if i > 6 and c.strip().upper() in MESES]
    if not meses:
        raise ValueError('la fila 7 no trae nombres de mes')
    return 'source/vacaciones/VACACIONES_%s.csv' % BIMESTRES[MESES.index(meses[0]) // 2]


VALIDADORES = {'metas': validar_metas, 'cuartiles': validar_cuartiles, 'vacaciones': validar_vacaciones}


def main():
    fuentes = json.load(open(RUTA('source', 'fuentes.json'), encoding='utf-8'))
    fallos = 0
    for nombre, validar in VALIDADORES.items():
        try:
            f = fuentes[nombre]
            raw = descargar(f['id'], f['gid'])
            destino = validar(filas_de(raw))
            if f.get('archivo'):   # nombre fijo indicado en fuentes.json (se guarda en la carpeta del destino detectado)
                destino = destino.rsplit('/', 1)[0] + '/' + f['archivo']
            ruta = RUTA(*destino.split('/'))
            os.makedirs(os.path.dirname(ruta), exist_ok=True)
            if os.path.exists(ruta) and open(ruta, 'rb').read() == raw:
                print('= %-10s sin cambios (%s)' % (nombre, destino))
                continue
            tmp = ruta + '.tmp'
            open(tmp, 'wb').write(raw)
            os.replace(tmp, ruta)
            print('✓ %-10s actualizado -> %s (%d KB)' % (nombre, destino, len(raw) // 1024))
        except Exception as e:
            fallos += 1
            print('::error::%s no se actualizó: %s' % (nombre, e))
    return 1 if fallos else 0


if __name__ == '__main__':
    sys.exit(main())
