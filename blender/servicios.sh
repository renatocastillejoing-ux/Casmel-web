#!/bin/bash
# Renderiza las animaciones de los servicios que se indiquen. Se puede cortar y volver a lanzar: salta lo que ya existe.
# Uso: bash servicios.sh 1 2 3   (uno solo a la vez: dos saturan los gráficos integrados)
cd "$(dirname "$0")"
for p in mitad todo; do for i in "$@"; do bash s.sh $i 1080 810 12 salida/servicios $p; done; done
