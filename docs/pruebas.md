# RiojaReporta — Estrategia de pruebas

> Estado: **aprobado por el grupo** (06/12/2026).

El objetivo de los tests es que ninguna integración rompa lo que ya funciona. Este documento explica **qué se prueba, dónde están los tests y cómo se sabe que pasan**.

## 1. Tres niveles

| Nivel | Qué prueba | Herramienta | Dónde está |
|---|---|---|---|
| **Unitarios** | Las reglas de negocio de cada módulo, sin base de datos ni pantallas | Vitest | `src/**/*.test.ts`, al lado del archivo que prueba (por ejemplo, `src/modules/<modulo>/rules.test.ts`) |
| **De integración** | Las acciones y consultas contra una base de datos PostgreSQL con PostGIS real, levantada en Docker | Vitest | `src/**/*.int.test.ts` (por ejemplo, `src/modules/<modulo>/queries.int.test.ts`) |
| **De punta a punta** | Cada pantalla y los recorridos completos de un usuario, en un navegador automatizado | Playwright | `e2e/*.spec.ts` |

Los componentes de React que hacen algo en el navegador sin una pantalla que lo muestre, como `alCargar` del mapa (#107), se prueban con Vitest y Testing Library en un archivo `.test.tsx` al lado del componente. Ese archivo empieza con `// @vitest-environment jsdom`, que simula el navegador, y reemplaza lo que jsdom no tiene, como el WebGL de MapLibre. Ejemplo: `src/shared/ui/mapa.test.tsx`.

### Por qué una base de datos real en los tests de integración

La búsqueda de reclamos cercanos depende de funciones de PostGIS. Una base de datos simulada no las ejecuta, así que un test contra ella podría pasar aunque la consulta esté mal.

### Qué cubren los tests de punta a punta

Cubren dos cosas, más el manual:

- **Cada pantalla**, con un archivo por pantalla (por ejemplo, `e2e/mapa.spec.ts` o `e2e/bandeja.spec.ts`). Comprueban lo que solo se ve en el navegador: lo que muestra la pantalla, sus avisos y mensajes de error, quién puede entrar y quién es redirigido, y lo que lee un lector de pantalla, como el nombre del mapa.
- **Los tres recorridos completos** de la sección 3, que cruzan varias pantallas y usuarios.

Otros archivos prueban lo que cruza varias pantallas: la barra de pestañas (`barra-de-pestanas.spec.ts`), la pantalla de error (`pantalla-de-error.spec.ts`), la app sin conexión (`sin-conexion.spec.ts`), volver al reclamo después de ingresar (`volver-al-reclamo.spec.ts`) y la compresión de fotos (`comprimir-foto.spec.ts`).

Además, cada sección del [manual de usuario](manual/README.md) tiene su test (por ejemplo, `e2e/manual-ingreso-y-perfil.spec.ts`). Comprueba que cada texto que el manual cita entre comillas esté en la pantalla y que existan sus capturas: así, si cambia una pantalla, el test falla hasta que se actualice el manual. Con `ACTUALIZAR_CAPTURAS=1` también vuelve a sacar las capturas, que se guardan en `docs/manual/capturas/`. Cada sección las saca en un solo proyecto: `celular`, o `escritorio` para el panel municipal. `e2e/manual-indice.spec.ts` comprueba que el índice del manual enlace cada sección.

Son los tests más lentos y los que más se rompen cuando cambia una pantalla. Por eso no vuelven a probar las reglas: que `validarFotos` rechace 4 fotos lo prueba un test unitario, y el de punta a punta comprueba que la pantalla no deje subir una cuarta. Corren en paralelo, con el tamaño de un celular y el de una computadora (ver la sección 5).

## 2. Qué se prueba en cada módulo

| Módulo | Ejemplos de lo que deben cubrir los tests |
|---|---|
| `auth` | Un vecino no puede ejecutar acciones de operador ni de administrador |
| `reclamos` | `validarFotos` rechaza 0 y 4 fotos; un reclamo solo se anula en estado Recibido |
| `mapa` | Un vecino adhiere una sola vez a un reclamo; la búsqueda de cercanos encuentra un reclamo a 25 m de la misma categoría y no uno a 40 m ni uno de otra categoría |
| `gestion` | Solo se permiten las transiciones de estado válidas; cada cambio queda en el historial; un operador ve solo los reclamos de su área |

## 3. Recorridos de punta a punta

1. Un vecino ingresa, crea un reclamo con foto y ubicación, y lo ve en "Mis reclamos" en estado Recibido. Lo prueba `e2e/crear-y-ver-mi-reclamo.spec.ts` (C1). La vecina es una cuenta nueva para el test, sin reclamos: `e2e/vecina-de-prueba.ts` la registra desde el código, como la preparación de la sección 5, y la borra al terminar. Entrar desde la pantalla lo prueba `e2e/ingreso.spec.ts`.
2. Otro vecino ve el reclamo en el mapa y adhiere. Lo prueba `e2e/otro-vecino-adhiere.spec.ts` (C2): una vecina crea el reclamo desde la pantalla, como en la C1, y otro vecino, en el mismo navegador pero con su sesión, toca el pin en el mapa, abre el detalle y dice "Yo también". Los dos comparten con la C1 los pasos de crear el reclamo (`e2e/recorrido-de-prueba.ts`).
3. Un operador del área ve el reclamo en su bandeja, lo pasa a En proceso y luego a Resuelto; el vecino ve el estado actualizado. Lo prueba `e2e/operador-resuelve.spec.ts` (C3): una vecina crea el reclamo desde la pantalla, el operador de prueba, del área de Bache, lo encuentra en la bandeja y le cambia el estado con una observación, y la vecina ve "Resuelto" en "Mis reclamos" y las observaciones en el historial de su reclamo.

## 4. Integración continua

- **GitHub Actions** corre los tres niveles de tests en cada pull request y en cada cambio de `main`. El flujo está en `.github/workflows/tests.yml` y tiene un trabajo por nivel, así el pull request muestra el resultado de cada uno:
  - **Unitarios, lint y tipos:** `npm run lint`, `npx next typegen && npx tsc --noEmit` y `npm run test:coverage`;
  - **Integración:** `npm run test:int`, contra un PostgreSQL con PostGIS que se crea para la ejecución y se borra al terminar;
  - **Punta a punta:** contra su propio PostgreSQL con PostGIS, al que primero le aplica las migraciones (`npm run db:migrate`), compila la versión de producción y corre `npm run test:e2e` en Chromium.
- La regla de `main` exige que esa verificación pase (**Require status checks to pass**): un pull request con tests fallando no se puede mergear, aunque tenga una aprobación.
- Cada ejecución genera un **reporte de cobertura** de los tests unitarios (qué porcentaje del código ejecutan). El resumen aparece en la página de la ejecución, en la pestaña **Actions**, y el reporte completo se descarga desde ahí como `cobertura`. Si fallan los tests de punta a punta, también se guarda el reporte de Playwright.

## 5. Cómo correr los tests

| Comando | Qué corre |
|---|---|
| `npm test` | Tests unitarios, una vez |
| `npm run test:watch` | Tests unitarios, que se vuelven a correr al guardar un archivo |
| `npm run test:coverage` | Tests unitarios con el reporte de cobertura, en `coverage/index.html` |
| `npm run test:int` | Tests de integración (requiere `docker compose up`) |
| `npm run test:e2e` | Tests de punta a punta |

> `npm test` y `npm run test:watch` están configurados (B7), igual que `npm run test:int` (B8) y `npm run test:e2e` (B9).
>
> Vitest toma como tests unitarios los archivos `src/**/*.test.ts` y los tests de componentes `src/**/*.test.tsx`, y deja afuera los `*.int.test.ts`, que necesitan la base de datos. La configuración está en `vitest.config.mts`.
>
> Los `*.int.test.ts` se corren con `vitest.int.config.mts`, contra una base de tests aparte que se crea de cero y se migra en cada corrida (ver la sección Tests de integración del README). Cada test empieza con `limpiarBase()` en un `beforeEach`, para no depender de lo que dejó el anterior.
>
> Playwright toma solo los archivos de `e2e/` y los corre en Chromium, con el tamaño de un celular y el de una computadora. Antes de la primera vez hay que instalar el navegador con `npx playwright install chromium`. Si `npm run dev` ya está corriendo, lo usa; si no, lo levanta solo. En CI prueba la versión de producción, con su propia `BETTER_AUTH_SECRET` (`.github/workflows/tests.yml`): en producción la app no arranca con la de `.env.example` (#170). Para probar la versión de producción en la computadora (`CI=1 npm run test:e2e`, después de `npm run build`), se pasa otra clave en la misma terminal. En bash es `BETTER_AUTH_SECRET=otra-clave-solo-para-probar CI=1 npm run test:e2e`, y en PowerShell, `$env:BETTER_AUTH_SECRET = "otra-clave-solo-para-probar"; $env:CI = "1"; npm run test:e2e`. En PowerShell las dos variables quedan puestas hasta cerrar la terminal (o hasta borrarlas con `Remove-Item Env:BETTER_AUTH_SECRET, Env:CI`), así que los comandos que se corran después en esa terminal también prueban la versión de producción. Los scripts de preparación la toman igual que la app, porque una variable de la terminal tiene prioridad sobre `.env`. La configuración está en `playwright.config.ts`.
>
> Los tests nunca suben nada al bucket real. Playwright levanta también un almacenamiento de fotos de prueba, `e2e/almacenamiento-de-prueba.ts`, en el puerto 9010, que imita lo que la app usa de S3 (subir, leer el tipo y el tamaño, mostrar y borrar) y guarda las fotos en memoria. Al servidor de la app le pasa valores `STORAGE_*` que apuntan ahí (ver `playwright.config.ts`). La mayoría de los tests de fotos igual intercepta la subida (`simularAlmacenamiento`); solo los recorridos completos, `e2e/crear-y-ver-mi-reclamo.spec.ts` (C1), `e2e/otro-vecino-adhiere.spec.ts` (C2) y `e2e/operador-resuelve.spec.ts` (C3), la dejan llegar, para que `crearReclamo` encuentre la foto y cree el reclamo. Si en cambio Playwright usa un `npm run dev` que ya estaba abierto, ese servidor toma las variables del `.env`: si no tiene las `STORAGE_*`, los tests que suben fotos fallan con "No se pudo preparar la subida de la foto", y si tiene las del bucket real, la C1, la C2 y la C3 cortan la subida y falla en lugar de subir la foto. Para evitarlo, cerrá `npm run dev` antes de `npm run test:e2e`.
>
> Tampoco se envía ningún correo (#115). Playwright levanta un servidor de correo de prueba, `e2e/correo-de-prueba.ts`, en los puertos 9025 y 9026, y le pasa a la app valores `SMTP_*` que apuntan ahí. Guarda los enlaces en memoria, y los tests los piden con `enlaceDelCorreo`. Si Playwright usa un `npm run dev` que ya estaba abierto, ese servidor toma las `SMTP_*` del `.env`: el test que verifica una cuenta falla porque no le llega el enlace y, si está la cuenta real, la app intenta mandar el correo a una dirección de `ejemplo.com`. Es otro motivo para cerrarlo antes.
>
> Ojo: en la computadora Playwright no comprueba que lo que está en el puerto 3000 sea esta app. Antes de levantar el servidor pide `http://localhost:3000`, y si **cualquier** programa contesta (con un código de 200 a 403), lo usa y no levanta `npm run dev` (#112). Si tenés abierto otro proyecto en ese puerto, los tests corren contra esa otra app y fallan de forma confusa: no encuentran los textos, los botones ni las pantallas de RiojaReporta. Antes de `npm run test:e2e`, cerrá lo que esté usando el puerto 3000 o asegurate de que sea el `npm run dev` de este proyecto. En CI no pasa: ahí no reutiliza nada, y si el puerto está ocupado falla con "http://localhost:3000 is already used".
>
> Antes de los tests, `e2e/sesion.setup.ts` carga las áreas y categorías iniciales como `npm run db:seed`, es decir, solo si la base no tiene ninguna área, y registra **una** vecina, **un** operador y **un** administrador, cuyas sesiones quedan guardadas. Antes vuelve vecinos a los "Operador de prueba" de corridas anteriores: en la base de la computadora se acumulaban, uno por corrida, y con unos 80 la tabla de Operadores pesaba diez veces más y, con muchos tests a la vez, tardaba más de lo que esperan los tests (#206). También registra una vecina por proyecto (`celular` y `escritorio`) solo para el test de cerrar sesión de `e2e/perfil.spec.ts` (`archivoSesionParaCerrar`): cerrar sesión borra la sesión de la base, así que no puede ser la que comparten los demás. Por lo mismo abre otras dos sesiones del operador, también una por proyecto, solo para el test que cierra la sesión desde la bandeja (`archivoSesionOperadorParaCerrar`, #227): es el mismo operador, no uno nuevo. Y registra `VECINAS_QUE_SUBEN_FOTOS` (12) vecinas para los tests que suben fotos en el paso 2 del nuevo reclamo: la app le permite a cada vecino 50 fotos por día (#182), y con una sola vecina una suite repetida llegaba al límite (#188). Esos tests usan `test.use({ storageState: async ({}, usar, testInfo) => usar(sesionParaSubirFotos(testInfo)) })`, que le da a cada test, en cada repetición, una de esas vecinas. Un test que necesita una sesión la reutiliza con `test.use({ storageState: ARCHIVO_SESION_VECINO })`, `ARCHIVO_SESION_OPERADOR` o `ARCHIVO_SESION_ADMINISTRADOR`, importados de `e2e/sesiones.ts`, en lugar de registrar su propio usuario: en producción, Better Auth permite unos 5 registros por minuto y 3 ingresos cada 10 segundos, y los tests corren en paralelo. Por eso la preparación registra al vecino llamando a Better Auth desde el código (`registrarConSesion`, que además da el correo por verificado) y no con un pedido HTTP: el límite solo cuenta los pedidos HTTP, y así queda lugar para los tests que prueban registrarse o entrar desde la pantalla. Ese código corre en `e2e/preparar-base.ts`, en un proceso aparte con tsx, como `npm run db:seed`: importado dentro de Playwright, con Node 22 falla al cargar la app. Un test nuevo no debería sumar pedidos a esas rutas si puede usar la sesión preparada. `e2e/administracion.spec.ts` corre en un proyecto aparte, `administracion`, solo con el tamaño de computadora y después de `celular` y `escritorio`: crea categorías, áreas y un usuario para hacerlo operador: una categoría aparecería en el paso 1 del nuevo reclamo mientras otro test comprueba que ahí estén exactamente las iniciales. Al terminar los borra (`e2e/administracion-de-prueba.ts`), y si una corrida se corta antes, `preparar-base.ts` borra los que quedaron (empiezan con "E2E "). Lo mismo con los reclamos de prueba: cada script borra los suyos al terminar su test, y `preparar-base.ts` borra los que quedaron de corridas cortadas (`e2e/reclamos-de-prueba-que-quedaron.ts`). Si no, se acumulaban de a cientos en la bandeja del operador de prueba, que los muestra todos, y con muchos tests a la vez tardaba más de lo que esperan los tests (#210). Esos datos quedan en la base de `DATABASE_URL`, que en la computadora es la de desarrollo. Los scripts que crean reclamos de prueba buscan las categorías iniciales por nombre (`e2e/categoria-de-prueba.ts`). Si alguien renombró una en esa base, fallan antes de crear nada, con un mensaje que lo explica: `db:seed` no la vuelve a crear (#113).

### Cómo comprobar una redirección al ingreso

Las pantallas protegidas leen la sesión dentro de un `<Suspense>` (`requerirSesion()` o `requerirRolEnPantalla()`; `requerirRol()` es para las acciones), porque `cacheComponents` no deja leerla afuera. Sin sesión, la respuesta **no es un 307**: es un 200, sin `Location`, y la redirección llega dentro del contenido, que el navegador aplica al recibirlo. Lo hace React, y además Next.js agrega un `<meta http-equiv="refresh">` que lo hace al segundo, por si no hay JavaScript. Pasa igual con `npm run dev` y con `npm run start`. Solo una página que redirige antes de cualquier `<Suspense>`, como `/administracion`, responde con un 307.

Por eso, un test de punta a punta que comprueba la redirección al ingreso espera la **dirección final** con `toHaveURL`, que reintenta hasta que el navegador termina de redirigir:

```ts
test("sin sesión, lleva al ingreso", async ({ page }) => {
  await page.goto("/perfil");

  await expect(page).toHaveURL(/\/ingreso$/);
});
```

No sirve comprobar el código de la respuesta (`(await page.goto("/perfil"))?.status()` da 200), ni pedir la página con `request.get`, que no ejecuta la redirección y también recibe un 200. Lo mismo vale para las otras redirecciones de las pantallas, como la de un vecino que intenta entrar a la bandeja. Ejemplos: `e2e/perfil.spec.ts`, `e2e/redireccion-segun-rol.spec.ts` y `e2e/administracion.spec.ts`.

## 6. Reglas de trabajo

- **Cada pull request incluye los tests de lo que agrega o modifica.** Es parte del criterio de terminado de cada tarea.
- Si se corrige un error, primero se escribe un test que lo reproduzca y después la corrección. Así el error no vuelve.
- No se desactiva ni se borra un test para que el pull request pase.

## 7. Evidencia para la defensa

| Pregunta | Dónde está la respuesta |
|---|---|
| ¿Dónde están los tests? | En las carpetas de cada módulo y en `e2e/` |
| ¿Cómo saben que pasan? | En la pestaña **Actions** del repositorio, con el historial de cada pull request |
| ¿Qué pasa si alguien rompe algo? | El pull request queda bloqueado hasta que los tests vuelven a pasar |
| ¿Cuánto código cubren? | En el reporte de cobertura de la última ejecución |
