"""source/cuartiles/*.csv -> data/json/cuartiles.json + data/cuartiles.js

- Cada CSV es una pestaña mensual de "CUARTILES - GERENCIA" (el mes se lee de la celda A1, no del nombre del archivo).
- Los meses que NO traigas en esta corrida se conservan tal como estaban en data/json/cuartiles.json.
  Un mes que SÍ traigas reemplaza por completo al anterior.
- Supervisor y LAP: 1) archivo CONTROL_DE_CUARTILES* (opcional) 2) CSV de metas 3) lo que ya había.
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comun import *


def es_cuartiles(filas):
    return len(filas) > 4 and celda(filas[0], 0).upper() in MESES and celda(filas[3], 0).upper() == 'NOMBRE' and 'CORREO' in celda(filas[3], 1).upper()


def parse_mes(filas, dec):
    pesos = [num(celda(filas[0], i), dec) for i in (3, 7, 11, 15, 19)]
    rangos = [celda(filas[1], i) for i in (3, 7, 11, 15, 19)]
    meta_eq = num(celda(filas[3], 2), dec)
    side = {}
    for r in filas[4:]:
        for i in range(20, len(r) - 1):
            if celda(r, i) in ('Q1', 'Q2', 'Q3', 'Q4') and num(celda(r, i + 1), dec) is not None:
                side[celda(r, i)] = int(num(celda(r, i + 1), dec)); break
    gente = {}
    for r in filas[4:]:
        em = celda(r, 1).lower()
        if '@' not in em:
            continue
        w = []
        for i in range(5):
            b = 3 + 4 * i
            w.append([num(celda(r, b), dec), num(celda(r, b + 1), dec), num(celda(r, b + 2), dec), celda(r, b + 3) or None])
        gente[em] = dict(name=celda(r, 0), goal=num(celda(r, 2), dec), w=w)
    return dict(goal=meta_eq, weights=pesos, ranges=rangos, side=side), gente


def semana_corte(rangos, mes_idx, anio, corte):
    """Índice de la semana EN CURSO a la fecha de corte (la última que ya empezó).
    Si el mes ya terminó, la última semana; si aún no empieza, la primera.
    (La página recalcula esto sola con la fecha de hoy; este valor es solo el de respaldo.)"""
    if (corte.year, corte.month) < (anio, mes_idx + 1):
        return 0
    if (corte.year, corte.month) > (anio, mes_idx + 1):
        return len(rangos) - 1
    cw = 0
    for i, r in enumerate(rangos):
        n = [int(x) for x in re.findall(r'\d+', r or '')]
        if n and corte.day >= min(n):
            cw = i
    return cw


def main(rep, cfg):
    print('Cuartiles:')
    nuevos, control = {}, []
    for p in csvs('cuartiles'):
        filas, dec = leer_csv(p)
        if es_cuartiles(filas):
            nuevos.setdefault(celda(filas[0], 0).upper(), []).append((p, filas, dec))
        elif 'CONTROL' in os.path.basename(p).upper():
            control.append(p)
        else:
            rep.aviso('%s en source/cuartiles/ no parece una pestaña mensual de cuartiles (A1 debe ser el mes, fila 4 NOMBRE/CORREO); se ignoró.' % os.path.basename(p))
    ruta_json = RUTA('data', 'json', 'cuartiles.json')
    previo = json.load(open(ruta_json, encoding='utf-8')) if os.path.exists(ruta_json) else dict(people=[], months={})
    if not nuevos and not previo['people']:
        raise ErrorDatos('No hay CSV en source/cuartiles/ ni datos previos. Copia ahí las pestañas mensuales de cuartiles exportadas como CSV.')
    people = {p['email']: dict(email=p['email'], name=p['name'], sup=None, lap=None, m=dict(p['m'])) for p in previo['people']}
    prev_sup = {p['email']: (p.get('sup'), p.get('lap')) for p in previo['people']}
    months = dict(previo['months'])
    for mes, lst in nuevos.items():
        p, filas, dec = max(lst, key=lambda x: (os.path.getmtime(x[0]), x[0]))
        if len(lst) > 1:
            rep.aviso('Hay %d archivos de cuartiles para %s; se usó %s. Ignorados: %s.' % (len(lst), mes, os.path.basename(p), ', '.join(os.path.basename(x[0]) for x in lst if x[0] != p)))
        info, gente = parse_mes(filas, dec)
        if not gente:
            raise ErrorDatos('El CSV %s no tiene agentes (filas con correo).' % os.path.basename(p))
        months[mes] = info
        for pe in people.values():
            pe['m'].pop(mes, None)
        for em, d in gente.items():
            pe = people.setdefault(em, dict(email=em, name=d['name'], sup=None, lap=None, m={}))
            pe['name'] = d['name']
            pe['m'][mes] = dict(goal=d['goal'], w=d['w'])
        rep.archivos.setdefault('cuartiles', []).append(os.path.basename(p))
        rep.ok('%s: %d agentes (%s)' % (mes.capitalize(), len(gente), os.path.basename(p)))
    orden = [m for m in MESES if m in months]
    if not orden:
        raise ErrorDatos('No se detectó ningún mes en los datos de cuartiles.')
    actual = orden[-1]
    # supervisor / LAP solo para quienes están en el mes actual (el resto = "fuera de plantilla")
    sl = {}
    for p in control:
        filas, _ = leer_csv(p)
        for r in filas[3:]:
            em = celda(r, 1).lower()
            if '@' in em:
                sl[em] = (celda(r, 2), celda(r, 3))
        rep.archivos['control'] = os.path.basename(p)
    ruta_metas = RUTA('data', 'json', 'metas.json')
    if os.path.exists(ruta_metas):
        for a in json.load(open(ruta_metas, encoding='utf-8'))['metrics'][0]['agents']:
            if a.get('correo'):
                sl.setdefault(a['correo'], (a['sup'], a['lap']))
    sin = []
    for em, pe in people.items():
        if actual in pe['m']:
            s, l = sl.get(em) or prev_sup.get(em) or (None, None)
            pe['sup'], pe['lap'] = s or None, l or None
            if not pe['sup']:
                sin.append(pe['name'])
    if sin:
        rep.aviso('Sin supervisor/LAP en %s (aparecerán como "fuera de plantilla"): %s' % (actual.lower(), ', '.join(sin)))
    # ---- JSON completo (con todo el histórico)
    json.dump(dict(people=list(people.values()), months={m: months[m] for m in orden}), open(ruta_json, 'w', encoding='utf-8'), ensure_ascii=False)
    # ---- JS para el sitio
    def q(x): return int(x[1]) if x and x.startswith('Q') else 0
    def r(x): return None if x is None else (round(x, 1) if x != int(x) else int(x))
    P = []
    for pe in people.values():
        m = []
        for k in orden:
            e = pe['m'].get(k)
            m.append(None if not e else {'g': r(e['goal']), 'w': [[r(a), r(b), r(c), q(qq)] for a, b, c, qq in e['w']]})
        P.append({'n': pe['name'].title(), 'e': pe['email'], 's': (pe['sup'] or '').title(), 'l': pe['lap'] or '', 'm': m})
    mi = MESES.index(actual)
    cw = cfg.get('semana_corte')
    cw = int(cw) - 1 if cw else semana_corte(months[actual]['ranges'], mi, int(cfg['anio']), cfg['corte'])
    D = {'p': P, 'mo': [{'r': months[m]['ranges']} for m in orden], 'meses': [m.capitalize() for m in orden],
         'cur': len(orden) - 1, 'cw': cw, 'corte': cfg['corte'].isoformat(),
         'anio': int(cfg['anio']), 'fijo': bool(cfg.get('corte_fijo')), 'fw': (int(cfg['semana_corte']) - 1) if cfg.get('semana_corte') else None}
    kb = escribir_js('DATA_CUARTILES', D, RUTA('data', 'cuartiles.js'), 'scripts/build_cuartiles.py')
    # ---- chequeos útiles
    w_act = [p['m'][actual]['w'] for p in people.values() if actual in p['m']]
    rep.ok('Mes en curso: %s · semana en curso %d (%s; la página la calcula sola con la fecha de hoy) · %d meses en historial · %d personas · %d KB' % (actual.capitalize(), cw + 1, months[actual]['ranges'][cw], len(orden), len(P), kb))
    return D


if __name__ == '__main__':
    r = Reporte()
    try:
        main(r, config())
    except ErrorDatos as e:
        print('\nERROR: %s' % e); sys.exit(1)
