#!/bin/bash
# b.sh armar | b.sh render ancho alto muestras carpeta cuadros...
B="${BLENDER:-/c/Users/Developer/Documents/PROYECTOS/prueba Blender/.tools/blender-4.5.9-windows-x64/blender.exe}"
cd "$(dirname "$0")"
if [ "$1" = armar ]; then "$B" -b --factory-startup -P obra.py -- armar 2>&1 | grep --line-buffered -E "Error|error|File|ARMADO"; else "$B" -b obra.blend -P obra.py -- "$@" 2>&1 | grep --line-buffered -E "Error|error|File \"|CUADRO"; fi
