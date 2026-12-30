# Web de CASMEL SAC

Web estática. Las escenas 3D se modelan en Blender por código. La portada muestra la construcción del edificio; debajo, cada uno de los siete servicios tiene su propia animación.
El estilo está en [ESTILO.md](ESTILO.md).

| Carpeta | Qué es |
|---|---|
| `web/` | La página lista para publicar |
| `web/cuadros/h` y `v` | Construcción de la portada, para pantalla ancha y para celular |
| `web/servicios/` | Un video por servicio, con su imagen inicial y final |
| `blender/` | Escena (`obra.blend`) y los programas que la arman y renderizan |
| `web-fuente/` | Geometría base y servidor local |

## Seguir en otra computadora

```
git clone https://github.com/renatocastillejoing-ux/Casmel-web.git
cd Casmel-web/web-fuente
npm install
npm run ver
```

Abre `http://localhost:4173`. Para cambiar textos, estilos u obras se editan `web/index.html`, `web/estilos.css` y `web/pagina.js`; no hace falta Blender.

## Cambiar la escena 3D

Se necesita Blender 4.5, Git Bash y Python con Pillow. Antes indica dónde está Blender: `export BLENDER="/c/ruta/blender.exe"`.

```
cd web-fuente && npm run exportar && cd ../blender
bash b.sh armar
MOTOR=eevee bash b.sh render 1440 810 24 salida/prueba i9.6
bash todo.sh
python convertir.py
bash servicios.sh 1 2 3 4 5 6 7
python servicios_video.py
```

- `armar` rehace `obra.blend` desde `obra.py` y `maquinas.py`. Los cambios hechos a mano en el .blend se pierden al rearmar.
- Para probar un instante de la portada: `i0` a `i9.6`. De un servicio: `bash s.sh 3 800 600 12 salida/prueba 0 72 143` (servicio 3, tres cuadros).
- Cada servicio está en `blender/servicios.py`, en su propia clase: cámara, piezas y movimiento. Dura 6 segundos a 24 cuadros por segundo.
- `servicios.sh` renderiza primero la mitad de los cuadros de todos; con eso `servicios_video.py` ya arma videos a 12 por segundo. Completo tarda unas 4 horas. No conviene lanzar dos a la vez en gráficos integrados.
- `todo.sh` hace también el alejamiento y el recorrido anterior, que la web ya no usa. Salta los cuadros que ya existen en `blender/salida/`. Para rehacerlos hay que borrarlos. Tarda unas 3 a 4 horas en un i7-1260P con gráficos Iris Xe.

## Material del cliente

El brochure y los videos originales no están en este repositorio porque es público. Se guardan aparte.
La página lleva `noindex` hasta que CASMEL la apruebe.
