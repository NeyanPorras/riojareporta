# Un error en `register` no frena el servidor de Next.js

- **Fecha:** 2026-12-13
- **Integrante:** Kevin
- **Módulo:** auth / base técnica
- **Pull request:** # (se completa al abrirlo; issue #170)

## Qué pasó
Para que la app no arranque en producción con la clave de `.env.example` (#170), la primera versión de `src/instrumentation.ts` llamaba a `comprobarClaveDeProduccion` en `register` y dejaba que el error se propagara. Con `npm run build` y `npm run start`, el servidor **no se cayó**: mostró `✓ Ready`, quedó escuchando en el puerto y respondió **500** a todos los pedidos, con este error en el registro:

```
Failed to prepare server Error: An error occurred while loading instrumentation hook: BETTER_AUTH_SECRET tiene la clave de .env.example…
```

La app no servía, pero un servicio de hosting que solo revisa que el proceso esté vivo la habría dado por arrancada.

## Causa
Next.js 16.5 atrapa el error de `register`, lo muestra en el registro y sigue con el servidor prendido. No termina el proceso.

## Solución
El código que corre al arrancar pasó a `src/instrumentation-node.ts`: si la comprobación falla, muestra el mensaje y llama a `process.exit(1)`. `register` lo importa solo cuando `NEXT_RUNTIME` es `nodejs`, como indica la guía de instrumentación de Next.js. Si se escribe `process.exit` directo en `instrumentation.ts`, la compilación avisa que no existe en el runtime de Edge, porque ese archivo también se compila para Edge.

Se comprobó con la app compilada:
- Con la clave de ejemplo, `next start` termina con código 1 y muestra el mensaje.
- Con una clave propia, arranca y `/ingreso` responde 200.
- En desarrollo, con la clave de ejemplo, `next dev` responde 200.

## ¿Intervino la IA?
Sí. La IA escribió la primera versión, que lanzaba el error en `register`, suponiendo que eso frenaba el servidor. Al probarla con la app compilada se vio que no, y la IA la cambió a `process.exit(1)` en un archivo solo para Node.
