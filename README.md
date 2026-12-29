# Web de CASMEL SAC

Web estática. El recorrido 3D se modela en Blender por código, se renderiza a cuadros y el scroll elige qué cuadro mostrar.
El estilo está en [ESTILO.md](ESTILO.md).

| Carpeta | Qué es |
|---|---|
| `web/` | La página lista para publicar |
| `web/cuadros/h` y `v` | Cuadros para pantalla ancha y para celular |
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

## Material del cliente

El brochure y los videos originales no están en este repositorio porque es público. Se guardan aparte.
La página lleva `noindex` hasta que CASMEL la apruebe.
