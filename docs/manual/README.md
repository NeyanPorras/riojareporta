# Manual de usuario de RiojaReporta

Cómo usar RiojaReporta, pantalla por pantalla. Los números de pantalla son los de [docs/pantallas.md](../pantallas.md).

| Sección | Pantallas |
|---|---|
| [Ingreso y perfil](ingreso-y-perfil.md) | 1, Ingreso, y 7, Perfil |
| [Mapa y adhesiones](mapa-y-adhesiones.md) | 2, Mapa, y 3, Detalle de reclamo |
| [Nuevo reclamo y Mis reclamos](nuevo-reclamo-y-mis-reclamos.md) | 4, Nuevo reclamo; 5, Mis reclamos, y 6, Detalle de mi reclamo |
| [Panel municipal](panel-municipal.md) | 8, Bandeja; 9, Gestión de reclamo, y 10, Administración |

Cada sección es un archivo aparte, así varias se pueden escribir a la vez sin pisarse. Al agregar una, sumala a esta tabla: si falta, falla `e2e/manual-indice.spec.ts`.

## Capturas

Las capturas están en [capturas/](capturas/) y se sacan con Playwright, para que muestren la app tal como está. Cada sección usa el tamaño de pantalla de quien la usa: las de los vecinos, el del proyecto `celular`; la del panel municipal, el del proyecto `escritorio`.

| Sección | Test | Proyecto de las capturas |
|---|---|---|
| Ingreso y perfil | `e2e/manual-ingreso-y-perfil.spec.ts` | `celular` |
| Mapa y adhesiones | `e2e/manual-mapa-y-adhesiones.spec.ts` | `celular` |
| Nuevo reclamo y Mis reclamos | `e2e/manual-nuevo-reclamo-y-mis-reclamos.spec.ts` | `celular` |
| Panel municipal | `e2e/manual-panel-municipal.spec.ts` | `escritorio` |

El test de cada sección recorre sus pantallas en el estado de cada captura. El test comprueba que cada texto que el manual cita entre comillas, como un botón o un aviso, esté en la pantalla, y que existan las capturas que el manual muestra. Así, si cambia una pantalla, el test falla hasta que se actualice el manual.

Para una sección nueva, `e2e/manual-de-prueba.ts` tiene esas comprobaciones, el guardado de las capturas y lo que hace falta para las que muestran el mapa o números de reclamo.

Para volver a sacar las capturas de una sección, con la base levantada (ver [docs/pruebas.md](../pruebas.md), sección 5), corré su test con `ACTUALIZAR_CAPTURAS=1`, en el proyecto de sus capturas. Por ejemplo, para Ingreso y perfil:

En PowerShell:

```powershell
$env:ACTUALIZAR_CAPTURAS = "1"; npx playwright test e2e/manual-ingreso-y-perfil.spec.ts --project=celular; Remove-Item Env:ACTUALIZAR_CAPTURAS
```

En bash:

```bash
ACTUALIZAR_CAPTURAS=1 npx playwright test e2e/manual-ingreso-y-perfil.spec.ts --project=celular
```

Sin esa variable, el test no escribe nada: en GitHub Actions solo comprueba.

Con `ACTUALIZAR_CAPTURAS`, el mapa no se reemplaza por uno de prueba: las capturas que lo muestran necesitan llegar a OpenFreeMap (`tiles.openfreemap.org`). Sin acceso, salen con el aviso "No se pudo cargar el mapa" en lugar de las calles: revisalas antes de subirlas.

Corré solo el test de la sección, como en el ejemplo, no la suite completa con la variable puesta: al sacar sus capturas, un test puede poner sus reclamos donde otro no los espera (por ejemplo, `e2e/manual-nuevo-reclamo-y-mis-reclamos.spec.ts` pone el pin en el centro, para que se vean las calles).
