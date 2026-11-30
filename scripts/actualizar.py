"""ACTUALIZAR TODO: lee los CSV de source/ y regenera los datos del sitio.
Uso:  python3 scripts/actualizar.py [--corte AAAA-MM-DD]
(o doble clic en ACTUALIZAR_DATOS.bat / ACTUALIZAR_DATOS.command)
"""
import datetime, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comun import *
import build_metas, build_cuartiles, build_vacaciones, build_usuarios


def main():
    if sys.version_info < (3, 7):
        print('Se necesita Python 3.7 o más nuevo.'); return 1
    rep = Reporte()
    print('=' * 60 + '\n ACTUALIZANDO DATOS — ' + datetime.datetime.now().strftime('%Y-%m-%d %H:%M') + '\n' + '=' * 60)
    try:
        cfg = config()
        print('Fecha de corte: %s (config.json / --corte; vacío = hoy)\n' % cfg['corte'])
        build_metas.main(rep, cfg)          # primero: aporta supervisor/LAP y la lista de agentes
        build_cuartiles.main(rep, cfg)
        build_vacaciones.main(rep, cfg)
        build_usuarios.main(rep, cfg)
    except ErrorDatos as e:
        print('\n✗ NO SE ACTUALIZÓ: %s\n  Los datos anteriores del sitio no se tocaron en el paso que falló. Corrige y vuelve a ejecutar.' % e)
        return 1
    info = dict(generado=datetime.datetime.now().strftime('%Y-%m-%d %H:%M'), corte=cfg['corte'].isoformat(), archivos=rep.archivos, resumen=rep.info, avisos=rep.avisos)
    escribir_js('DATA_INFO', info, RUTA('data', 'info.js'), 'scripts/actualizar.py')
    print('\n' + '=' * 60)
    print(' LISTO. Abre index.html (o recárgalo con Ctrl+F5).')
    if rep.avisos:
        print(' Hay %d aviso(s) arriba (⚠). Revísalos: no detienen la actualización.' % len(rep.avisos))
    print('=' * 60)
    return 0


if __name__ == '__main__':
    sys.exit(main())
