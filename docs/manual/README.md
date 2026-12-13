# Manual de usuario de RiojaReporta

Cómo usar RiojaReporta, pantalla por pantalla. Los números de pantalla son los de [docs/pantallas.md](../pantallas.md).

| Sección | Pantallas |
|---|---|
| [Ingreso y perfil](ingreso-y-perfil.md) | 1, Ingreso, y 7, Perfil |
| [Mapa y adhesiones](mapa-y-adhesiones.md) | 2, Mapa, y 3, Detalle de reclamo |
| [Nuevo reclamo y Mis reclamos](nuevo-reclamo-y-mis-reclamos.md) | 4, Nuevo reclamo, 5, Mis reclamos, y 6, Detalle de mi reclamo |

Cada sección es un archivo aparte, así varias se pueden escribir a la vez sin pisarse. Al agregar una, sumala a esta tabla.

## Capturas

Las capturas están en [capturas/](capturas/) y se sacan con Playwright, en el tamaño de celular del proyecto `celular`, para que muestren la app tal como está.

Cada sección tiene un test en `e2e/` (por ejemplo, `e2e/manual-ingreso-y-perfil.spec.ts`) que recorre sus pantallas en el estado de cada captura. El test comprueba que cada texto que el manual cita entre comillas, como un botón o un aviso, esté en la pantalla, y que existan las capturas que el manual muestra. Así, si cambia una pantalla, el test falla hasta que se actualice el manual.

Para una sección nueva, `e2e/manual-de-prueba.ts` tiene esas comprobaciones, el guardado de las capturas y lo que hace falta para las que muestran el mapa o números de reclamo.

Para volver a sacar las capturas de una sección, con la base levantada (ver [docs/pruebas.md](../pruebas.md), sección 5), corré su test con `ACTUALIZAR_CAPTURAS=1`.

En PowerShell:

```powershell
$env:ACTUALIZAR_CAPTURAS = "1"; npx playwright test e2e/manual-ingreso-y-perfil.spec.ts --project=celular; Remove-Item Env:ACTUALIZAR_CAPTURAS
```

En bash:

```bash
ACTUALIZAR_CAPTURAS=1 npx playwright test e2e/manual-ingreso-y-perfil.spec.ts --project=celular
```

Sin esa variable, el test no escribe nada: en GitHub Actions solo comprueba.
