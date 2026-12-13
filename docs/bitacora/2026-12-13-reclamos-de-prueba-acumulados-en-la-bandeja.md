# El test de los filtros de la bandeja fallaba porque se acumulaban reclamos de prueba

- **Fecha:** 2026-12-13
- **Integrante:** Kevin
- **Módulo:** gestion (G4) / tests de punta a punta
- **Pull request:** # (se completa al abrirlo; issue #210)

## Qué pasó
El test "con el teclado, cada flecha cambia el estado y el foco sigue en el selector" (`e2e/bandeja.spec.ts`) fallaba de vez en cuando en celular, en corridas completas: después de la flecha, la dirección no cambiaba a `?estado=recibido` en los 5 segundos que espera el `expect`.

## Causa
No era el foco, como suponía el issue. Con el procesador del navegador frenado 8 veces (Chrome DevTools, `Emulation.setCPUThrottlingRate`), el test fallaba siempre. La traza mostró que la flecha sí funcionaba: la pantalla pedía `/bandeja?estado=recibido` y el servidor respondía en 65 ms. Pero el filtro cambia la dirección con `router.replace` dentro de una transición, y la dirección cambia recién cuando React termina de dibujar la tabla nueva.

La tabla era enorme. La bandeja del operador de prueba tenía 473 reclamos, y la pantalla los muestra todos. Eran reclamos de prueba que quedaron de corridas cortadas antes de su `afterAll` (bandeja, mapa y Mis reclamos): en la base de desarrollo había 907, todos de prueba. Tiempo hasta que cambia la dirección:

| Navegador frenado | Con 473 reclamos | Sin los que quedaron |
|---|---|---|
| 1 vez | ~540 ms | ~240 ms |
| 4 veces | 3,4 a 4,6 s | ~0,5 s |
| 8 veces | 12 a 16 s (falla) | ~1,3 s |

En GitHub Actions la base arranca vacía, por eso no pasa ahí.

## Solución
`preparar-base.ts`, antes de empezar, borra los reclamos de prueba que quedaron y a sus usuarios (`e2e/reclamos-de-prueba-que-quedaron.ts`). Los reconoce por el id que les ponen los scripts ("e2e-…") y por el correo de prueba de las vecinas que registran para tener reclamos propios. Es lo mismo que ya hacía con los datos de administración ("E2E ").

## ¿Intervino la IA?
Sí. La IA no lo pudo reproducir con la carga normal, así que frenó el navegador con Chrome DevTools para provocarlo, midió el tiempo hasta que cambia la dirección y encontró la acumulación al contar las filas de la bandeja.
