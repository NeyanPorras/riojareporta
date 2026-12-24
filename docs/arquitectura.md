# RiojaReporta — Arquitectura base

> Estado: **aprobado por el grupo** (25/11/2026).

## 1. Organización por módulo funcional

El código se organiza por módulo de negocio, no por tipo de archivo. Cada tarea se hace dentro de la carpeta del módulo al que pertenece.

```
src/
  app/                      Rutas de Next.js. Solo arman la página y llaman a los módulos.
    (vecino)/               Mapa, detalle, nuevo reclamo, mis reclamos, perfil
    (municipal)/            Bandeja, gestión, administración
    ingreso/                Pantalla de ingreso y "Entrando…", que lleva a la pantalla de cada rol
    api/auth/[...all]/      Única ruta de API: la que exige Better Auth
  modules/
    auth/                   Ingreso, sesión, roles y perfil
    reclamos/               Alta de reclamos, mis reclamos, anulación
    mapa/                   Mapa público, adhesiones, aviso de reclamos cercanos
    gestion/                Bandeja, cambio de estado, administración
  shared/
    db/                     Conexión, esquema, tipo de punto GPS, tope de ids y datos iniciales
    auth/                   Configuración de Better Auth y control de roles
    correo/                 Envío de correos por SMTP
    storage/                Subida de fotos a Supabase Storage
    ui/                     Componentes visuales comunes (shadcn/ui), el mapa base, la barra de pestañas y textos comunes
```

### Contenido de cada módulo

| Archivo | Qué contiene | Dónde se ejecuta |
|---|---|---|
| `components/` | Pantallas y componentes del módulo | Servidor o navegador |
| `queries.ts` | Lecturas de la base de datos | Solo servidor |
| `actions.ts` | Server Actions: validan, aplican reglas y escriben | Solo servidor |
| `rules.ts` | Reglas de negocio como funciones puras, sin base de datos ni pantalla | Cualquiera |
| `schema.ts` | Validación de los datos que llegan desde los formularios | Cualquiera |
| `index.ts` | Lo que el módulo expone a los demás | — |
| `client.ts` | Lo que el módulo expone a los componentes del navegador de otros módulos, si hace falta (por ejemplo, `mapa/client.ts`) | Navegador |

Un módulo puede tener otros archivos para separar un tema, por ejemplo `reclamos/subidas.ts` o `gestion/busqueda.ts`. Lo que exponen a otros módulos sale igual por `index.ts` o `client.ts`. El módulo `auth` no tiene `actions.ts` ni `queries.ts`: el ingreso lo resuelve Better Auth.

## 2. Reglas de dependencia

- `app/` usa `modules/` y `shared/`.
- `modules/` usa `shared/`.
- `shared/` no usa ningún módulo.
- **Un módulo no importa archivos internos de otro.** Si necesita algo, lo toma del `index.ts` del otro módulo. Ejemplo: `mapa` usa la consulta de categorías que expone `reclamos/index.ts` (`obtenerCategoriasParaReclamar`).
- **Un componente del navegador (`"use client"`) toma lo de otro módulo de su `client.ts`, no de su `index.ts`.** El `index.ts` también exporta consultas y pantallas del servidor: importado desde el navegador, arrastra la base y `next/headers`, y el build falla. Es lo mismo que pasa con `@/shared/auth` y `@/shared/auth/client` (sección 5). Ejemplo: el paso 3 del nuevo reclamo usa el aviso de reclamo cercano de `mapa/client.ts`. El `client.ts` exporta solo componentes del navegador y Server Actions.
- Solo acceden a la base de datos `queries.ts`, `actions.ts` y los archivos del servidor que agrupan las consultas de un tema (`mapa/cercanos.ts`, `mapa/detalle.ts` y `reclamos/subidas.ts`).

Estas reglas evitan que un cambio en un módulo rompa otro sin que nadie se entere. Hoy no las controla ninguna herramienta: se revisan en cada pull request.

## 3. Comunicación con el servidor

- **Leer:** las pantallas son Server Components que llaman a `queries.ts`.
- **Escribir:** los formularios llaman a Server Actions de `actions.ts`.
- **Excepciones:** el aviso de reclamo cercano del paso 3 lee con la Server Action `buscarReclamoCercano`, porque lo pide el navegador al mover el pin. El ingreso, el registro, el cierre de sesión, la verificación del correo y el cambio de contraseña llaman a Better Auth desde el navegador, con `authClient` (`shared/auth/client.ts`).
- **No hay API REST propia.** La única ruta de API es `app/api/auth/[...all]/route.ts`, que exige Better Auth.

### Flujo de una Server Action

1. Verificar sesión y rol del usuario.
2. Validar los datos con `schema.ts` (Zod) o, en `gestion`, con las funciones `validar…` de `rules.ts`.
3. Aplicar las reglas de `rules.ts` (por ejemplo, "solo se anula en estado Recibido").
4. Escribir en la base de datos.
5. Devolver el resultado a la pantalla.

### Fotos

Next.js limita a 1 MB por defecto lo que recibe una Server Action, y una foto de celular suele superar ese tamaño. Por eso:

1. El navegador comprime cada foto.
2. Una Server Action entrega una URL temporal de subida.
3. El navegador sube la foto directo al almacenamiento.
4. La Server Action que crea el reclamo recibe solo los enlaces de las fotos.

Todas las comprobaciones de fotos pasan por una única función, `validarFotos`, del módulo `reclamos`. Hoy verifica cantidad (1 a 3), tipo y tamaño. En el navegador sirve para avisarle al vecino; la que vale es la del servidor: `crearReclamo` lee del almacenamiento el tipo y el tamaño reales de cada foto y se los pasa a `validarFotos`. Además acepta solo enlaces de fotos subidas con la URL de subida (`reclamos/<uuid>.<extensión>`), que no estén repetidas ni ya publicadas en otro reclamo. Además, la base no admite el mismo enlace en dos fotos (`reclamo_foto_url_unique`): si dos reclamos con la misma foto se envían a la vez y los dos pasan ese control, el segundo se frena ahí y recibe el mismo aviso (#149). **Mejora futura:** analizar el contenido de las imágenes con un modelo de moderación, modificando solo esa función.

**Fotos que no se usan** (#140). Un vecino puede pedir URLs de subida y subir fotos que después no usa, por ejemplo si abandona el formulario, y el plan gratuito tiene 1 GB. Se hacen las dos cosas, con la tabla `subida_foto`, que anota cada URL entregada (ruta, vecino y fecha). El código está en `modules/reclamos/subidas.ts`:

- **Límite por vecino:** `pedirUrlDeSubidaDeFoto` le entrega a cada vecino hasta `FOTOS_POR_DIA` (50) URLs de fotos que todavía no usó en un reclamo, entre las pedidas en las últimas 24 horas; la siguiente la rechaza con "Llegaste al límite de 50 fotos por día. Probá de nuevo más tarde.". No cuenta todas las fotos del día: cuando el vecino envía un reclamo, sus fotos dejan de contar, así que quien hace muchos reclamos nunca llega al límite. El mensaje habla de "por día" porque el vecino solo lo ve cuando de verdad juntó 50 fotos sin usar en un día. Los tests de punta a punta reparten las subidas entre varias vecinas de prueba (`VECINAS_QUE_SUBEN_FOTOS`, #188), así que no llegan al límite.
- **Limpieza de las fotos huérfanas:** después de cada pedido de URL con un tipo de foto válido, aunque después se rechace por el límite diario o falle la firma (con `after` de Next.js, para no demorar al vecino), se revisan hasta 20 fotos anotadas hace más de `HORAS_PARA_USAR_UNA_FOTO` (24) horas: las que no están en ningún reclamo se borran del almacenamiento. Al crear un reclamo, sus fotos dejan de estar anotadas. No hace falta una tarea programada: la app no tiene dónde correrla.

Límites conocidos: si nadie pide URLs, no se limpia nada, aunque tampoco se suben fotos nuevas; una foto subida antes de este cambio no está anotada y no se limpia; un vecino que tarde más de 24 horas en enviar el reclamo puede encontrarse con que su foto ya no está, y `crearReclamo` le pide que la vuelva a subir; si envía el reclamo justo mientras la limpieza borra esa foto (la limpieza no la encuentra en ningún reclamo, `crearReclamo` todavía la encuentra en el almacenamiento y guarda el reclamo, y después la limpieza la borra), el reclamo queda con una foto que no existe y sin ese aviso, algo muy poco probable porque hacen falta las 24 horas y que las dos cosas coincidan en milisegundos; y con varias cuentas se puede subir más, porque el límite es por vecino.

**Servicio:** Supabase Storage, plan gratuito (1 GB de almacenamiento, 50 MB por archivo). De Supabase se usa **solo el almacenamiento**: la base de datos sigue en PostgreSQL con Docker y el ingreso en Better Auth. Como es compatible con S3, cambiar de servicio más adelante es cambiar la configuración, no el código.

- Se descartó Cloudflare R2: exige un medio de pago aunque no se supere el plan gratuito, y el excedente se cobra sin tope.
- Se descartó un servidor S3 local en Docker: MinIO dejó de mantenerse y, además, no resolvería la versión publicada.

### Mapas

MapLibre GL JS dibuja el mapa con los mapas vectoriales de **OpenFreeMap**: no requiere registro, clave ni tarjeta, y no tiene límite de visualizaciones. Hay que mostrar el crédito de OpenStreetMap, cosa que MapLibre hace por defecto.

OpenFreeMap no garantiza el servicio. Por eso **la URL del estilo del mapa se define en un solo lugar**, `shared/ui/mapa-config.ts`, junto al componente base de mapa: cambiar de proveedor es modificar esa línea. Si el estilo no se puede cargar, el componente `Mapa` muestra "No se pudo cargar el mapa…" en la parte de abajo del mapa, sobre el botón de la atribución, donde no tapa los pines (en M3, por encima del botón "+ Nuevo reclamo"), y los pines se siguen dibujando. Si solo falla alguna tesela, no avisa: el mapa ya se cargó (#106).

- Se descartó MapTiler: requiere clave, permite 5.000 sesiones de mapa por mes en el plan gratuito y solo admite uso no comercial.

Los textos que MapLibre pone en el mapa, como el nombre del botón de la atribución o el del mapa, vienen en inglés. Se traducen en `TEXTOS_DEL_MAPA`, del mismo archivo, que el componente base le pasa a MapLibre con la opción `locale` (#158). Si se agrega un control de MapLibre, como el de zoom o el de ubicación, hay que sumar ahí sus textos: los que faltan quedan en inglés.

**Cómo una pantalla le agrega cosas al mapa** (#107): los pines van con las props `marcadores` (pines que llevan a otra pantalla o solo marcan un lugar) y `pinAjustable` (el que ubica el vecino). Para lo que esas props no cubren, como un control o una capa, la pantalla pasa `alCargar={(mapa, maplibre) => …}`: recibe la instancia de MapLibre apenas se crea y el módulo ya cargado, para usar `Marker` o `NavigationControl` sin volver a importarlo. En ese momento el estilo del mapa todavía no cargó: los pines y controles se agregan directamente, pero las capas (`addSource` y `addLayer`) van dentro de `mapa.once("load", …)`, porque antes MapLibre falla con "Style is not done loading.". Si OpenFreeMap no responde, ese evento no llega y las capas no se agregan. Se llama una vez por cada mapa que se crea, y lo que se agrega se borra con el mapa. El detalle está en el comentario de `shared/ui/mapa.tsx`.

**Los reclamos solo se aceptan dentro de la ciudad de La Rioja** (#151). Es una decisión del grupo para esta versión, no el límite del ejido municipal: según la [Constitución provincial](https://justicialarioja.gob.ar/images/leyes/Constitucion_La_Rioja_2024_.pdf) (art. 201), el ejido coincide con el departamento, así que también abarca parajes que quedan fuera de la ciudad (#177). Los límites son un rectángulo de latitud y longitud, `LIMITES_LA_RIOJA`, en el mismo archivo: el que contiene el límite de la ciudad en OpenStreetMap, redondeado unos 100 m hacia afuera. Para ampliar la zona se cambia ese rectángulo, pero para cubrir todo el departamento Capital haría falta un polígono: un rectángulo que lo contenga incluiría Villa Sanagasta, que es de otro municipio. Lo usan tres lugares:

- `crearReclamo` rechaza en el servidor una ubicación de afuera, con "La ubicación tiene que estar dentro de la ciudad de La Rioja." (`esquemaNuevoReclamo`).
- En el paso 3 del nuevo reclamo, el mapa no deja salir de la ciudad (`soloLaCiudad`, que le pasa los límites a MapLibre como `maxBounds`).
- Si el GPS ubica al vecino afuera, el paso 3 lo avisa y no pone el pin. Si el vecino corre el pin con las flechas más allá del borde, lo avisa y el pin se queda en el último lugar dentro de la ciudad.

### Reclamos cercanos

Un reclamo se considera cercano a otro si es de **la misma categoría** y está a **30 metros o menos**. La distancia es la constante `RADIO_DE_CERCANIA`, en `modules/mapa/cercanos.ts`.

- El GPS de un celular tiene un error de unos 5 metros a cielo abierto, que crece entre edificios y árboles. 30 metros absorbe el error de dos celulares que reportan el mismo problema.
- La misma distancia es la precisión con la que el paso 3 da por buena una ubicación del GPS (`PRECISION_SUFICIENTE`, en `modules/reclamos/rules.ts`, #229): con una peor, el pin podría caer fuera del radio de un reclamo que ya existe.
- El aviso no bloquea: si es otro problema, el vecino continúa. Por eso conviene una distancia más bien amplia.
- El aviso no cuenta los reclamos del mismo vecino: no puede adherir a los suyos, así que ofrecerle "Ver y adherir" no le sirve (#162).

## 4. Base de datos

- **Esquema único en `shared/db/schema.ts`.** Las tablas son compartidas (la de reclamos la usan tres módulos), así que se definen en un solo lugar.
- **Cambios de esquema con migraciones** generadas por Drizzle. Nadie modifica la base de datos a mano.
- El esquema sigue el [diagrama entidad-relación](diagrama-entidad-relacion.png), con nombres en castellano: tablas y columnas en `snake_case` en la base (`creado_en`) y en `camelCase` en el código (`creadoEn`).
- **Valores fijos con restricción en la base:** los roles (`vecino`, `operador`, `administrador`) y los estados del reclamo (`recibido`, `en_proceso`, `resuelto`, `rechazado`, `anulado`) se exportan como `ROLES` y `ESTADOS_RECLAMO` desde `shared/db/schema.ts`, y la base rechaza cualquier otro valor. Solo los operadores tienen área, y todo operador tiene una.
- **Cambios de estado:** un operador puede pasar un reclamo de Recibido a En proceso, Resuelto o Rechazado, y de En proceso a Resuelto o Rechazado. Resuelto, Rechazado y Anulado son finales: un reclamo no se reabre, y si el problema vuelve se hace otro. Anular lo hace solo el vecino, mientras el reclamo está en Recibido. Las reglas son `puedeCambiarEstado` y `estadosSiguientes`, en `modules/gestion/rules.ts`, y la de anular es `puedeAnular` (tarea R2), en el módulo `reclamos`. La anulación la hace la acción `anularReclamo` (tarea R11), solo para el vecino que hizo el reclamo; controla el estado en el mismo `update`, así no pisa un cambio que un operador haga al mismo tiempo, y la anota en el historial. El cambio lo hace la acción `cambiarEstado` (tarea G7): un operador, en los reclamos de su área, o un administrador, en todos. Cada cambio se anota en `historial_estado`, con quién lo hizo, la fecha y la observación.
- **Observación al cambiar el estado:** es obligatoria solo al pasar a Rechazado, para que el vecino sepa por qué se rechazó su reclamo y pueda decidir si lo vuelve a cargar. En los demás cambios es opcional, para no obligar al operador a escribir algo que el estado ya dice. Tiene hasta 500 caracteres. La controla `validarCambioDeEstado`, en `modules/gestion/rules.ts` (#134).
- **Números de reclamo, categoría y área:** son `integer`, así que un número mayor que `MAYOR_ID` (2.147.483.647) no puede existir. `esIdPosible`, de `shared/db/id.ts`, lo descarta antes de consultar, para que la consulta no falle (#192, #204). Está aparte de `shared/db/index.ts` para que lo puedan usar las reglas y la validación del navegador.
- **Ubicación:** la columna `reclamo.ubicacion` es un punto PostGIS con SRID 4326 (coordenadas GPS), definido con el tipo `puntoGps` de `shared/db/punto-gps.ts`. En el código es `{ x: longitud, y: latitud }`. Tiene un índice espacial para la búsqueda de reclamos cercanos.
- **Adhesiones ("Yo también"):** solo adhiere un vecino, una sola vez por reclamo, nunca a su propio reclamo y solo a reclamos recibidos o en proceso. La regla es `motivoParaNoAdherir`, del módulo `mapa`. Además, la base no admite dos adhesiones del mismo usuario al mismo reclamo: si dos pedidos pasan el control a la vez, se guarda uno solo.

### Qué pasa al borrar un usuario

Hoy la app no borra usuarios: el borrado de cuenta de Better Auth (`user.deleteUser`) no está activado, y dar de baja a un operador lo vuelve vecino sin borrarlo (tarea G10). Las claves foráneas de `shared/db/schema.ts` deciden qué pasaría si se borrara uno:

| Tabla | Al borrar el usuario | Por qué |
|---|---|---|
| `sesion` | Se borran (`on delete cascade`) | Sin usuario no sirven para nada. |
| `cuenta` | Se borran (`on delete cascade`) | Son sus formas de ingreso: Google o correo y contraseña. |
| `adhesion` | Se borran (`on delete cascade`) | Son solo un "Yo también": los reclamos a los que adhirió pierden una adhesión y pueden bajar en la bandeja. |
| `reclamo` | **Impide el borrado** (sin `on delete`) | Un reclamo es un pedido a la Municipalidad, con su historial: no puede desaparecer porque el vecino se vaya. |
| `historial_estado` | **Impide el borrado** (sin `on delete`) | El historial dice quién cambió cada estado: un operador o administrador que hizo un cambio tiene que seguir existiendo. |
| `subida_foto` | Quedan sin usuario (`on delete set null`) | Anota fotos subidas que todavía no están en un reclamo (#140): sin usuario se siguen pudiendo borrar del almacenamiento. |
| `verificacion` | No cambia | No apunta al usuario: guarda códigos temporales por correo, que vencen solos. |

O sea: un usuario sin reclamos ni cambios de estado se puede borrar, y se lleva sus sesiones, cuentas y adhesiones. Uno con reclamos o con cambios de estado no: PostgreSQL rechaza el borrado con el error `23503` (violación de clave foránea), y no se borra nada.

Antes de activar `deleteUser`, o de agregar cualquier otra forma de borrar un usuario, hay que decidir qué hacer en ese segundo caso. Por ejemplo, anonimizar al usuario (cambiarle el nombre y el correo, y borrar sus sesiones y cuentas) en lugar de borrarlo, para que los reclamos y el historial se conserven. Agregar `on delete cascade` a `reclamo` o `historial_estado` borraría reclamos y su historial: no es una opción.

### Tablas de Better Auth

Las tablas `usuario`, `sesion`, `cuenta` y `verificacion` tienen los campos que exige Better Auth, con nombres en castellano. Better Auth tiene configurados estos nombres en `shared/auth/index.ts` (tarea A1), que son las propiedades de cada tabla en `schema.ts`:

```ts
user: {
  modelName: "usuario",
  fields: { name: "nombre", emailVerified: "emailVerificado", image: "imagen", createdAt: "creadoEn", updatedAt: "actualizadoEn" },
},
session: {
  modelName: "sesion",
  fields: { userId: "usuarioId", expiresAt: "expiraEn", ipAddress: "direccionIp", userAgent: "agenteUsuario", createdAt: "creadoEn", updatedAt: "actualizadoEn" },
},
account: {
  modelName: "cuenta",
  fields: { userId: "usuarioId", providerId: "proveedor", accountId: "idEnProveedor", accessToken: "tokenAcceso", refreshToken: "tokenRefresco", idToken: "tokenId", accessTokenExpiresAt: "tokenAccesoExpiraEn", refreshTokenExpiresAt: "tokenRefrescoExpiraEn", scope: "alcance", password: "contrasena", createdAt: "creadoEn", updatedAt: "actualizadoEn" },
},
verification: {
  modelName: "verificacion",
  fields: { identifier: "identificador", value: "valor", expiresAt: "expiraEn", createdAt: "creadoEn", updatedAt: "actualizadoEn" },
},
```

El rol y el área se declaran como campos adicionales del usuario (`additionalFields`), sin que el usuario pueda elegirlos al registrarse (`input: false`).

## 5. Autenticación y roles

- Better Auth se configura en `shared/auth/`.
- `shared/auth/` expone tres funciones que usan los módulos:
  - `requerirSesion()`: devuelve el usuario, con su rol y su área, o lo envía al ingreso (`/ingreso`).
  - `requerirRol(...roles)`: devuelve el usuario si tiene alguno de los roles indicados; si no, corta la acción con el error `AccesoDenegado`. Sin sesión, lo envía al ingreso.
  - `obtenerUsuarioConSesion()`: devuelve el usuario o `undefined`, sin redirigir. Es para pantallas públicas que cambian según quién las mira, como el detalle de un reclamo; no protege nada.
- **En las pantallas, `requerirRolEnPantalla(...roles)`**, del módulo `auth`: en una página, `AccesoDenegado` dejaría al usuario en la pantalla de error. Esta función, en cambio, lleva directamente a quien no tiene el rol a la pantalla principal del suyo (el vecino al mapa; el operador y el administrador, a la bandeja). Sin sesión, también envía al ingreso. Las Server Actions siguen usando `requerirRol`.
- **Si una Server Action corta con `AccesoDenegado`**, por ejemplo porque a alguien le cambiaron el rol mientras tenía la pantalla abierta, la pantalla de error de la app (`app/error.tsx`) muestra "No tenés permiso para hacer esto." y un enlace para volver a la pantalla principal de su rol. En producción, Next.js no le pasa al navegador el mensaje de un error del servidor, pero sí su `digest`: por eso `AccesoDenegado` trae un `digest` fijo, y la pantalla lo reconoce por ahí. Cualquier otro error muestra un mensaje genérico, sin detalles internos (#120).
- **Cada acción lista todos los roles que la pueden usar.** El administrador no hereda los permisos del operador: una acción que pueden usar los dos se protege con `requerirRol("operador", "administrador")`.
- El rol se lee de la base en cada pedido: si la Municipalidad le cambia el rol a alguien, el cambio vale enseguida, aunque tenga la sesión abierta.
- **Cada Server Action verifica el rol en el servidor.** Ocultar un botón en la pantalla no alcanza: cualquiera puede llamar a la acción igual.
- **`requerirSesion()`, `requerirRol()` y `requerirRolEnPantalla()` no se llaman dentro de un `try/catch`.** Para enviar al ingreso, `redirect()` corta lanzando un error: un `catch` se lo tragaría y la acción seguiría sin sesión.
- **Una cuenta con correo y contraseña no entra hasta verificar el correo** (#115). `shared/auth/index.ts` manda el enlace al registrarse. El enlace lleva al ingreso con un código, que `entrarConCorreo` usa recién cuando la contraseña es correcta: si otra persona registró ese correo, el dueño no le activa la cuenta por tocarlo. Al elegir una contraseña nueva desde el correo, la cuenta queda verificada y se cierran sus sesiones.
- **Los correos se mandan con `enviarCorreoSinEsperar`** (`shared/correo/`), sin demorar la respuesta: si no, el tiempo de espera revelaría qué correos están registrados. Los textos están en `shared/auth/correos.ts` y no incluyen el nombre de la cuenta, porque lo pudo escribir otra persona.
- **En producción, la app no arranca con la clave de ejemplo** (#170): al iniciar el servidor, `src/instrumentation-node.ts` llama a `comprobarClaveDeProduccion` (`shared/auth/clave.ts`) y corta el proceso si `BETTER_AUTH_SECRET` es la de `.env.example`.
- **`@/shared/auth` solo se importa en el servidor**, porque usa `next/headers`. Los componentes del navegador (`"use client"`) usan `@/shared/auth/client`. La excepción es `@/shared/auth/acceso-denegado`, que no usa nada del servidor: así la pantalla de error puede reconocer `AccesoDenegado`.

## 6. Pruebas

- Tres niveles: unitarios para `rules.ts` y de integración contra una base de datos real, ambos con **Vitest**, y de punta a punta con **Playwright**.
- GitHub Actions corre los tests en cada pull request, y la regla de `main` impide el merge si fallan.
- La estrategia completa está en [pruebas.md](pruebas.md).

## Decisiones y alternativas descartadas

| # | Decisión | Alternativa descartada |
|---|---|---|
| 1 | Los módulos se comunican solo por su `index.ts` | Importar archivos internos de otros módulos: más rápido al principio, pero acopla los módulos |
| 2 | Esquema de base de datos único en `shared/db` | Un esquema por módulo: las tablas compartidas quedarían repartidas |
| 3 | Validación de formularios con **Zod** en `schema.ts` (módulos `reclamos` y `mapa`; `gestion` valida en `rules.ts`) | Validar a mano en cada acción: repetitivo y propenso a errores |
| 4 | Control de roles centralizado en `shared/auth` | Que cada módulo verifique a su manera |
| 5 | Tests unitarios con **Vitest** | Jest: también funciona, pero requiere más configuración con TypeScript |
