# Manual de usuario — Mapa y adhesiones

Esta sección explica el mapa con los reclamos de la ciudad (pantalla 2, Mapa) y lo que se ve al tocar uno (pantalla 3, Detalle de reclamo), donde podés decir "Yo también" para sumarte a un reclamo de otro vecino. Las dos pantallas son públicas: se pueden mirar sin entrar a la app. Para sumarte a un reclamo, en cambio, hace falta entrar como vecino.

## Pantalla 2, Mapa

<img src="capturas/mapa.png" alt="Mapa de la ciudad con los pines de los reclamos, los botones de categoría arriba, el botón Nuevo reclamo y la barra de pestañas" width="280">

Es la pantalla principal del vecino: al entrar a la app llegás acá. De arriba hacia abajo tiene:

- el nombre de la app, "RiojaReporta";
- los botones para filtrar por categoría (ver [Filtrar por categoría](#filtrar-por-categoría));
- la leyenda con el color de cada estado;
- el mapa de la ciudad, con un pin por cada reclamo;
- el botón "+ Nuevo reclamo", para hacer uno (ver [Nuevo reclamo](nuevo-reclamo-y-mis-reclamos.md#pantalla-4-nuevo-reclamo));
- la barra de pestañas: "Mapa", "Mis reclamos" y "Perfil".

El mapa se abre centrado en la plaza 25 de Mayo, con toda la ciudad a la vista. Para moverlo, arrastralo con el dedo; para acercarte o alejarte, usá dos dedos (en la computadora, la rueda del mouse).

Cada pin es un reclamo de un vecino, en el lugar que marcó. Están todos los reclamos, en cualquier estado, salvo los anulados. El color del pin dice en qué estado está el reclamo, como muestra la leyenda de arriba del mapa: azul para Recibido, naranja para En proceso, verde para Resuelto y rojo para Rechazado. Los pines no dicen de qué es cada reclamo: para verlo, tocá el pin y se abre su detalle (ver [Pantalla 3](#pantalla-3-detalle-de-reclamo)). Con un lector de pantalla, cada pin se lee con su número, su categoría y su estado, por ejemplo "Reclamo 128: Bache, En proceso".

Para hacer un reclamo hay que entrar a la app: sin una sesión iniciada, "+ Nuevo reclamo" lleva a la pantalla de ingreso (ver [Ingreso y perfil](ingreso-y-perfil.md)). Los reclamos los hacen solo los vecinos: a un operador o un administrador, el botón lo lleva a la bandeja.

### Filtrar por categoría

<img src="capturas/mapa-filtro.png" alt="El mapa filtrado por la categoría Bache, con el botón Bache marcado" width="280">

Arriba del mapa hay un botón por cada categoría, como "Bache" o "Alumbrado", y "Todos". Si no entran todos, deslizalos hacia el costado.

1. Tocá una categoría: el mapa muestra solo los reclamos de esa categoría, y su botón queda marcado.
2. Para volver a ver todos los reclamos, tocá "Todos".

El filtro queda en la dirección de la página: si abrís un reclamo y volvés con el botón para ir atrás del celular o del navegador, el mapa sigue filtrado. También podés compartir esa dirección para que otro vea el mismo filtro. En cambio, "← Volver al mapa", en el detalle del reclamo, vuelve al mapa con todos los reclamos.

Si una categoría no tiene reclamos, el mapa queda sin pines y arriba aparece un aviso, por ejemplo "No hay reclamos de Basural.". Si todavía no hay ningún reclamo, dice "Todavía no hay reclamos.".

### Si el mapa no carga

Las calles del mapa se descargan de internet. Si no se pueden descargar, por ejemplo porque no hay conexión, aparece el aviso "No se pudo cargar el mapa. Revisá tu conexión y volvé a abrir la página." Cuando vuelva la conexión, volvé a abrir la página.

## Pantalla 3, Detalle de reclamo

<img src="capturas/detalle-reclamo.png" alt="Detalle de un reclamo de bache con la foto, la categoría, el estado, la dirección, las adhesiones y el botón Yo también" width="280">

Se abre al tocar un pin del mapa. Arriba dice el número del reclamo, por ejemplo "Reclamo 131", y abajo están:

- las fotos del reclamo; si tiene más de una, deslizalas hacia el costado;
- los datos: "Categoría", "Estado", "Dirección" y "Adhesiones", es decir cuántos vecinos se sumaron;
- el botón "Yo también" (ver [Sumarte a un reclamo](#sumarte-a-un-reclamo-yo-también)), según quién lo mira.

Si el vecino no escribió una dirección, en "Dirección" dice "Sin dirección cargada": el lugar es el del pin en el mapa. El detalle no dice quién hizo el reclamo ni muestra su descripción: eso lo ve solo quien lo hizo, en [Mis reclamos](nuevo-reclamo-y-mis-reclamos.md#pantalla-6-detalle-de-mi-reclamo).

En "Adhesiones" dice "Todavía nadie adhirió", "1 vecino adhirió" o, con más vecinos, la cantidad: por ejemplo, 3 vecinos adhirieron.

"← Volver al mapa" vuelve a la pantalla principal.

### Sumarte a un reclamo ("Yo también")

<img src="capturas/detalle-reclamo-adherido.png" alt="Detalle del reclamo después de tocar Yo también: el botón marcado, el aviso Adheriste a este reclamo y 1 vecino adhirió" width="280">

Si el problema también te afecta, sumate al reclamo en lugar de hacer otro igual. Cada vecino que se suma es una adhesión: la municipalidad ve cuántos vecinos tienen el mismo problema, y su bandeja ordena los reclamos por esa cantidad, así ve primero los que afectan a más gente.

1. Abrí el reclamo desde el mapa, o con "Ver y adherir" si la app te avisó de un reclamo igual cerca al hacer uno nuevo (ver [Si ya hay un reclamo igual cerca](nuevo-reclamo-y-mis-reclamos.md#si-ya-hay-un-reclamo-igual-cerca)).
2. Tocá "Yo también".
3. El botón queda marcado con ✓, aparece "Adheriste a este reclamo." y la cantidad de "Adhesiones" sube en uno.

Cada vecino se suma una sola vez a cada reclamo, y la adhesión no se puede quitar. Si volvés a abrir el reclamo, el botón sigue marcado.

Lo que aparece en el lugar del botón depende de quién mira el reclamo y de su estado:

| Quién mira | Qué ve |
|---|---|
| Un vecino, en un reclamo Recibido o En proceso | El botón "Yo también". |
| Un vecino que ya se sumó | El botón marcado y "Adheriste a este reclamo." |
| El vecino que hizo el reclamo | "No podés adherir a tu propio reclamo.": ya cuenta como quien lo hizo. |
| Alguien sin una sesión iniciada | Una invitación a entrar: tocá "Ingresá", entrá, y volvés a este reclamo para tocar "Yo también". |
| Cualquiera, en un reclamo Resuelto o Rechazado | Nada, salvo quien ya se había sumado, que sigue viendo el botón marcado: el reclamo ya no se atiende, así que sumarse no ayuda. |
| Un operador o un administrador de la municipalidad | Nada: las adhesiones son de los vecinos. |
