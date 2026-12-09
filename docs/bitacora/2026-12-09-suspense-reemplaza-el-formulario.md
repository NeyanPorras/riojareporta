# El formulario de ingreso desaparecía si se tocaba antes de tiempo

- **Fecha:** 2026-12-09
- **Integrante:** Nella
- **Módulo:** auth (pantalla de ingreso, A4)
- **Pull request:** (se completa al abrirlo)

## Qué pasó
La pantalla de ingreso pasaba todos los tests con `npm run dev`. Con la app compilada (`next start`, como en GitHub Actions), los tests que tocan los botones fallaban la primera vez y pasaban al reintentar: tocar "Entrar con correo electrónico" mostraba el formulario, pero un momento después volvían los dos botones y el formulario se perdía.

## Causa
El proyecto usa `cacheComponents`: Next.js prepara de antemano la parte fija de cada página. La pantalla lee el parámetro `?error=` de la dirección, que se conoce recién al pedir la página, así que esa parte tiene que ir dentro de un `<Suspense>`.

La primera versión ponía **los botones** dentro del `<Suspense>`, con los mismos botones como `fallback`. Para React, el `fallback` y el contenido que llega después son componentes distintos: cuando llega la dirección, reemplaza uno por otro y se pierde el estado. Si el usuario ya había tocado un botón, lo que eligió desaparecía. En modo desarrollo no se veía, porque ahí la página no se prepara de antemano.

## Solución
Dentro del `<Suspense>` quedó solo el aviso de error de Google, que no tiene estado. Los botones y el formulario quedaron afuera, así que nunca se reemplazan.

Se comprobó corriendo los tests de punta a punta contra la app compilada cuatro veces seguidas, sin reintentos: pasaron todas.

**Regla para las demás pantallas:** con `cacheComponents`, lo que tiene estado (formularios, selecciones, filtros) no va dentro de un `<Suspense>` cuyo `fallback` sea otra copia de lo mismo. Dentro del `<Suspense>` va solo lo que depende del pedido.

## ¿Intervino la IA?
Sí. La IA escribió la primera versión con los botones dentro del `<Suspense>`. Los tests de punta a punta contra la app compilada mostraron el problema como fallas intermitentes, y la IA identificó la causa en lugar de aceptar los reintentos.
