# Una vecina que abría la bandeja veía un error del servidor

- **Fecha:** 2026-12-09
- **Integrante:** Kevin
- **Módulo:** auth y gestion (redirección según el rol, A6)
- **Pull request:** #133

## Qué pasó
La A6 agregó la pantalla `/bandeja`, la primera protegida por rol. Al revisar el pull request contra la app compilada, Neyan abrió `/bandeja` con la sesión de la vecina de los tests. La bandeja no se mostró, pero en su lugar apareció un error en inglés que pedía recargar, y recargar no lo arreglaba:

```
GET /bandeja → 200
"This page couldn’t load. A server error occurred. Reload to try again. ERROR 2532248730"
```

Le podía pasar a quien tuviera `/bandeja` guardado y volviera a ser vecino, o a quien abriera un enlace que le pasaron.

## Causa
La pantalla usaba `requerirRol("operador", "administrador")`. Esa función lanza `AccesoDenegado` cuando el usuario no tiene el rol. En una Server Action está bien: el error corta la acción antes de tocar la base. En una página, en cambio, nada atrapa ese error, y Next.js lo muestra como un error del servidor.

## Solución
Se agregó `requerirRolEnPantalla(...roles)` en `modules/auth/redirigir-segun-rol.ts`. Si el usuario tiene alguno de los roles, lo devuelve. Si no, lo lleva a la pantalla principal de su rol con `destinoSegunRol`: un vecino vuelve al mapa y un operador, a la bandeja. Sin sesión, va al ingreso. `PantallaBandeja` pasó a usarla.

Se agregaron tests de integración para cada caso y uno de punta a punta: la vecina que abre `/bandeja` termina en el mapa. Revirtiendo el arreglo, ese test falla.

**Regla para las demás pantallas:** las páginas protegidas por rol usan `requerirRolEnPantalla`. Las Server Actions siguen usando `requerirRol`. Ninguna de las dos va dentro de un `try/catch`, porque las dos cortan con un error a propósito. Está explicado en `docs/arquitectura.md`, sección 5. G3, G6 y la administración tienen que seguirla.

## ¿Intervino la IA?
Sí. La IA escribió la primera versión con `requerirRol` en la pantalla, copiando lo que hacen las Server Actions, y los tests de entonces solo probaban el ingreso con el rol correcto. El error lo encontró la revisión. La IA aplicó el arreglo que propuso Neyan, sumó los tests del caso contrario y documentó cuándo usar cada función.
