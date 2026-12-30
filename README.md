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

La cámara está fija y de frente. `construccion.py` arma la obra pieza por pieza (columnas, losas, paneles, ventanas, triángulos y letras) y `estructura.py` define el edificio terminado. Son 480 cuadros por formato: 288 de construcción, que corren a 36 por segundo (8 s), y 192 del bucle, a 24 (8 s).

```
cd blender
node modelos.mjs      # una vez: plantas y texturas de Poly Haven (CC0)
python cerros.py      # una vez: los cerros
bash portada.sh v     # celular: render completo, retomable, y videos
bash portada.sh h     # pantalla ancha
```

Para cambiar solo la velocidad de la construcción basta con editar `-framerate 36` en `montar_portada.sh` y volver a armar con `bash montar_portada.sh v salida/fin_v` (y `h`); no hace falta renderizar. Las plantas se renderizan una sola vez y `plantas.py` las une a cada cuadro. No conviene lanzar dos renders a la vez.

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
