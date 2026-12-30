#!/bin/bash
# Arma los videos de la portada: montar_portada.sh <h|v> <carpeta> -> web/portada/{h,v}-{intro,bucle}.mp4 e imágenes fijas
# La construcción corre a 36 cuadros por segundo (8 s) y el bucle a 24 (8 s)
cd "$(dirname "$0")"; K=$1; D=$2; O=../web/portada; mkdir -p $O
X="-c:v libx264 -preset slow -crf 22 -pix_fmt yuv420p -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -g 48 -movflags +faststart -an"
[ "$(ls $D | grep -c jpg)" -ge 480 ] || { echo "faltan cuadros en $D"; exit 1; }
ffmpeg -v error -y -framerate 36 -start_number 0 -i $D/%04d.jpg -frames:v 288 $X $O/$K-intro.mp4 </dev/null
ffmpeg -v error -y -framerate 24 -start_number 288 -i $D/%04d.jpg -frames:v 192 $X $O/$K-bucle.mp4 </dev/null
ffmpeg -v error -y -i $D/0000.jpg -q:v 4 ../web/img/inicio-$K.jpg </dev/null; ffmpeg -v error -y -i $D/0288.jpg -q:v 3 ../web/img/portada-$K.jpg </dev/null; ls -la $O
