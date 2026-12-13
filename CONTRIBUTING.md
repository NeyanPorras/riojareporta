# Cómo contribuir a RiojaReporta

Reglas de trabajo del equipo. Aplican a todos, incluido el dueño del repositorio.

## 1. Flujo de una tarea

1. **Tomar una tarea del tablero.** Asignarse el issue y moverlo a *En curso*. Trabajar en una sola tarea a la vez.
2. **Crear una rama desde `main` actualizado:**
   ```bash
   git switch main
   git pull
   git switch -c feat/reclamos-mis-reclamos
   ```
3. **Programar dentro del módulo propio**, respetando [la arquitectura](docs/arquitectura.md).
4. **Escribir los tests** de lo que se agrega ([estrategia de pruebas](docs/pruebas.md)) y correrlos localmente.
5. **Abrir el pull request** completando la plantilla y escribiendo `Closes #<número del issue>`.
6. **Esperar la revisión.** Corregir lo que se pida en la misma rama.
7. **Hacer el merge** cuando tenga una aprobación y los tests pasen: GitHub exige los tres trabajos de *Tests* (Unitarios, lint y tipos; Integración; y Punta a punta). La tarea pasa sola a *Terminada* y la rama se borra sola.

## 2. Nombres de ramas

`tipo/modulo-descripcion-corta`, en minúsculas y con guiones.

| Tipo | Para qué | Ejemplo |
|---|---|---|
| `feat` | Funcionalidad nueva | `feat/mapa-filtro-categoria` |
| `fix` | Corrección de un error | `fix/reclamos-anular-en-proceso` |
| `test` | Solo tests | `test/gestion-transiciones` |
| `docs` | Documentación | `docs/manual-panel-municipal` |
| `chore` | Configuración, dependencias, herramientas | `chore/base-github-actions` |
| `refactor` | Cambio interno sin alterar el comportamiento | `refactor/auth-requerir-rol` |

## 3. Mensajes de commit

Se usa el formato de **commits convencionales**: `tipo(alcance): descripción`, en minúsculas y en modo imperativo. El alcance es el módulo (`auth`, `reclamos`, `mapa`, `gestion`) o, para lo que es común a todos, `base`, `e2e`, `pruebas` o `manual`.

```
feat(reclamos): add photo step to the new claim form
fix(mapa): reject a second adhesion from the same user
test(gestion): cover forbidden state transitions
```

- Un commit por cambio lógico. No mezclar en un mismo commit cambios no relacionados.
- No subir archivos `.env`, claves ni datos personales reales.

## 4. Pull requests

- **Un pull request por tarea.** Si crece demasiado, la tarea no era atómica: se divide.
- Debe poder revisarse en menos de 30 minutos (como referencia, hasta unas 400 líneas cambiadas sin contar tests).
- Completar todas las secciones de la plantilla, incluidas **Problemas encontrados** y **Uso de IA**.
- Se mergea con **squash**, para que cada tarea quede como un solo commit en `main`. Es el único método habilitado en el repositorio.
- El **título del pull request** se convierte en el mensaje de ese commit, así que sigue el formato de commits convencionales: `feat(auth): add Google sign-in`. La descripción del pull request queda como cuerpo del commit.
- Al hacer el merge, la rama se borra automáticamente. Para seguir trabajando, volver a `main` y actualizarlo (`git switch main` y `git pull`).

## 5. Revisión de código

Quien revisa comprueba:

- [ ] El pull request cumple los criterios de aceptación del issue.
- [ ] El código está dentro del módulo correcto y respeta las reglas de dependencia de la arquitectura.
- [ ] Las Server Actions verifican la sesión y el rol en el servidor.
- [ ] Hay tests de lo nuevo, y pasan en GitHub Actions.
- [ ] No hay claves, datos personales ni archivos `.env` en el cambio.
- [ ] La plantilla está completa, incluido el registro de uso de IA.

Los comentarios se resuelven antes del merge. Una aprobación se pierde si se suben cambios después.

Las sugerencias que no bloquean el merge también se resuelven antes de mergear, de una de dos formas:

- se aplican en el mismo pull request, o
- quien abrió el pull request crea un issue con la plantilla **Tarea**, la etiqueta `tipo: mejora` y el enlace a la revisión, y deja el número del issue como respuesta en la revisión.

Así ninguna sugerencia queda olvidada en un pull request cerrado. Si quien abrió el pull request no está de acuerdo con una sugerencia, lo responde en la revisión y no hace falta crear el issue.

## 6. Definición de terminado

Una tarea está **terminada** cuando:

1. Cumple sus criterios de aceptación.
2. Incluye los tests correspondientes y pasan en GitHub Actions.
3. El pull request fue aprobado por otro integrante y está mergeado en `main`.
4. Si hubo un problema relevante, está registrado en la [bitácora](docs/bitacora/README.md).
5. Si cambió algo del informe técnico, está registrado en [cambios al informe](docs/cambios-al-informe.md).

## 7. Errores encontrados

Un error se reporta como issue con la plantilla **Bug**. Al corregirlo, primero se escribe un test que lo reproduce y después la corrección.
