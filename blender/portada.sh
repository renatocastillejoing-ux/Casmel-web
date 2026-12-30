#!/bin/bash
# Portada completa: portada.sh <h|v>. Un cuadro con plantas, 480 sin ellas, la unión y los videos. Se puede cortar y retomar.
cd "$(dirname "$0")"; K=$1; [ $K = h ] && T="1440 810" || T="720 1280"
B="${BLENDER:-/c/Users/Developer/Documents/PROYECTOS/prueba Blender/.tools/blender-4.5.9-windows-x64/blender.exe}"; export MOTOR=eevee
f(){ "$B" -b obra.blend -P realismo.py -- $T 24 "$@" 2>&1 | grep --line-buffered -E "CUADRO|Error|line "; }
PLANTAS=0 f salida/lim_$K $(echo 0288; seq -f %04g 0 12 287; seq -f %04g 0 479 | grep -v 0288); PLANTAS=1 f salida/pl_$K 0288
python plantas.py salida/lim_$K salida/pl_$K/0288.jpg salida/fin_$K && bash montar_portada.sh $K salida/fin_$K
