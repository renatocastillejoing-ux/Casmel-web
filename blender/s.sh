#!/bin/bash
# s.sh <servicio 1..7> ancho alto muestras carpeta cuadros...|todo
B="${BLENDER:-/c/Users/Developer/Documents/PROYECTOS/prueba Blender/.tools/blender-4.5.9-windows-x64/blender.exe}"
cd "$(dirname "$0")"; "$B" -b obra.blend -P servicios.py -- "$@" 2>&1 | grep --line-buffered -E "Error|error|File \"|CUADRO|line "
