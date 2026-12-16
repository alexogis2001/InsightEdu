"""source/metas/*.csv  ->  data/json/metas.json + data/metas.js

Formato esperado (hoja "META INDIVIDUAL DIPLOMADOS"): columnas NOMINA, NOMBRE, CORREO, PROYECTO, LAP, SUPERVISOR,
luego un mes por columna ("enero 2024" … último mes cerrado), PROMEDIO, METRICA Q, META BONO y, después, la columna
del mes en curso (ej. "noviembre 2026"). Las filas de totales al final se ignoran.
"""
import calendar, datetime, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comun import *

RE_MES = re.compile(r'^\s*([A-Za-zÁÉÍÓÚÑáéíóúñ]+)\s+(\d{4})\s*$')
def es_mes(c):
    m = RE_MES.match(c)
    return bool(m) and m.group(1).upper().replace('Á', 'A').replace('É', 'E').replace('Í', 'I').replace('Ó', 'O').replace('Ú', 'U') in MESES


def main(rep, cfg):
    print('Metas:')
    rutas = csvs('metas')
    if not rutas:
        raise ErrorDatos('No encontré ningún CSV en source/metas/. Copia ahí el archivo "META INDIVIDUAL DIPLOMADOS" exportado como CSV.')
    cand = []
    for p in rutas:
        filas, _ = leer_csv(p)
        if filas and 'NOMINA' in [c.strip().upper() for c in filas[0]]:
            cand.append(p)
        else:
            rep.aviso('%s en source/metas/ no parece el archivo de metas (falta la columna NOMINA); se ignoró.' % os.path.basename(p))
    if not cand:
        raise ErrorDatos('Ningún CSV de source/metas/ tiene la columna NOMINA en la primera fila. ¿Exportaste la pestaña correcta?')
    ruta = mas_reciente(cand, rep, 'metas')
    filas, dec = leer_csv(ruta)
    h = [c.strip() for c in filas[0]]
    up = [c.upper() for c in h]
    try:
        ic = {k: up.index(k) for k in ('NOMINA', 'NOMBRE', 'CORREO', 'LAP', 'SUPERVISOR')}
    except ValueError as e:
        raise ErrorDatos('Falta una columna obligatoria en el CSV de metas: %s' % e)
    idx_m = [i for i, c in enumerate(h) if es_mes(c)]
    if len(idx_m) < 2:
        raise ErrorDatos('No encontré columnas de meses (ej. "enero 2024") en el CSV de metas.')
    iq = up.index('METRICA Q') if 'METRICA Q' in up else None
    ib = up.index('META BONO') if 'META BONO' in up else None
    if iq is None:
        rep.aviso('No hay columna METRICA Q en el CSV de metas; se usará vacío.')
    actual = idx_m[-1]
    hist = [i for i in idx_m if i < actual]
    meses = [h[i].lower() for i in hist]
    mes_act = h[actual].lower()
    nombre_mes, anio_mes = RE_MES.match(h[actual]).groups()
    nombre_mes = nombre_mes.upper().replace('Á', 'A').replace('É', 'E').replace('Í', 'I').replace('Ó', 'O').replace('Ú', 'U')
    n_mes = MESES.index(nombre_mes) + 1
    dias_mes = calendar.monthrange(int(anio_mes), n_mes)[1]
    corte = cfg['corte']
    if (corte.year, corte.month) == (int(anio_mes), n_mes):
        dia = corte.day
    elif (corte.year, corte.month) > (int(anio_mes), n_mes):
        dia = dias_mes  # el mes ya terminó
        rep.aviso('La fecha de corte (%s) es posterior al mes en curso de metas (%s). Se usó el día %d (mes completo). ¿Falta cargar el CSV nuevo?' % (corte, mes_act, dias_mes))
    else:
        dia = 1
    agentes, vistos = [], set()
    for f in filas[1:]:
        correo = celda(f, ic['CORREO']).lower()
        nom = celda(f, ic['NOMINA'])
        if '@' not in correo or not nom:
            continue  # totales, encabezados repetidos, filas vacías
        if nom in vistos:
            rep.aviso('Nómina repetida en metas: %s (%s). Se dejó solo la primera fila.' % (nom, celda(f, ic['NOMBRE'])))
            continue
        vistos.add(nom)
        v = [num(celda(f, i), dec) for i in hist]
        # ceros iniciales = meses anteriores a que el agente empezara -> sin dato (null), igual que antes
        k = 0
        while k < len(v) and (v[k] in (0, None)):
            v[k] = None; k += 1
        nov = num(celda(f, actual), dec)
        if nov is None:
            rep.aviso('%s (%s) no tiene valor en %s; se tomó como 0.' % (celda(f, ic['NOMBRE']), nom, mes_act)); nov = 0.0
        agentes.append(dict(id=nom, name=celda(f, ic['NOMBRE']), sup=celda(f, ic['SUPERVISOR']), lap=celda(f, ic['LAP']),
                            v=v, nov=nov, q=(num(celda(f, iq), dec) if iq is not None else None) or 0.0,
                            bono=(num(celda(f, ib), dec) if ib is not None else None), correo=correo))
    if not agentes:
        raise ErrorDatos('El CSV de metas no tiene filas de agentes (con correo y nómina).')
    D = dict(months=meses, actual=mes_act, dias_mes=dias_mes, dia=dia, metrics=[dict(id='diplomados', label='Diplomados', unit='u', agents=agentes)])
    json.dump(D, open(RUTA('data', 'json', 'metas.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    kb = escribir_js('DATA_METAS', D, RUTA('data', 'metas.js'), 'scripts/build_metas.py')
    rep.archivos['metas'] = os.path.basename(ruta)
    rep.ok('%d agentes · historial %s → %s · mes en curso: %s (corte día %d de %d) · %d KB' % (len(agentes), meses[0], meses[-1], mes_act, dia, dias_mes, kb))
    return D


if __name__ == '__main__':
    r = Reporte()
    try:
        main(r, config())
    except ErrorDatos as e:
        print('\nERROR: %s' % e); sys.exit(1)
