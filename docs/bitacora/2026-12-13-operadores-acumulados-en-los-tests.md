# Los tests de Operadores fallaban porque los tests acumulaban operadores

- **Fecha:** 2026-12-13
- **Integrante:** Kevin
- **Módulo:** gestion (G10) / tests de punta a punta
- **Pull request:** # (se completa al abrirlo; issue #206)

## Qué pasó
Al repetir `e2e/administracion.spec.ts` con `--repeat-each=10` en la computadora, los dos tests de Operadores fallaban de vez en cuando:
- "llega desde Áreas…" no encontraba la navegación "Secciones de administración": la pantalla estaba en blanco.
- "hace operador a un vecino…" no encontraba la fila del operador después de guardar: `locator resolved to 0 elements`.

En la traza, el pedido que trae la tabla de Operadores seguía sin terminar a los 5 segundos que espera cada `expect`. Los tests de Áreas y Categorías, que navegan igual, no fallaban. Solos, los de Operadores pasaban siempre.

## Causa
Cada corrida de los tests de punta a punta registra un "Operador de prueba" (`e2e/preparar-base.ts`) y nunca lo borraba. La base de desarrollo tenía 85. La tabla de Operadores muestra todos, con un formulario "Dar de baja" por fila, y la página pesaba 550 KB, contra 56 KB de Áreas o Categorías. Con muchos tests a la vez contra un solo servidor, mandarla tardaba más de 5 segundos.

Se comprobó con una base nueva y separada, con 24 procesos y el archivo repetido 10 veces:
- **con 1 operador**, pasaron 300 de 300 tests;
- **con 85 operadores**, fallaron 5 tests de Operadores en dos corridas.

En GitHub Actions no pasa, porque ahí la base arranca vacía en cada corrida.

## Solución
`preparar-base.ts`, antes de registrar el operador nuevo, vuelve vecinos a los de corridas anteriores. Los reconoce por el nombre "Operador de prueba" y por el correo de prueba (`e2e-operador-…@ejemplo.com`), así que no toca otros usuarios. No se borran, porque pueden figurar en el historial de reclamos de prueba.

Con este cambio y el de #205, el archivo pasó 150 de 150 con `--repeat-each=10` tres veces seguidas, y bajó de 1,1 minutos a 52 segundos.

## ¿Intervino la IA?
Sí. La IA buscó primero trabas en la base y pedidos colgados, que no eran la causa. Midió el peso de cada página y encontró la diferencia. Después lo confirmó con la base separada, con 1 y con 85 operadores.
