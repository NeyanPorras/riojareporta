# RiojaReporta — Uso de inteligencia artificial

El profesor pidió documentar el uso de IA durante el desarrollo: herramientas, agentes y tokens consumidos. Este documento define **qué herramientas usamos, qué proveedores son de confianza y cómo se registra el consumo**.

## 1. Herramientas

- **Claude**, con suscripción Pro o Max de cada integrante, usado desde **Claude Code**.
- **Configuración obligatoria:** en Claude, *Configuración → Privacidad*, **desactivar la opción que permite usar los chats y las sesiones de código para entrenar los modelos**. Ver la sección 2.

## 2. Proveedores de confianza

El criterio es qué hace cada proveedor con el código que le enviamos: si lo usa para entrenar sus modelos o lo pueden leer personas.

### Claude con suscripción (lo que usamos)

La suscripción Pro o Max se rige por las **condiciones de consumidor** de Anthropic, no por las de la API. Desde octubre de 2025, cada usuario elige si sus chats y sesiones de código se usan para entrenar:

| Opción de entrenamiento | Qué pasa con los datos |
|---|---|
| **Desactivada (obligatorio en este proyecto)** | No se usan para entrenar nuevos modelos; se conservan 30 días |
| Activada | Se usan para entrenar; se conservan hasta 5 años |

Aun con la opción desactivada, se pueden usar para entrenar los comentarios que se envíen a Anthropic (por ejemplo, con los botones de valoración) y el material marcado en revisiones de seguridad. Fuentes: [anuncio de Anthropic](https://www.anthropic.com/news/updates-to-our-consumer-terms) y [condiciones de consumidor](https://www.anthropic.com/legal/consumer-terms).

### Otros proveedores (referencia)

| Proveedor | Qué dicen sus condiciones | Fuente |
|---|---|---|
| Anthropic (API de Claude) | No usa las entradas ni las salidas de la API para entrenar, salvo que el cliente lo acepte o envíe comentarios | [Anthropic](https://support.anthropic.com/en/articles/7996868-is-my-data-used-for-model-training) |
| OpenAI (API) | No usa los datos de la API para entrenar por defecto; los conserva hasta 30 días para control de abuso | [Meetily](https://meetily.ai/llm-privacy/openai) |
| Google Gemini (API **de pago**) | El contenido no se usa para mejorar sus productos | [Meetily](https://meetily.ai/llm-privacy/gemini) |

### Usar con precaución

| Proveedor | Motivo |
|---|---|
| Google Gemini (API **gratuita**) | El contenido puede usarse para mejorar los productos de Google y puede ser revisado por personas ([AMPM](https://ampm-aiops.com/en/guides/gemini-free-tier-data-tradeoff-2026/)) |
| Modelos gratuitos de otros proveedores | Cada uno tiene su propia política, y muchos no la publican con claridad |

### Regla general

- **Si no encontrás por escrito que el proveedor no entrena con los datos de la API, tratalo como "usar con precaución".**
- El código de RiojaReporta no es confidencial, así que los proveedores "con precaución" se pueden usar para programar.
- **Nunca, con ningún proveedor**, se envían:
  - el archivo `.env` ni ninguna clave, contraseña o token;
  - datos personales reales de vecinos (nombres, correos, direcciones particulares, fotos reales).

> Las políticas de los proveedores cambian. Las tablas se revisaron el 25/11/2026 y la de Claude con suscripción el 08/12/2026; ante una duda, consultar la página oficial del proveedor.

## 3. Registro de consumo

Cada integrante registra su consumo **en cada pull request**, en la sección "Uso de IA" de la plantilla del PR.

### Cómo obtener los tokens

Claude Code guarda localmente el registro de cada sesión, pero para las suscripciones no muestra un historial detallado de tokens. Por eso se usa **ccusage**, una herramienta de código abierto que lee esos registros locales:

```bash
npx ccusage@latest session
```

1. Ensanchar la terminal: en modo compacto, ccusage oculta las columnas de caché y de tokens totales.
2. Tomar **solo las filas de Claude** de las sesiones en que se trabajó en la tarea. ccusage también muestra otras herramientas instaladas, que no cuentan.
   - **Usar una sesión de Claude Code por tarea.** ccusage cuenta por sesión: si en la misma sesión se hizo otra tarea o una revisión, el total queda inflado y hay que separarlo a mano por la hora de los mensajes.
   - **Sesiones en la nube:** si se trabaja con Claude Code en la nube, los registros quedan en el entorno de esa sesión, no en la computadora del integrante, y se pierden al cerrarla. En ese caso, correr `npx ccusage@latest session` dentro de la misma sesión antes de terminarla.
3. Completar la plantilla del PR:
   - **Tokens de entrada = Input + Cache Create + Cache Read.** La columna *Input* sola cuenta únicamente la entrada que no pasó por la caché. En Claude Code casi todo pasa por la caché, así que *Input* queda casi en cero: en B3 fueron 28 tokens de 1.655.079. Se anota el total con su desglose, por ejemplo: `1.655.079 en total: 28 sin caché, 13.794 escritos en caché y 1.641.257 leídos de caché`.
   - **Tokens de salida = Output.**
   - No se usa *Total Tokens*, porque mezcla la entrada con la salida.
4. Para acotar el período se pueden usar filtros por fecha, como `--since AAAAMMDD`; confirmar las opciones con `npx ccusage@latest session --help`.

> La columna de costo en dólares es lo que costaría con la API. **No es un gasto real**: con la suscripción, el consumo está incluido. No se copia en el PR.

| Campo | Ejemplo |
|---|---|
| Tarea / PR | #12 — Registro de reclamos con fotos |
| Integrante | Kevin |
| Modelos usados | Claude Sonnet 5.5 |
| Tokens de entrada | 184.000 en total: 120 sin caché, 9.880 escritos en caché y 174.000 leídos de caché |
| Tokens de salida | 22.500 |
| Para qué se usó | Generar el formulario en pasos y los tests de `validarFotos` |
| Qué se corrigió a mano | La validación de cantidad de fotos permitía 4 |

El último campo es el más importante para el informe: muestra **qué hizo la IA y qué tuvieron que corregir ustedes**.

### Si se usó claude.ai

ccusage lee solo los registros de Claude Code. Las conversaciones en claude.ai (en el navegador o en la app de escritorio o del celular) no quedan en esos registros, y claude.ai no muestra cuántos tokens se usaron. Por eso:

- **Si en la tarea se usó solo claude.ai,** en "Tokens de entrada" y "Tokens de salida" se escribe `No disponible (claude.ai)`, y en "Para qué se usó" se cuenta qué se le pidió, por ejemplo: "Explicar cómo funciona el índice espacial de PostGIS".
- **Si se usaron claude.ai y Claude Code,** los tokens de Claude Code se miden con ccusage como siempre, y debajo de la tabla se agrega una nota que diga para qué se usó claude.ai y que esa parte no está medida. Por ejemplo: `> Además se usó claude.ai para revisar la redacción del manual; esos tokens no están incluidos porque claude.ai no los muestra.`

No se inventa ni se estima un número: en la suma semanal de la sección 4, esos PR se cuentan como "sin medir".

## 4. Totales para el informe

Al cerrar cada semana, un integrante (por turno, en orden alfabético) suma los consumos registrados en los PR de esa semana en la tabla de abajo.

Los tokens de entrada se suman con el mismo criterio: sin caché, escritos en caché y leídos de caché. Si un PR tiene una parte de claude.ai sin medir, se suma lo medido y en "PR incluidos" se marca ese PR con "(parte en claude.ai, sin medir)".

| Semana | Tokens de entrada | Tokens de salida | PR incluidos |
|---|---|---|---|
| | | | |
