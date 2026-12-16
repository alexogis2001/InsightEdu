# Diplomados · Cuartiles + Metas + Agentes activos (2026)

Sitio estático que unifica `diplomados_cuartiles` y `diplomados_metas` y agrega una hoja nueva de
**Agentes activos** con datos de vacaciones. No necesita servidor: abre `index.html`
(Chart.js y las fuentes se cargan desde CDN, por lo que requiere internet).

## Hojas
| Hoja | Qué contiene |
|---|---|
| **Agentes activos** (nueva) | Solo los agentes que están en Cuartiles de noviembre **y** en Metas (26). Tabla con todas las métricas de Cuartiles, Metas y vacaciones; calendario de equipo por mes; resumen de vacaciones 2026; ficha completa por persona (clic en una fila). Filtros por supervisor, LAP, cuartil, estado de meta y vacaciones, y fecha de referencia. |
| **Cuartiles** | Igual que el original: filtros, KPIs, 3 gráficas, resumen del área, tabla y detalle por agente. |
| **Metas** | Igual que el original: base de meta, ajuste, día de corte, resumen y matriz mensual, detalle por agente. La configuración de esta hoja también alimenta la hoja de Agentes activos. |

## Estructura
```
index.html                    # las tres hojas
ACTUALIZAR_DATOS.bat/.command # doble clic: lee los CSV de source/ y regenera los datos
GUIA_ACTUALIZACION.md         # paso a paso para actualizar sin IA
config.json                   # año y fecha de corte
assets/css/ assets/js/        # estilos y código (core, cuartiles, metas, agentes, app)
data/                         # cuartiles.js, metas.js, vacaciones.js, info.js  (GENERADOS)
data/json/                    # cuartiles.json (historial de meses), metas.json
source/cuartiles/ metas/ vacaciones/   # aquí van los CSV exportados
scripts/                      # actualizar.py, comun.py, build_cuartiles.py, build_metas.py, build_vacaciones.py
```

## Actualizar datos
Lee **GUIA_ACTUALIZACION.md**: exportas los CSV, los guardas en `source/…` **con los nombres fijos** (`CUARTILES_ACTUAL.csv`,
`METAS_ACTUAL.csv`, `VACACIONES_0N_….csv`) reemplazando los anteriores, y haces doble clic en `ACTUALIZAR_DATOS`.

## Cómo se define “activo” y cómo se cruzan las fuentes
Activo = aparece en Cuartiles de noviembre (con supervisor) y en Metas. Cuartiles ↔ Vacaciones se une por
**correo**, Metas ↔ Vacaciones por **nómina**. En estos datos los 26 coinciden en las tres fuentes.

## Limitaciones de los datos de vacaciones
- El CSV no conserva el color del calendario. Cada `1` es un día marcado; el **tipo** (autorizada, no autorizada,
  permiso…) se infiere de los resúmenes por supervisor del mismo archivo solo cuando es inequívoco; si no, queda
  “sin clasificar” (por ejemplo, diciembre aún no está clasificado).
- La columna “DIAS SOLICITADOS” del archivo no siempre coincide con los días marcados; la ficha muestra ambas.
- Los días marcados incluyen sábados y domingos si así están en el archivo.
