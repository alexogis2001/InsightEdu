# Cómo actualizar los datos (sin IA, en 4 pasos)

## Una sola vez
Instala **Python 3** desde <https://www.python.org/downloads/> (en Windows marca **“Add Python to PATH”**). No hay que instalar nada más.

## Cada vez que quieras actualizar
1. **Exporta los CSV** desde Google Sheets: abre la pestaña → *Archivo → Descargar → Valores separados por comas (.csv)*. Se exporta la pestaña que tengas abierta.

   | Qué exportar | Pestaña | Guardarlo en la carpeta **con este nombre exacto** |
   |---|---|---|
   | Cuartiles | “CUARTILES - GERENCIA 2026”, pestaña del **mes en curso** | `source/cuartiles/CUARTILES_ACTUAL.csv` |
   | Metas | “METAS INDIVIDUALES DE AGENTES …”, pestaña **META INDIVIDUAL DIPLOMADOS** | `source/metas/METAS_ACTUAL.csv` |
   | Vacaciones | “VACACIONES …”, pestaña **Vacaciones Asesores** del bimestre que cambió | `source/vacaciones/VACACIONES_0N_XXX-XXX.csv` (ver lista abajo) |

   Vacaciones, un archivo fijo por bimestre:
   `VACACIONES_01_ENE-FEB.csv`, `VACACIONES_02_MAR-ABR.csv`, `VACACIONES_03_MAY-JUN.csv`,
   `VACACIONES_04_JUL-AGO.csv`, `VACACIONES_05_SEP-OCT.csv`, `VACACIONES_06_NOV-DIC.csv`.

   Cada actualización es **reemplazar** el archivo que ya existe con el mismo nombre. No cambies el nombre al exportar (si el navegador agrega `_1` o `(1)`, cámbialo al nombre de la tabla antes de copiarlo).
2. **Copia** el CSV a la carpeta y **reemplaza** el archivo anterior. Si queda un archivo con otro nombre del mismo mes, el programa usa el más reciente y te avisa.
3. **Doble clic** en `ACTUALIZAR_DATOS.bat` (Windows) o `ACTUALIZAR_DATOS.command` (Mac). Espera a ver **LISTO**.
   También sirve: `python3 scripts/actualizar.py` desde una terminal.
4. **Abre `index.html`** (o recárgalo con Ctrl+F5). Al final de la página dice cuándo se generaron los datos y si hubo avisos.

## Qué se conserva y qué se reemplaza
- **Cuartiles:** `CUARTILES_ACTUAL.csv` es el mes en curso. Los meses anteriores se guardan en `data/json/cuartiles.json`. Ese JSON es el historial: **no lo borres**. Al empezar un mes nuevo, reemplaza `CUARTILES_ACTUAL.csv` con el del mes nuevo y el anterior queda guardado.
- **Metas:** el CSV trae todo el historial; cada corrida reemplaza todo. Al empezar un mes nuevo, la hoja agrega su columna y el sitio la detecta.
- **Vacaciones:** se leen **todos** los archivos de `source/vacaciones/`; **no borres** los de bimestres anteriores.
- **Agente activo** = aparece en Cuartiles del mes en curso **y** en Metas. Se cruzan por correo (Cuartiles ↔ Vacaciones) y por nómina (Metas ↔ Vacaciones).

## Fecha de corte (`config.json`)
```json
{ "anio": 2026, "corte": null, "semana_corte": null }
```
- `corte`: `null` (recomendado) = la página usa **la fecha de hoy cada vez que la abres**, sin volver a correr nada. Para fijarla: `"corte": "2026-11-26"` (también `python3 scripts/actualizar.py --corte 2026-11-26`).
- Cuartiles muestra la **semana en curso** a esa fecha (la última que ya empezó), con las ventas acumuladas al día. Si el mes de los datos ya terminó, muestra su última semana. La semana en curso se verá con menor alcance hasta que cierre.
- `semana_corte`: pon un número (1 a 5) solo si quieres forzar una semana; por defecto déjalo en `null`.
- Metas usa el día del mes de la fecha de corte para proyectar (se puede ajustar en la propia hoja).
- `anio`: año de los calendarios de vacaciones.

## Si algo sale mal
| Mensaje | Qué hacer |
|---|---|
| `No encontré ningún CSV en source/…` | La carpeta está vacía: copia el CSV. |
| `… no parece el archivo de metas / cuartiles / vacaciones` | Exportaste otra pestaña. En cuartiles, A1 debe decir el mes y la fila 4 `NOMBRE`/`CORREO`; en metas, la fila 1 debe tener `NOMINA`; en vacaciones, la fila 7 trae los meses y la fila 9 `NOMINA`. |
| `La fecha de corte … no es válida` | Usa `AAAA-MM-DD`. |
| `Agentes activos SIN registro en los archivos de vacaciones` | Esos agentes no están en el CSV de vacaciones (alta nueva, nómina distinta…). Se muestran sin días. |
| `En Metas pero no en Cuartiles…` | Esa persona no cuenta como activa hasta que esté en ambos. |
| `Sin supervisor/LAP…` | Falta en Metas (columnas SUPERVISOR/LAP). Aparecerá como “fuera de plantilla”. |
| La página se ve igual | Recarga con Ctrl+F5. |
| Se ve sin gráficas | Las gráficas y las fuentes cargan desde internet (Chart.js CDN). |

Si el programa se detiene, **no modifica** el paso que falló: lo anterior sigue funcionando. Los archivos `data/*.js` los genera el programa; no los edites a mano.

## Notas
- Excel en español guarda CSV con `;`: el programa lo detecta (también UTF-8 o Windows-1252).
- El CSV de vacaciones no guarda los colores del calendario; el tipo de ausencia se deduce cuando es inequívoco y, si no, queda “sin clasificar”.
- Para empezar un año nuevo: copia el proyecto, borra `data/json/cuartiles.json`, cambia `anio` y carga los CSV nuevos.

## Acceso (login)
- Usuario = correo; contraseña = nombre + primer apellido + 3 números (ver `source/usuarios/LEEME.txt`). Agentes: salen solos de Metas. Supervisores y coordinador: `source/usuarios/PERSONAL.csv`.
- Agente → solo Mi perfil con sus datos · Supervisor → todas las hojas, solo su equipo (se une por el campo Supervisor de Metas) · Coordinador → todo.
- `ACTUALIZAR_DATOS` crea los accesos de agentes nuevos y conserva las contraseñas existentes.
- Altas, cambios, bajas y contraseñas: hazlos en la pestaña **Crear usuarios** (solo administrador). La página genera las líneas para `source/usuarios/PERSONAL.csv`; pégalas ahí, guarda y corre `ACTUALIZAR_DATOS`. Una cuenta dada de baja (`activo = no`) no puede entrar, pero no se borra. `source/usuarios/CREDENCIALES.csv` tiene las contraseñas en claro: no lo publiques.
- Límite importante: este login funciona en el navegador. Los archivos `data/*.js` siguen siendo legibles por quien tenga acceso al sitio. Para protección real, publica el sitio detrás de un acceso del servidor (por ejemplo Cloudflare Access o la contraseña de tu hosting) o pasa los datos a un backend.
