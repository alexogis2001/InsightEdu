"""source/vacaciones/*.csv -> data/vacaciones.js (solo agentes activos)

- Un CSV por bimestre ("Vacaciones Asesores"). El periodo se lee del contenido (fila 7: nombres de mes), no del nombre del archivo.
- Si hay dos archivos del mismo periodo, se usa el más reciente.
- Activo = está en Cuartiles del mes en curso y en Metas (se cruza por correo y por nómina).
- El CSV no trae el color del calendario: cada "1" es un día marcado. El tipo (autorizada, no autorizada…) se deduce de los
  resúmenes por supervisor del mismo archivo solo cuando es inequívoco; si no, queda "sin clasificar".
"""
import collections, datetime, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comun import *

CATS = {'Autorizadas': 'AUT', 'En proceso': 'PRO', 'No autorizadas': 'NOA', 'Permiso': 'PER', 'Descanso Dinamica': 'DES', 'Happy day': 'HAP'}
TIPOS = {'AUT': 'Autorizada', 'PRO': 'En proceso', 'NOA': 'No autorizada', 'PER': 'Permiso', 'DES': 'Descanso dinámica', 'HAP': 'Happy day'}


def periodo(filas):
    """[(columna, mes)] de la fila 7, o None si el archivo no tiene el formato esperado."""
    if len(filas) < 10:
        return None
    st = [(i, c.strip().upper()) for i, c in enumerate(filas[6]) if i > 6 and c.strip().upper() in MESES]
    if not st or celda(filas[8], 0).upper() != 'NOMINA':
        return None
    return st


def parse_file(filas, st, anio):
    ncol = max(len(r) for r in filas)
    colmap = {}
    for k, (i, mn) in enumerate(st):
        fin = st[k + 1][0] if k + 1 < len(st) else ncol
        m = MESES.index(mn) + 1
        for c in range(i, fin):
            h = celda(filas[8], c)
            if h.isdigit():
                try:
                    colmap[c] = datetime.date(anio, m, int(h))
                except ValueError:
                    pass
    agents, r = {}, 9
    while r < len(filas) and celda(filas[r], 0).isdigit() and celda(filas[r], 1):
        row = filas[r]
        days = sorted(colmap[c] for c in colmap if celda(row, c) == '1')
        agents[celda(row, 0)] = dict(nom=celda(row, 0), nombre=celda(row, 1), email=celda(row, 2).lower(), proyecto=celda(row, 3),
                                     sup=celda(row, 4), coord=celda(row, 5), req=celda(row, 6), days=days)
        r += 1
    blocks, cur = {}, None
    for rr in filas[r:]:
        lab = celda(rr, 6)
        if not lab:
            continue
        if lab in CATS:
            if cur is not None:
                blocks[cur][lab] = {colmap[c]: int(celda(rr, c)) if celda(rr, c).isdigit() else 0 for c in colmap}
        elif lab in ('Activos', 'TOTAL', 'Total de Dias de vacaciones') or lab.isdigit():
            pass
        else:
            cur = lab; blocks[cur] = {}
    return agents, blocks


def infer_types(agents, blocks):
    out = collections.defaultdict(dict)
    by_sup = collections.defaultdict(list)
    for a in agents.values():
        by_sup[a['sup']].append(a)
    for sup, ags in by_sup.items():
        b = blocks.get(sup)
        if not b:
            continue
        for d in sorted({d for a in ags for d in a['days']}):
            marked = [a for a in ags if d in a['days']]
            cnt = {k: b.get(k, {}).get(d, 0) for k in CATS}
            nz = [k for k, v in cnt.items() if v]
            if sum(cnt.values()) == len(marked) and len(nz) == 1:
                for a in marked:
                    out[a['nom']][d] = CATS[nz[0]]
    return out


def main(rep, cfg):
    print('Vacaciones:')
    anio = int(cfg['anio'])
    cu = json.load(open(RUTA('data', 'json', 'cuartiles.json'), encoding='utf-8'))
    me = json.load(open(RUTA('data', 'json', 'metas.json'), encoding='utf-8'))
    actual = [m for m in MESES if m in cu['months']][-1]
    emails_cu = {p['email'] for p in cu['people'] if actual in p['m'] and p['sup']}
    ids_me = {a['id'] for a in me['metrics'][0]['agents']}
    por_periodo = collections.defaultdict(list)
    for p in csvs('vacaciones'):
        filas, _ = leer_csv(p)
        st = periodo(filas)
        if not st:
            rep.aviso('%s en source/vacaciones/ no tiene el formato de "Vacaciones Asesores" (fila 7 con meses, fila 9 con NOMINA); se ignoró.' % os.path.basename(p))
            continue
        por_periodo[tuple(m for _, m in st)].append((p, filas, st))
    if not por_periodo:
        raise ErrorDatos('No encontré CSV válidos en source/vacaciones/. Exporta cada pestaña bimestral de "Vacaciones Asesores" como CSV.')
    periodos, data, usados = [], collections.OrderedDict(), []
    for meses in sorted(por_periodo, key=lambda t: MESES.index(t[0])):
        lst = por_periodo[meses]
        p, filas, st = max(lst, key=lambda x: (os.path.getmtime(x[0]), x[0]))
        if len(lst) > 1:
            rep.aviso('Hay %d archivos de vacaciones para %s; se usó %s. Ignorados: %s.' % (len(lst), '–'.join(m.capitalize() for m in meses), os.path.basename(p), ', '.join(os.path.basename(x[0]) for x in lst if x[0] != p)))
        usados.append(os.path.basename(p))
        pid = '-'.join(m[:3] for m in meses)
        periodos.append(dict(id=pid, etq=' – '.join(m.capitalize() for m in meses), archivo=os.path.basename(p), meses=[MESES.index(m) + 1 for m in meses]))
        agents, blocks = parse_file(filas, st, anio)
        tipos = infer_types(agents, blocks)
        for nom, a in agents.items():
            if nom not in ids_me or a['email'] not in emails_cu:
                continue
            e = data.setdefault(nom, dict(nom=nom, email=a['email'], nombre=a['nombre'], periodos={}))
            e['nombre'] = a['nombre']
            e['periodos'][pid] = dict(proyecto=a['proyecto'], sup=a['sup'], coord=a['coord'],
                                      req=int(a['req']) if a['req'].isdigit() else None,
                                      dias=[d.isoformat() for d in a['days']],
                                      tipos={d.isoformat(): t for d, t in tipos.get(nom, {}).items()})
    activos_cu_por_correo = {e['email'] for e in data.values()}
    faltan = [a['name'] for a in me['metrics'][0]['agents'] if a['id'] not in data and a.get('correo', '') in emails_cu]
    if faltan:
        rep.aviso('Agentes activos SIN registro en los archivos de vacaciones (no aparecerán sus días): %s' % ', '.join(faltan))
    sin_cu = [a['name'] for a in me['metrics'][0]['agents'] if a.get('correo', '') not in emails_cu]
    if sin_cu:
        rep.aviso('En Metas pero no en Cuartiles de %s (no se cuentan como activos): %s' % (actual.lower(), ', '.join(sin_cu)))
    out = dict(anio=anio, generado=datetime.date.today().isoformat(), tipos=TIPOS, periodos=periodos, agentes=list(data.values()))
    kb = escribir_js('DATA_VACACIONES', out, RUTA('data', 'vacaciones.js'), 'scripts/build_vacaciones.py')
    rep.archivos['vacaciones'] = usados
    rep.ok('%d agentes activos · %d periodos (%s) · %d KB' % (len(data), len(periodos), ', '.join(p['id'] for p in periodos), kb))
    return out


if __name__ == '__main__':
    r = Reporte()
    try:
        main(r, config())
    except ErrorDatos as e:
        print('\nERROR: %s' % e); sys.exit(1)
