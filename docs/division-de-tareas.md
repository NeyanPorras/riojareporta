# RiojaReporta — División de tareas

> Estado: **aprobado por el grupo** (07/12/2026). Reemplaza la división anterior de 23 tareas.
> Actualizado el 07/12/2026: las tareas ya no tienen responsable fijo; ver [Cómo se reparten las tareas](#cómo-se-reparten-las-tareas).
> Los tiempos son **estimativos**: indican cuántos días de trabajo debería llevar cada tarea, no una fecha de entrega. Sirven para que cada uno sepa si va bien o si se trabó y conviene pedir ayuda.

## Qué es una tarea atómica

- **Un solo resultado verificable**, que se describe en una oración.
- **Un pull request por tarea.**
- **Entre medio día y un día de trabajo.** Si lleva más, se divide en tareas nuevas.
- **Un criterio de terminado comprobable**, no una opinión.
- Incluye sus tests, cuando corresponde.

Cada tarea es un issue del repositorio y una tarjeta del tablero del proyecto. La forma de trabajar (ramas, commits, pull requests y revisión) está en [CONTRIBUTING.md](../CONTRIBUTING.md).

## Cómo se reparten las tareas

Las tareas **no tienen responsable fijo**: todos trabajan en todos los módulos. Así nadie concentra la base técnica ni queda como único conocedor de una parte del código, y si alguien se demora, otro puede continuar.

1. **Se toma la próxima tarea disponible:** una cuyas dependencias estén terminadas, empezando por las de prioridad alta.
2. **Al empezarla, cada uno se asigna el issue** y lo mueve a *En curso*. La asignación indica quién la está haciendo ahora, no de quién es.
3. **Una tarea a la vez por persona.** No se reservan tareas para más adelante.
4. **Se rota de módulo:** si hay varias tareas disponibles, se prefiere una de un módulo en el que uno todavía no trabajó.
5. **La revisión también rota:** se pide revisión a quien menos haya revisado ese módulo.

El aporte de cada integrante queda registrado en GitHub: autor y revisor de cada pull request.

### Equilibrio de carga

Para que nadie haga mucho más que el resto, la carga se mide en **días estimados**, no en cantidad de tareas, porque no todas pesan lo mismo.

- **Cupo de referencia:** unos 9 días por persona (36,5 días entre cuatro integrantes).
- **Regla de turno:** antes de tomar una tarea, cada uno compara sus días acumulados con los de quien menos lleva. Si le saca **más de 2 días**, no toma otra tarea: revisa pull requests o ayuda a quien esté trabado.
- **Todos pasan por todos los módulos:** cada integrante hace al menos una tarea de cada módulo (autenticación, reclamos, mapa y gestión).
- **Dónde se ve:** la vista **Por integrante** del tablero agrupa las tareas por responsable y suma su estimación.

## Fases

| Fase | Tareas | Qué habilita |
|---|---|---|
| **1. Base técnica** | B1 a B13 y A1 a A7 | Proyecto, base de datos, tests, almacenamiento, PWA e ingreso con roles |
| **2. Módulos** | R1 a R11, M1 a M9 y G1 a G10 | Las 10 pantallas y sus reglas |
| **3. Cierre** | C1 a C7 | Tests de punta a punta y manual de usuario |

Las fases se superponen: una tarea puede empezar en cuanto sus dependencias están terminadas, aunque su fase no haya arrancado del todo.

## Orden general

- **B1 va primero:** todo el resto la necesita.
- Después, el camino crítico es **B3 → B4 → B5** (base de datos) y **A1 → A5** (sesión y roles): la mayoría de las tareas de los módulos dependen de ellas.
- La base técnica se reparte entre todos desde el principio: después de B1, se pueden hacer en paralelo B2, B3, B7, B9 y B11.
- Mientras se completa la base de datos, se puede avanzar con las tareas que solo dependen de B1, B2 o B7, como las reglas y sus tests, la compresión de fotos o el mapa base.

## Prioridad

| Prioridad | Criterio |
|---|---|
| **Alta** | De ella dependen, directa o indirectamente, **10 o más tareas**: si se demora, frena a buena parte del proyecto. Son B1, B2, B3, B4, B5, B7, B8, A1, A5 y M1. |
| **Normal** | De ella dependen menos de 10 tareas. |

## Base técnica

| # | Tarea | Días | Depende de | Terminado cuando |
|---|---|---|---|---|
| B1 | Crear el proyecto Next.js con TypeScript y la estructura de carpetas de la arquitectura | 0,5 | — | `npm run dev` levanta la app; existen `src/app`, `src/modules/*` y `src/shared/*` |
| B2 | Instalar y configurar Tailwind CSS y shadcn/ui | 0,5 | B1 | Un botón de shadcn/ui se ve con estilo en la página de inicio |
| B3 | Levantar PostgreSQL con PostGIS en Docker Compose | 0,5 | B1 | `docker compose up` levanta la base y `SELECT postgis_version()` responde |
| B4 | Conectar Drizzle ORM a la base de datos | 0,5 | B3 | Una consulta de prueba desde la app devuelve datos |
| B5 | Definir el esquema de todas las tablas del DER y generar la primera migración | 1 | B4 | La migración crea todas las tablas del diagrama, con la columna de ubicación como punto PostGIS |
| B6 | Cargar los datos iniciales de áreas y categorías | 0,5 | B5 | Un comando carga las 4 áreas y las 4 categorías |
| B7 | Configurar Vitest y el comando `npm test` | 0,5 | B1 | `npm test` corre un test unitario de ejemplo |
| B8 | Configurar la base de datos de tests y el comando `npm run test:int` | 0,5 | B5, B7 | Un test de integración de ejemplo corre contra la base de tests |
| B9 | Configurar Playwright y el comando `npm run test:e2e` | 0,5 | B1 | Un test de ejemplo abre la página de inicio en un navegador automatizado |
| B10 | Crear el flujo de GitHub Actions que corre los tests en cada pull request | 0,5 | B7, B8, B9 | Un pull request muestra el resultado de los tres niveles de tests |
| B11 | Acción que entrega la URL temporal de subida a Supabase Storage | 1 | B1 | Una foto de prueba se sube con esa URL y queda accesible por su enlace |
| B12 | Agregar el manifiesto web de la aplicación | 0,5 | B2 | El navegador del celular ofrece instalar la app |
| B13 | Agregar el service worker | 0,5 | B12 | La app instalada abre aunque no haya conexión, mostrando un aviso de sin conexión |
| | **Subtotal** | **7** | | |

## Autenticación y usuarios

| # | Tarea | Días | Depende de | Terminado cuando |
|---|---|---|---|---|
| A1 | Configurar Better Auth y su ruta `api/auth` | 0,5 | B5 | La ruta responde y las tablas de sesión existen |
| A2 | Inicio de sesión con Google | 0,5 | A1 | Un usuario ingresa con su cuenta de Google y queda registrado como vecino |
| A3 | Inicio de sesión por correo electrónico | 0,5 | A1 | Un usuario ingresa con su correo y queda registrado como vecino |
| A4 | Pantalla 1, Ingreso | 0,5 | A2, A3 | La pantalla coincide con el wireframe y sus dos botones funcionan |
| A5 | Funciones `requerirSesion` y `requerirRol`, con tests | 0,5 | A1 | Los tests comprueban que un vecino no pasa `requerirRol("operador")` |
| A6 | Redirección según el rol al ingresar | 0,5 | A5 | Un vecino llega al mapa; un operador o administrador, a la bandeja |
| A7 | Pantalla 7, Perfil, con cierre de sesión | 0,5 | A4 | Muestra nombre y correo, y "Cerrar sesión" vuelve al ingreso |
| | **Subtotal** | **3,5** | | |

## Reclamos

| # | Tarea | Días | Depende de | Terminado cuando |
|---|---|---|---|---|
| R1 | Regla `validarFotos`, con tests | 0,5 | B7 | Los tests rechazan 0 y 4 fotos, tipos no permitidos y archivos demasiado grandes |
| R2 | Regla `puedeAnular`, con tests | 0,5 | B7 | Los tests permiten anular solo en estado Recibido |
| R3 | Comprimir las fotos en el navegador antes de subirlas | 0,5 | B1 | Una foto de celular queda por debajo de 500 KB |
| R4 | Acción `crearReclamo`, con test de integración | 1 | B5, B8, R1, A5 | El reclamo se guarda en estado Recibido, con sus fotos y su primer registro de historial |
| R5 | Pantalla 4, paso 1: elegir la categoría | 0,5 | B2 | Se elige una de las 4 categorías y se pasa al paso 2 |
| R6 | Pantalla 4, paso 2: sacar o elegir de 1 a 3 fotos y subirlas | 1 | R3, R5, B11 | Las fotos se suben y no se puede avanzar sin al menos una |
| R7 | Pantalla 4, paso 3: ubicación por GPS con el pin ajustable | 1 | R6, M1 | Se guarda el punto elegido; si el GPS falla, se puede marcar a mano |
| R8 | Pantalla 4, pasos 4 y 5: descripción, confirmación y envío | 0,5 | R7, R4 | Al confirmar se crea el reclamo y se abre su detalle |
| R9 | Pantalla 5, Mis reclamos | 1 | R4, A5 | Lista solo los reclamos del vecino, con su estado |
| R10 | Pantalla 6, Detalle de mi reclamo, con historial | 1 | R9 | Muestra fotos, datos y el historial de estados |
| R11 | Acción y botón para anular un reclamo | 0,5 | R2, R10 | Se anula en estado Recibido; en otro estado el botón no aparece y la acción lo rechaza |
| | **Total** | **8** | | |

## Mapa público y adhesiones

| # | Tarea | Días | Depende de | Terminado cuando |
|---|---|---|---|---|
| M1 | Componente base de mapa con MapLibre y OpenFreeMap, en `shared/ui` | 1 | B2 | El mapa se ve centrado en la ciudad de La Rioja y la URL del estilo está en un solo lugar |
| M2 | Consulta de reclamos para el mapa, filtrable por categoría, con test de integración | 0,5 | B5, B8 | Devuelve los reclamos visibles con su ubicación y excluye los anulados |
| M3 | Pantalla 2, Mapa, con los reclamos marcados | 1 | M1, M2 | Cada reclamo aparece como un pin; tocarlo abre su detalle |
| M4 | Filtro por categoría en el mapa | 0,5 | M3 | Al elegir una categoría, solo quedan sus pins |
| M5 | Pantalla 3, Detalle de reclamo | 1 | M3 | Muestra fotos, categoría, estado, dirección y cantidad de adhesiones |
| M6 | Regla y acción de adhesión ("un vecino adhiere una sola vez"), con tests | 1 | B8, A5 | Los tests comprueban que una segunda adhesión del mismo vecino se rechaza |
| M7 | Botón "Yo también" en el detalle | 0,5 | M5, M6 | Al tocarlo, el contador sube y el botón queda marcado |
| M8 | Consulta de reclamos cercanos (30 m, misma categoría), con test de integración | 1 | B5, B8 | El test encuentra uno a 25 m y no uno a 40 m ni uno de otra categoría |
| M9 | Aviso de reclamo cercano, exportado para el paso 3 del nuevo reclamo | 0,5 | M8 | El componente muestra el aviso con "Ver y adherir" y "Es otro, continuar" |
| | **Total** | **7** | | |

## Gestión municipal

| # | Tarea | Días | Depende de | Terminado cuando |
|---|---|---|---|---|
| G1 | Regla de transiciones de estado permitidas, con tests | 0,5 | B7 | Los tests cubren cada transición permitida y rechazada |
| G2 | Consulta de la bandeja del área, ordenada por adhesiones, con test de integración | 0,5 | B5, B8 | Un operador recibe solo los reclamos de su área, de mayor a menor adhesión |
| G3 | Pantalla 8, Bandeja, con la tabla de reclamos | 1 | G2, A5 | La tabla muestra los reclamos del área; tocar una fila abre la gestión |
| G4 | Filtros por estado y categoría en la bandeja | 0,5 | G3 | Cada filtro reduce la tabla correctamente |
| G5 | Buscador por dirección en la bandeja | 0,5 | G3 | Escribir parte de una dirección filtra la tabla |
| G6 | Pantalla 9, Gestión de reclamo, con fotos, ubicación e historial | 1 | G3, M1 | Muestra todos los datos del reclamo y su historial |
| G7 | Acción para cambiar el estado con observación, con tests de integración | 1 | G1, G6 | El cambio se guarda en el reclamo y en el historial, con el operador y la fecha |
| G8 | Administración de categorías: alta, edición y baja | 1 | A5, B6 | Un administrador gestiona categorías; un operador no puede entrar |
| G9 | Administración de áreas: alta, edición y baja | 0,5 | G8 | Un administrador gestiona áreas |
| G10 | Administración de operadores: alta, asignación de área y baja | 1 | G9 | Un administrador convierte a un usuario en operador de un área |
| | **Total** | **7,5** | | |

## Cierre

| # | Tarea | Días | Depende de | Terminado cuando |
|---|---|---|---|---|
| C1 | Test de punta a punta: un vecino crea un reclamo y lo ve en "Mis reclamos" | 0,5 | R8, R9, B9 | El test pasa en GitHub Actions |
| C2 | Test de punta a punta: otro vecino ve el reclamo en el mapa y adhiere | 0,5 | M7, C1 | El test pasa en GitHub Actions |
| C3 | Test de punta a punta: un operador lo resuelve y el vecino ve el estado | 0,5 | G7, C1 | El test pasa en GitHub Actions |
| C4 | Manual de usuario: ingreso y perfil | 0,5 | A7 | La sección explica las pantallas 1 y 7 con capturas |
| C5 | Manual de usuario: nuevo reclamo y mis reclamos | 0,5 | R11 | La sección explica las pantallas 4, 5 y 6 con capturas |
| C6 | Manual de usuario: mapa y adhesiones | 0,5 | M7 | La sección explica las pantallas 2 y 3 con capturas |
| C7 | Manual de usuario: panel municipal | 0,5 | G10 | La sección explica las pantallas 8, 9 y 10 con capturas |

## Resumen

| Grupo | Tareas | Días estimados |
|---|---|---|
| Base técnica | 13 | 7 |
| Autenticación y usuarios | 7 | 3,5 |
| Reclamos | 11 | 8 |
| Mapa público y adhesiones | 9 | 7 |
| Gestión municipal | 10 | 7,5 |
| Cierre | 7 | 3,5 |
| **Total** | **57 tareas** | **36,5** |

Repartidos entre cuatro integrantes, son unos 9 días de trabajo por persona.

## Decisiones técnicas tomadas

| Decisión | La usa | Detalle |
|---|---|---|
| Almacenamiento de imágenes: **Supabase Storage** (plan gratuito) | B11 | Ver [arquitectura.md](arquitectura.md#fotos) |
| Mapas: **OpenFreeMap** | M1 | Ver [arquitectura.md](arquitectura.md#mapas) |
| Reclamo "cercano": **30 metros**, misma categoría | M8 | Ver [arquitectura.md](arquitectura.md#reclamos-cercanos) |
| Pruebas en tres niveles con integración continua | B7 a B10 | Ver [pruebas.md](pruebas.md) |
