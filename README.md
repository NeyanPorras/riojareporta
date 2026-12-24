# RiojaReporta

Aplicación web progresiva para que los vecinos de la ciudad de La Rioja reporten problemas de la vía pública (baches, fallas del alumbrado, basurales y árboles que requieren poda) con fotografías y ubicación, vean en un mapa los reclamos existentes y adhieran a ellos. La Municipalidad cuenta con un panel para gestionar y priorizar su atención.

Trabajo Final Integrador — Grupo 11 — Tecnicatura Universitaria en Programación, UTN Facultad Regional La Rioja.

## Equipo

Uriel Ulises Rivero Molina, Victor Ezequiel Leguiza Abdala, Kevin Ignacio Azcurra Vergara y Nella Rodolfo Agustin Porras. Todos trabajan en todos los módulos: las tareas no tienen responsable fijo.

## Módulos

| Módulo | Carpeta |
|---|---|
| Autenticación y usuarios | `modules/auth` |
| Reclamos | `modules/reclamos` |
| Mapa público y adhesiones | `modules/mapa` |
| Gestión municipal | `modules/gestion` |

## Documentación

| Documento | Contenido |
|---|---|
| [División de tareas](docs/division-de-tareas.md) | Tareas, cómo se reparten, estimación, dependencias y criterio de terminado |
| [Arquitectura](docs/arquitectura.md) | Organización del código, comunicación con el servidor, base de datos, roles y pruebas |
| [Pantallas](docs/pantallas.md) y [wireframes](docs/wireframes/wireframes.pdf) | Las 10 pantallas aprobadas y su diseño de baja fidelidad |
| [Diagrama entidad-relación](docs/diagrama-entidad-relacion.png) | Estructura de la base de datos |
| [Pruebas](docs/pruebas.md) | Estrategia de tests, cómo correrlos y dónde ver los resultados |
| [Manual de usuario](docs/manual/README.md) | Cómo usar cada pantalla, con capturas |
| [Uso de IA](docs/uso-ia.md) | Herramientas, proveedores de confianza y registro de consumo |
| [Bitácora de problemas](docs/bitacora/README.md) | Problemas encontrados y cómo se resolvieron |
| [Cambios al informe](docs/cambios-al-informe.md) | Diferencias entre el informe técnico y lo que se desarrolla |
| [Cómo contribuir](CONTRIBUTING.md) | Ramas, commits, pull requests, revisión y definición de terminado |

## Tecnologías

TypeScript, Next.js, React, Tailwind CSS, shadcn/ui, PostgreSQL con PostGIS, Drizzle ORM, Better Auth, MapLibre GL JS con OpenFreeMap, Supabase Storage, Zod, Vitest, Playwright, Docker y GitHub Actions.

## Desarrollo local

Requisitos: Node.js 22 (desde 22.12), 24 o 26 en adelante, npm y Docker con Docker Compose. Para ver la versión de Node instalada: `node -v`.

```bash
npm install      # instala las dependencias
npm run dev      # levanta la app en http://localhost:3000
npm run lint     # revisa el código con ESLint
npm run build    # compila la versión de producción
npm test         # corre los tests unitarios
npm run test:watch # corre los tests unitarios y los repite al guardar un archivo
npm run test:coverage # corre los tests unitarios y genera el reporte de cobertura en coverage/
npm run test:int # corre los tests de integración (requiere la base levantada)
npm run test:e2e # corre los tests de punta a punta en un navegador (requiere la base levantada y migrada; la primera vez: npx playwright install chromium)
```

Los componentes visuales de [shadcn/ui](https://ui.shadcn.com/) se agregan con su herramienta y quedan en `src/shared/ui/` (configurado en `components.json`):

```bash
npx shadcn@latest add card   # ejemplo: agrega el componente Card
```

El código está en `src/`, organizado como describe la [arquitectura](docs/arquitectura.md): `app/` para las rutas, `modules/` para cada módulo y `shared/` para lo común.

La app se puede instalar en el celular: el manifiesto web está en `src/app/manifest.ts` y sus íconos en `public/icons/`. El dibujo original es `public/icons/icon.svg`; si se cambia, hay que volver a generar los PNG con las mismas medidas, y `npm test` comprueba que coincidan con el manifiesto.

Sin conexión, la app instalada igual abre y muestra un aviso. Lo hace el service worker, `public/sw.js`, que registra `src/app/registrar-service-worker.tsx`. Solo guarda la página del aviso (`public/sin-conexion.html`): las demás páginas se piden siempre a la red, para no mostrar datos viejos. Si se cambia `sin-conexion.html`, hay que subir `VERSION` en `sw.js`, para que los celulares guarden la página nueva. Para probarlo a mano: abrir la app, y en las herramientas de desarrollo del navegador, *Network* > *Offline*, recargar.

### Base de datos

PostgreSQL con PostGIS corre en Docker, con los valores por defecto de `compose.yaml`. La app se conecta con Drizzle ORM a través de `DATABASE_URL`, así que antes de `npm run dev` hay que crear el `.env` una vez:

```bash
cp .env.example .env
```

Para cambiar los valores de la base (por ejemplo, el puerto), editarlos en ese `.env` y actualizar también `DATABASE_URL`.

```bash
docker compose up -d     # levanta la base en segundo plano, en localhost:5432
docker compose ps        # muestra si la base está lista (healthy)
docker compose exec db psql -U riojareporta -c "SELECT postgis_version();"   # comprueba PostGIS
docker compose down      # apaga la base; los datos se conservan
docker compose down -v   # apaga la base y borra todos sus datos
```

Si se cambió `POSTGRES_USER` en `.env`, reemplazar `riojareporta` por ese usuario en el comando de `psql`.

La conexión con la base está en `src/shared/db/`, y los cambios de esquema se manejan con migraciones de Drizzle:

```bash
npm run db:generate   # genera una migración a partir de src/shared/db/schema.ts
npm run db:migrate    # aplica las migraciones pendientes a la base
npm run db:seed       # carga las áreas y categorías iniciales
```

La primera vez, después de `docker compose up -d`, hay que correr `npm run db:migrate` para crear las tablas y `npm run db:seed` para cargar las 4 áreas y las 4 categorías iniciales (`src/shared/db/datos-iniciales.ts`). `db:seed` solo carga datos en una base sin áreas: si ya hay alguna, no hace nada y lo avisa. Así no vuelve a crear un área o una categoría que un administrador renombró, ni cambia lo que ya existe.

El ingreso de usuarios usa Better Auth, configurado en `src/shared/auth/`, con su ruta en `/api/auth`. Necesita `BETTER_AUTH_SECRET` y `BETTER_AUTH_URL`, que ya están en `.env.example`. La clave de `.env.example` sirve solo para desarrollo: al publicar la app hay que generar una propia (ver [Publicar la app](#publicar-la-app)).

### Ingreso con correo y contraseña

Quien se registra con su nombre, correo y una contraseña de al menos 8 caracteres queda como **vecino**, pero no puede entrar hasta tocar el enlace que le llega por correo y escribir su contraseña (#115). Abrir el enlace no alcanza: si otra persona registró ese correo, el dueño le activaría la cuenta. El enlace vence en 1 hora y se puede pedir otro. Con "¿Olvidaste tu contraseña?" llega un enlace para elegir una nueva, que vence en 1 hora, sirve una sola vez y cierra las sesiones abiertas.

Mientras el correo no está verificado, Better Auth no une esa cuenta con la de Google: el ingreso con Google da el error `account_not_linked`. Así nadie puede registrar el correo de otra persona para compartir su cuenta. Si a alguien le registraron el correo, lo recupera eligiendo una contraseña nueva: el enlace le llega a esa persona, así que la cuenta queda verificada y la contraseña anterior deja de servir.

Las pantallas no dicen si un correo está registrado. A quien intenta registrarse con uno que ya tiene cuenta, se lo avisa un correo.

En producción, Better Auth limita los intentos de ingreso y de registro por dirección IP (unos 3 ingresos cada 10 segundos y 5 registros por minuto), y los pedidos de correos (3 por minuto), y responde 429 a los que se pasan.

### Envío de correos

La app envía los correos por SMTP con nodemailer (`src/shared/correo/`), con una cuenta de Gmail del proyecto. Para cambiar de proveedor alcanza con cambiar estas variables:

| Variable | Valor |
|---|---|
| `SMTP_HOST` | Servidor. Con Gmail, `smtp.gmail.com` |
| `SMTP_PORT` | Puerto. Con Gmail, `465`, que es el valor por defecto. Con otro puerto, la app exige STARTTLS |
| `SMTP_USER` | Usuario. Con Gmail, la dirección de la cuenta |
| `SMTP_PASSWORD` | Contraseña. Con Gmail, una **contraseña de aplicación**, no la de la cuenta |
| `SMTP_FROM` | Dirección desde la que se envían. Si falta, usa `SMTP_USER` |

**Para desarrollar no hacen falta.** Sin `SMTP_HOST`, `npm run dev` muestra cada correo en la terminal, con su enlace, en lugar de enviarlo. En producción, sin `SMTP_HOST` la app funciona, pero nadie puede verificar una cuenta ni cambiar su contraseña: cada envío queda como error en los registros del servidor.

Para crear la contraseña de aplicación, en la cuenta de Gmail del proyecto: activar la verificación en dos pasos y crear una en [Contraseñas de aplicaciones](https://myaccount.google.com/apppasswords). Se carga solo en `.env` y en el servicio donde se publique la app: no se sube al repositorio ni se comparte en el chat del equipo. Gmail permite unos 500 envíos por día.

Los tests nunca envían correos. Los de integración los guardan en memoria (`src/shared/correo/tests/correos-en-memoria.ts`) y los de punta a punta usan un servidor de prueba (`e2e/correo-de-prueba.ts`).

### Ingreso con Google

Para probar el ingreso con Google hacen falta credenciales de OAuth de Google Cloud, en `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` dentro de `.env`. Sin ellas la app funciona, pero el ingreso con Google da error y el servidor avisa `Social provider google is missing clientId or clientSecret`. Para crearlas:

1. En [Google Cloud Console](https://console.cloud.google.com/), crear un proyecto (o usar el del equipo).
2. En *Google Auth Platform* (antes, *Pantalla de consentimiento de OAuth*), configurar la app con el nombre RiojaReporta y público **Externo**. Mientras esté en modo de prueba, solo pueden entrar las cuentas agregadas como usuarios de prueba.
3. En *Clientes* (o *APIs y servicios* > *Credenciales*), crear un **ID de cliente de OAuth** de tipo *Aplicación web*, con este URI de redireccionamiento autorizado:
   ```
   http://localhost:3000/api/auth/callback/google
   ```
   En producción se agrega el mismo camino con la dirección real de la app.
4. Copiar el ID de cliente y el secreto a `.env`. El secreto no se sube al repositorio ni se comparte en el chat del equipo.

Quien entra con Google por primera vez queda registrado como **vecino**. Los tests no usan Google: simulan su respuesta (`src/shared/auth/google.int.test.ts`).

### Fotos en Supabase Storage

Las fotos de los reclamos se suben directo desde el navegador a Supabase Storage, con una URL temporal que entrega el servidor (`pedirUrlDeSubidaDeFoto`, en el módulo `reclamos`). Solo la puede pedir un vecino. La app usa el protocolo compatible con S3, así que se configura con estas variables en `.env`:

| Variable | Valor |
|---|---|
| `STORAGE_ENDPOINT` | Endpoint S3 del proyecto, por ejemplo `https://<proyecto>.storage.supabase.co/storage/v1/s3` |
| `STORAGE_REGION` | Región del proyecto, por ejemplo `us-east-1` |
| `STORAGE_ACCESS_KEY_ID` | ID de la clave de acceso S3 |
| `STORAGE_SECRET_ACCESS_KEY` | Secreto de la clave de acceso S3 |
| `STORAGE_BUCKET` | Nombre del bucket, por ejemplo `fotos` |
| `STORAGE_PUBLIC_URL` | Dirección pública del bucket: `https://<proyecto>.supabase.co/storage/v1/object/public/<bucket>` |

Para prepararlo, en el proyecto de Supabase del equipo:

1. En *Storage*, crear el bucket como **público** (las fotos se ven por su enlace), con **límite de tamaño de 5 MB** y **tipos permitidos** `image/jpeg`, `image/png` e `image/webp`. Esos límites los controla Supabase: aunque alguien pida la URL sin pasar por la pantalla, no puede subir otro tipo de archivo ni uno más grande.
2. En *Storage* > *Settings* (o *S3*), activar la conexión por **S3 protocol** y copiar el endpoint y la región.
3. Ahí mismo, crear una **clave de acceso** y copiar el ID y el secreto a `.env`. El secreto no se sube al repositorio ni se comparte en el chat del equipo: da acceso total al almacenamiento.

La URL firmada vence a los 5 minutos y lleva el tipo de la foto en la firma: hay que subirla con un `PUT` y el mismo `Content-Type`. Cada foto se guarda en `reclamos/<id aleatorio>.<extensión>`: el enlace es público, así que no lleva el id del usuario. De quién es cada foto queda en la base.

Con las variables cargadas, `npm run test:int` también sube una foto de prueba al bucket, comprueba que se ve por su enlace y que el bucket rechaza otros tipos y fotos de más de 5 MB, cada uno con su código de error, y después la borra (`src/shared/storage/almacenamiento.int.test.ts`). Sin las variables, esa prueba se saltea, como pasa en GitHub Actions.

### Tests de integración

Los tests de integración (`*.int.test.ts`) corren contra una base aparte, en el mismo servidor de Docker: la de `DATABASE_URL` con `_test` agregado al nombre (por ejemplo, `riojareporta_test`). Con la base levantada:

```bash
npm run test:int
```

Cada corrida borra la base de tests, la vuelve a crear y le aplica las migraciones; la base de desarrollo no se toca. Para usar otra base, definir `TEST_DATABASE_URL`: su nombre tiene que terminar en `_test`, o los tests no arrancan. Dentro de un test, `limpiarBase()` (`src/shared/db/tests/limpiar-base.ts`) vacía todas las tablas; se llama en un `beforeEach`. El ejemplo está en `src/shared/db/queries.int.test.ts`.

## Publicar la app

Para publicar la app, en el servidor o servicio donde corra, hay que cargar las variables de `.env.example` con valores propios. **No se copia `.env.example` tal cual**: tiene valores de desarrollo que están en el repositorio, así que cualquiera los conoce.

1. **Una `BETTER_AUTH_SECRET` propia.** Better Auth la usa para firmar las cookies de sesión y los enlaces de verificación de correo. Quien la conoce puede firmar un enlace que marque como verificado el correo de una cuenta que registró él mismo con el correo de otra persona, y así un administrador podría hacerla operador (ver G10 y #115). La de `.env.example` es pública. Better Auth solo rechaza su propia clave de ejemplo, no la nuestra, así que la app la rechaza por su cuenta: en producción, con la clave de `.env.example`, el servidor no arranca y avisa que hay que generar una propia (`src/instrumentation-node.ts`, #170). Se genera una nueva para la app publicada:

   ```bash
   openssl rand -base64 32
   ```

   Se carga solo en las variables del servidor: no se sube al repositorio ni se comparte en el chat del equipo, y no se usa la misma en desarrollo. Si alguna vez se filtra, se genera otra: al cambiarla se cierran todas las sesiones abiertas y cada usuario vuelve a entrar.
2. **`BETTER_AUTH_URL`** con la dirección real de la app, con `https://`. Los enlaces de los correos salen de ahí: sin ella, alguien podría pedir un cambio de contraseña ajeno con un enlace a otro sitio.
3. **`DATABASE_URL`** de una base PostgreSQL con PostGIS. La primera vez se corren `npm run db:migrate` y `npm run db:seed` contra esa base (ver [Base de datos](#base-de-datos)).
4. **`GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`**, con el URI de redireccionamiento de la dirección real agregado en Google Cloud (ver [Ingreso con Google](#ingreso-con-google)).
5. **Las variables `STORAGE_*`** del bucket de fotos (ver [Fotos en Supabase Storage](#fotos-en-supabase-storage)).
6. **Las variables `SMTP_*`** de la cuenta de correo (ver [Envío de correos](#envío-de-correos)). Sin ellas, quien se registra con correo y contraseña no puede entrar.
7. Compilar y arrancar la versión de producción:

   ```bash
   npm run build
   npm run start
   ```

   Para probar la versión de producción en la computadora pasa lo mismo: `npm run start` no arranca con la clave de `.env.example`. Se le pasa otra en la terminal, sin cambiar `.env`. En bash (Git Bash, macOS o Linux) vale solo para ese comando:

   ```bash
   BETTER_AUTH_SECRET=otra-clave-solo-para-probar npm run start
   ```

   En PowerShell, la terminal por defecto de Windows, la variable queda puesta hasta cerrar la terminal, o hasta borrarla con `Remove-Item Env:BETTER_AUTH_SECRET`:

   ```powershell
   $env:BETTER_AUTH_SECRET = "otra-clave-solo-para-probar"; npm run start
   ```

## Cómo trabajamos

Cada tarea es un issue del tablero del proyecto, se desarrolla en su propia rama y entra a `main` con un pull request revisado por otro integrante y con los tests en verde. El detalle está en [CONTRIBUTING.md](CONTRIBUTING.md).

## Estado

En desarrollo. El avance de cada tarea se sigue en el tablero del proyecto (ver [División de tareas](docs/division-de-tareas.md)).
