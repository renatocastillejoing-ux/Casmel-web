# Web de CASMEL SAC

Web estática. El recorrido 3D se modela en Blender por código y se renderiza. La portada se reproduce una vez, hasta que el edificio queda terminado, y sigue en un bucle sin corte.
El estilo está en [ESTILO.md](ESTILO.md).

| Carpeta | Qué es |
|---|---|
| `web/` | La página lista para publicar |
| `web/portada/` | Videos de la portada para pantalla ancha (`h`) y celular (`v`): construcción y bucle |
| `web/servicios/` | Las siete animaciones de «Servicios ofrecidos» (video e imagen final) |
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
MOTOR=eevee bash b.sh render 1440 810 24 salida/prueba i9.6 c2.6
bash todo.sh
python convertir.py
```

- `armar` rehace `obra.blend` desde `obra.py` y `maquinas.py`. Los cambios hechos a mano en el .blend se pierden al rearmar.
- Para probar un instante: `i0` a `i9.6` es la construcción, `v0` a `v1` el alejamiento, `c0` a `c8` los oficios.
- `todo.sh` salta los cuadros que ya existen en `blender/salida/`. Para rehacerlos hay que borrarlos. Tarda unas 3 a 4 horas en un i7-1260P con gráficos Iris Xe.

## Portada

`realismo.py` parte de `obra.blend` y le pone cerros, campo, plantas y nubes. Los modelos de plantas son de Poly Haven (CC0) y se bajan aparte.

```
cd blender
node modelos.mjs
python cerros.py
MOTOR=eevee blender -b obra.blend -P realismo.py -- 1440 810 24 salida/port_h $(seq -f %04g 0 419)
bash montar_portada.sh h salida/port_h
```

## Animaciones de servicios

`revit.py` usa la misma `obra.blend` con aspecto de maqueta técnica; `montar_revit.sh` une color y aristas y arma los videos (necesita ffmpeg).

```
cd blender
blender -b obra.blend -P revit.py -- 1280 960 salida/revit 120 0,1,2,3,4,5,6
bash montar_revit.sh salida/revit 24
```

## Material del cliente

El brochure y los videos originales no están en este repositorio porque es público. Se guardan aparte.
La página lleva `noindex` hasta que CASMEL la apruebe.

## Servicios fotorrealistas (alternativa)

`servicios.py`, `s.sh`, `servicios.sh` y `servicios_video.py` generan otra versión de las siete animaciones, con acabado fotorrealista. La web usa las de `revit.py`. Ojo: `servicios_video.py` escribe en `web/servicios/` y reemplazaría las actuales.

## Publicación

Cada cambio en `main` se publica solo en https://casmel.vitrinaweb.pe con Cloudflare (`wrangler.jsonc`).
