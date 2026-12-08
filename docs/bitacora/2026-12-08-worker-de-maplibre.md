# El mapa no se dibujaba porque MapLibre no encontraba su worker

- **Fecha:** 2026-12-08
- **Integrante:** Nella
- **Módulo:** mapa (componente base, M1)
- **Pull request:** #91

## Qué pasó
Con el componente `Mapa` terminado, los tests, el lint y el build pasaban, pero en el navegador el mapa quedaba vacío: se veía el crédito de OpenStreetMap y nada más. La consola mostraba `Worker failed to load` y que el servidor había respondido HTML en lugar de JavaScript.

## Causa
MapLibre procesa las teselas del mapa en un *worker*, un hilo aparte del navegador. Desde la versión 6, ese worker es un archivo separado (`maplibre-gl-worker.mjs`), y MapLibre calcula su dirección a partir de la ubicación de su propio código. Una vez empaquetado por Turbopack, ese cálculo apuntaba a la raíz del sitio (`/`), que devuelve la página HTML.

Los tests no lo detectaron porque corren en Node, donde no hay navegador ni WebGL para dibujar el mapa.

## Solución
Se le indica a MapLibre dónde está el worker con `setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString())`, como recomienda su documentación para Turbopack. Turbopack reconoce ese patrón y publica el archivo en `/_next/static/media/`.

Se comprobó en el navegador con `npm run dev` y con `next start`: el mapa se dibuja centrado en La Rioja y la consola no muestra errores.

## ¿Intervino la IA?
Sí. La IA escribió el componente sin configurar el worker, siguiendo el ejemplo básico de MapLibre, que no lo necesita fuera de un empaquetador. El error apareció al probar la pantalla en el navegador, y la solución salió de la documentación de MapLibre para Turbopack.
