# Las fotos livianas se subían con su EXIF, incluida la ubicación GPS

- **Fecha:** 2026-12-09
- **Integrante:** Kevin (lo detectó Neyan en la revisión)
- **Módulo:** reclamos (compresión de fotos, R2)
- **Pull request:** #101

## Qué pasó
`comprimirFoto` achica en el navegador cada foto antes de subirla. Para no recomprimir de más, tenía un atajo: un JPG que ya pesaba menos de 500 KB se devolvía tal cual. Los tests pasaban y el criterio de R3 (fotos de hasta 500 KB) se cumplía, pero en la revisión se vio que esas fotos se subían con todos sus metadatos EXIF.

En una foto de celular, el EXIF suele traer la ubicación GPS exacta donde se sacó, la fecha y la hora, y la marca y el modelo del teléfono. Las fotos de los reclamos son públicas: si un vecino saca la foto del bache de enfrente desde la ventana, cualquiera puede leer dónde vive.

Además, el atajo dejaba pasar sin achicar un JPG liviano de 4000x3000, aunque el máximo es de 1600 px.

## Causa
Solo las fotos que pasan por el canvas salen sin EXIF, porque `toBlob` arma un JPG nuevo con los píxeles y no copia los metadatos. El atajo saltaba el canvas, así que la app protegía la privacidad solo de las fotos pesadas.

Los tests no lo detectaron porque ninguno usaba una foto con EXIF, y el test del atajo comprobaba justamente que el archivo saliera igual.

## Solución
Se sacó el atajo: toda foto pasa por el canvas, aunque ya sea liviana. El costo es recomprimir un JPG que ya era chico, y con calidad 0,85 la diferencia no se nota.

El test unitario del atajo ahora comprueba lo contrario: que un JPG liviano también se procesa. Al test de navegador se le agregó un JPG liviano de 4000x3000 con un bloque EXIF (marca del teléfono y GPS), que comprueba que el resultado sale sin EXIF y con 1600 px como máximo.

## ¿Intervino la IA?
Sí. La IA escribió el atajo como una optimización, sin tener en cuenta que el canvas era lo que borraba el EXIF. El problema lo encontró la revisión, y el arreglo también se hizo con la IA (Claude Code), siguiendo lo que pidió la revisión.
