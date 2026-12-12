# Drizzle crea la columna de ubicación sin SRID

- **Fecha:** 2026-12-08
- **Integrante:** Victor
- **Módulo:** base técnica
- **Pull request:** #93

## Qué pasó
Al definir `reclamo.ubicacion` con la columna `geometry` de Drizzle y la opción `srid: 4326`, la migración generada creaba `geometry(point)`, sin sistema de coordenadas. No hubo ningún error ni aviso.

## Causa
La columna `geometry` de Drizzle ORM (0.45) acepta la opción `srid` pero no la usa: siempre devuelve `geometry(point)` como tipo SQL.

Sin el SRID 4326, PostGIS no sabe que los puntos son coordenadas GPS, y la búsqueda de reclamos cercanos (M8) no podría medir la distancia en metros.

## Solución
Se creó el tipo de columna `puntoGps` en `src/shared/db/punto-gps.ts`, con `customType` de Drizzle: declara `geometry(point, 4326)`, guarda los puntos con su SRID y los lee con la misma función que usa Drizzle. Un test unitario comprueba el tipo SQL y la lectura y escritura de un punto.

También se comprobó contra la base real que PostGIS rechaza un punto con otro SRID y que mide bien la distancia: un reclamo a 25 m da 24,9 m y uno a 40 m da 39,8 m.

## ¿Intervino la IA?
Sí. El esquema lo escribió la IA con la columna `geometry` de Drizzle, y el problema apareció al revisar la migración generada. La IA lo corrigió con el tipo propio.
