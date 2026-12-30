#!/bin/bash
# Une color y aristas y arma los videos: montar_revit.sh <carpeta de revit.py> <cuadros por segundo> -> web/servicios/N.mp4 y N.jpg
cd "$(dirname "$0")"; D=$1; FPS=${2:-24}; mkdir -p ../web/servicios
F="[2]format=gbrp,prewitt=scale=3,format=gray,curves=all='0/1 0.12/1 0.45/0.25 1/0.2',format=gbrp[l];[0][1]overlay=format=rgb:shortest=1,format=gbrp[c];[c][l]blend=all_mode=multiply"
uno(){ i=$1; S=$(ffprobe -v error -show_entries stream=width,height -of csv=s=x:p=0 $D/$i/$(ls $D/$i | grep _c | head -1)); U=$(ls $D/$i | grep _c | tail -1 | cut -c1-4)
  ffmpeg -v error -y -f lavfi -i color=white:s=$S:r=$FPS -framerate $FPS -i $D/$i/%04d_c.png -framerate $FPS -i $D/$i/%04d_l.png -filter_complex "$F,tpad=stop_mode=clone:stop_duration=1.2,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -preset slow -crf 23 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -g $FPS -movflags +faststart -an ../web/servicios/$i.mp4 </dev/null
  ffmpeg -v error -y -sseof -0.2 -i ../web/servicios/$i.mp4 -frames:v 1 -q:v 3 ../web/servicios/$i.jpg </dev/null; }
for i in $(ls $D | grep -E '^[1-7]$'); do uno $i & done; wait; ls -la ../web/servicios
