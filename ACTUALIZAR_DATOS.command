#!/bin/bash
# Doble clic en Mac (o: ./ACTUALIZAR_DATOS.command en Linux)
cd "$(dirname "$0")"
if command -v python3 >/dev/null 2>&1; then
  python3 scripts/actualizar.py
else
  echo "No se encontró Python 3. Instálalo desde https://www.python.org/downloads/"
fi
echo
read -n 1 -s -r -p "Presiona cualquier tecla para cerrar..."
