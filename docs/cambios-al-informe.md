# RiojaReporta — Cambios respecto del informe técnico

El informe técnico entregado (anteproyecto, segunda entrega corregida del 19/11/2026) es la planificación oficial del proyecto. Este documento registra **cada diferencia entre lo planificado en el informe y lo que se decide o se hace durante el desarrollo**, para actualizar el informe en la próxima entrega.

## Cómo se usa

- Cada vez que una decisión cambie algo del informe, se agrega una fila en la tabla de cambios.
- **Estado:** *Pendiente* (todavía no se pasó al informe), *Aplicado* (ya está en el informe) o *Sin cambio* (se revisó y el informe sigue siendo válido).
- Antes de cada entrega, se pasan al informe los cambios pendientes.

## Cambios registrados

| # | Fecha | Apartado del informe | Qué cambia | Motivo | Estado |
|---|---|---|---|---|---|
| 1 | 06/12/2026 | 6. Tecnologías (Tabla 1), fila "Almacenamiento de imágenes" | El informe dice "Servicio de almacenamiento de objetos en la nube". Se eligió **Supabase Storage** (plan gratuito). | No pide tarjeta y el excedente no genera cobros; ver [arquitectura.md](arquitectura.md#fotos) | Pendiente |
| 2 | 06/12/2026 | 6. Tecnologías (Tabla 1), fila "Mapas" | El informe dice "MapLibre GL JS con cartografía de OpenStreetMap". Se precisa el proveedor: **OpenFreeMap**, que sirve los datos de OpenStreetMap. | Sin registro, clave ni límite de uso; ver [arquitectura.md](arquitectura.md#mapas) | Pendiente |
| 3 | 06/12/2026 | 6. Tecnologías (Tabla 1) | Faltan las herramientas de validación y de pruebas: **Zod**, **Vitest**, **Playwright** y **GitHub Actions**. | Se definió la estrategia de pruebas; ver [pruebas.md](pruebas.md) | Pendiente |
| 4 | 06/12/2026 | 4. Objetivos específicos, OE26, y 7. Diagrama de Gantt, etapa 10 | El informe ubica las pruebas al final (semanas 11 y 12). Ahora **cada tarea incluye sus tests** y la integración continua los corre en cada pull request; al final quedan los tests de punta a punta y la corrección de errores. | Detectar errores cuando se producen y no al final | Pendiente |
| 5 | 07/12/2026 | 4. Objetivos específicos | Las 57 tareas atómicas se compararon con los 27 objetivos específicos: **cada tarea corresponde a un objetivo y ningún objetivo quedó sin tareas**. La pantalla de Perfil (tarea A7) forma parte de OE14, gestión de roles y usuarios. | Verificar que el desarrollo cumpla lo planificado | Sin cambio |
| 6 | 07/12/2026 | 7. Diagrama de Gantt | La planificación está en semanas relativas, así que el inicio tardío del desarrollo no cambia el informe. Para el informe final conviene comparar la duración planificada con la real de cada etapa. | El profesor pidió una planificación tentativa, sin fechas | Sin cambio |
| 7 | 07/12/2026 | 8. Diagrama Entidad-Relación | Revisado al terminar la tarea B5. Para que funcione Better Auth: **se agrega la tabla `VERIFICACION`** (códigos temporales del ingreso por correo: identificador, valor, expira_en, creado_en y actualizado_en); `USUARIO` suma `email_verificado` y `actualizado_en`; `SESION` suma `token`, `direccion_ip`, `agente_usuario`, `creado_en` y `actualizado_en`; `CUENTA` suma `id_en_proveedor`, los tokens del proveedor, `alcance`, `contrasena`, `creado_en` y `actualizado_en`. Además, `ADHESION` tiene una restricción única (reclamo_id, usuario_id) y `HISTORIAL_ESTADO.estado_anterior` queda vacío en el primer registro. Las demás tablas quedan como en el DER. | El esquema de las tablas de sesión lo define la librería de autenticación; ver [arquitectura.md](arquitectura.md#4-base-de-datos) | Pendiente |
| 8 | 07/12/2026 | 7. Diagrama de Gantt, y hojas de apoyo (Gantt detallado y división de módulos) | Las tareas **ya no tienen responsable fijo**: todos trabajan en todos los módulos y cada uno toma la próxima tarea disponible. El informe corregido ya no asigna responsables; las hojas de apoyo, que sí los tienen, quedan reemplazadas por [division-de-tareas.md](division-de-tareas.md). | Indicación del profesor: todos hacen todo, y no conviene cargar a un solo integrante con la base técnica | Sin cambio en el informe |
| 9 | 09/12/2026 | 8. Diagrama Entidad-Relación, párrafo de la tabla Reclamo | El informe nombra los cinco estados, pero no qué cambios se permiten. Se definieron en la tarea G1: **un operador pasa de Recibido a En proceso, Resuelto o Rechazado, y de En proceso a Resuelto o Rechazado**. Resuelto, Rechazado y Anulado son finales; anular lo hace solo el vecino, en Recibido. | Que la acción de cambiar el estado y la pantalla de gestión sigan una sola regla; ver [arquitectura.md](arquitectura.md#4-base-de-datos) | Pendiente |
| 10 | 12/12/2026 | 8. Diagrama Entidad-Relación | **Se agrega la tabla `SUBIDA_FOTO`** (id, usuario_id, ruta, creado_en): anota cada foto que un vecino pidió subir y todavía no está en un reclamo. Sirve para limitar cuántas fotos sube cada vecino por día y para borrar del almacenamiento las que no se usaron (#140). La `ruta` es única, y `usuario_id` queda vacío si se borra el usuario. Además, `RECLAMO_FOTO.url` pasa a ser única: una foto está en un solo reclamo (#149). | Que nadie llene el almacenamiento gratuito (1 GB) con fotos que no usa; ver [arquitectura.md](arquitectura.md#fotos) | Pendiente |
| 11 | 13/12/2026 | 6. Tecnologías (Tabla 1) | Se agrega el **envío de correos**, para verificar la cuenta y recuperar la contraseña (#115): **Gmail por SMTP** con nodemailer, con una cuenta de Gmail del proyecto y una contraseña de aplicación. Se decidió, pero todavía no está implementado. | El grupo no tiene dominio propio: Resend y Mailgun piden verificar uno, y SendGrid ya no tiene plan gratuito. Gmail es gratis y permite unos 500 envíos por día. Con nodemailer, si más adelante hay dominio, se cambia de proveedor cambiando solo las variables de entorno | Pendiente |

## Para el informe final

Elementos que no estaban en el anteproyecto y conviene incorporar, por ejemplo como anexos:

- Arquitectura de la aplicación ([arquitectura.md](arquitectura.md)).
- Wireframes de las 10 pantallas ([pantallas.md](pantallas.md)).
- Estrategia de pruebas y su evidencia ([pruebas.md](pruebas.md)).
- Registro de uso de inteligencia artificial ([uso-ia.md](uso-ia.md)) y bitácora de problemas ([bitacora](bitacora/README.md)), pedidos por el profesor.
