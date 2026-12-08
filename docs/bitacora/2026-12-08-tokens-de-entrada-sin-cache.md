# El registro de tokens de entrada omitía la caché

- **Fecha:** 2026-12-08
- **Integrante:** Victor (lo detectó al registrar B3) y Nella (corrección)
- **Módulo:** documentación (registro de uso de IA)
- **Pull request:** #88

## Qué pasó
`docs/uso-ia.md` indicaba copiar de ccusage "los tokens de entrada". Al registrar la tarea B3 (PR #86), la columna *Input* mostraba 28 tokens, aunque la sesión había procesado más de un millón y medio de tokens de entrada.

## Causa
En ccusage, la columna *Input* cuenta solo la entrada que **no** pasó por la caché. Claude Code envía casi todo el contexto a través de la caché, que aparece en dos columnas aparte: *Cache Create* (lo escrito en caché) y *Cache Read* (lo leído de caché). En B3: 28 sin caché, 13.794 escritos en caché y 1.641.257 leídos de caché.

Si cada integrante copiaba solo *Input*, el informe iba a mostrar un consumo de entrada casi nulo, muy lejos del real.

## Solución
Se definió que **entrada = Input + Cache Create + Cache Read**, anotada con su desglose, y **salida = Output**. Se descartó usar *Total Tokens* porque mezcla entrada y salida, que la plantilla y el informe registran por separado.

En la revisión también se agregó recomendar una sesión de Claude Code por tarea, porque ccusage cuenta por sesión.

## ¿Intervino la IA?
Sí. La instrucción ambigua la redactó la IA al documentar el uso de ccusage (PR #85). La detectó un integrante al comparar los números de su sesión.
