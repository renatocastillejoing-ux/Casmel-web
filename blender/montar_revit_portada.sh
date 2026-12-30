#!/bin/bash
# Une color y aristas de la portada de maqueta: montar_revit_portada.sh <carpeta> [cuadros por segundo] -> web/portada-revit/intro.mp4 y fin.jpg
cd "$(dirname "$0")"; D=$1; FPS=${2:-24}; O=../web/portada-revit; mkdir -p $O; S=$(ffprobe -v error -show_entries stream=width,height -of csv=s=x:p=0 $D/0000_c.png)
F="[2]format=gbrp,prewitt=scale=3,format=gray,curves=all='0/1 0.12/1 0.45/0.25 1/0.2',format=gbrp[l];[0][1]overlay=format=rgb:shortest=1,format=gbrp[c];[c][l]blend=all_mode=multiply"
ffmpeg -v error -y -f lavfi -i color=white:s=$S:r=$FPS -framerate $FPS -i $D/%04d_c.png -framerate $FPS -i $D/%04d_l.png -filter_complex "$F,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -preset slow -crf 20 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart -an $O/intro.mp4 </dev/null
ffmpeg -v error -y -sseof -0.1 -i $O/intro.mp4 -update 1 -q:v 3 $O/fin.jpg </dev/null; ls -la $O
