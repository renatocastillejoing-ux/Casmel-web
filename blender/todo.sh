#!/bin/bash
# Renderiza la secuencia completa. Se puede cortar y volver a lanzar: salta lo que ya existe.
cd "$(dirname "$0")"; export MOTOR=eevee
bash b.sh render 1440 810 24 salida/h cinta 8
bash b.sh render 720 1280 24 salida/v cinta 8
bash b.sh render 1440 810 24 salida/h cinta 2
bash b.sh render 720 1280 24 salida/v cinta 2
bash b.sh render 1440 810 24 salida/h cinta 1
