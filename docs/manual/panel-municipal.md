# Manual de usuario — Panel municipal

Esta sección es para el personal de la municipalidad. Explica cómo ver los reclamos (pantalla 8, Bandeja), cómo atender uno (pantalla 9, Gestión de reclamo) y cómo administrar categorías, áreas y operadores (pantalla 10, Administración). El panel está pensado para usarse desde la computadora.

Hay dos roles:

- **Operador:** atiende los reclamos de su área.
- **Administrador:** ve los reclamos de todas las áreas y además entra a Administración.

Para entrar al panel, se usa la misma pantalla de ingreso que los vecinos (ver [Ingreso y perfil](ingreso-y-perfil.md)). Quien tiene el rol de operador o de administrador llega directamente a la bandeja.

## Pantalla 8, Bandeja

<img src="capturas/bandeja.png" alt="Bandeja del área con los totales por estado, los filtros, el buscador y la tabla de reclamos" width="720">

La bandeja del operador se llama "Reclamos del área" y muestra, debajo del título, el nombre de su área. La del administrador se llama "Reclamos de todas las áreas" y tiene una columna más, "Área".

Debajo del título están los totales: cuántos reclamos hay en cada estado, Recibido, En proceso, Resuelto y Rechazado, sin contar los filtros. Cada total tiene el color de su estado, el mismo que en la tabla y en el mapa de los vecinos. Al hacer clic en uno, la tabla muestra solo los reclamos en ese estado.

La tabla muestra, para cada reclamo, su número (#), la "Categoría", la "Dirección" (o "Sin dirección"), la "Fecha", las "Adhesiones" (cuántos vecinos se sumaron al reclamo) y el "Estado". Los reclamos están "Ordenados por cantidad de adhesiones.": arriba quedan los que afectan a más vecinos. Los reclamos anulados por el vecino no aparecen.

Para abrir un reclamo, hacé clic en cualquier parte de su fila.

En la barra de arriba, "Perfil" abre tu perfil, donde podés cerrar la sesión (ver [Ingreso y perfil](ingreso-y-perfil.md)). El administrador tiene ahí también el enlace a Administración.

### Filtrar y buscar

Arriba de la tabla hay dos filtros y un buscador:

- **Estado:** muestra solo los reclamos en ese estado. "Todos" los vuelve a mostrar.
- **Categoría:** muestra solo los reclamos de esa categoría. "Todas" los vuelve a mostrar.
- **"Buscar:"** encuentra los reclamos cuya dirección tenga lo que escribís, en cualquier parte y sin importar mayúsculas ni tildes: "martin" encuentra "San Martín". Busca mientras escribís. Los reclamos sin dirección no aparecen al buscar.

Los filtros y la búsqueda quedan en la dirección de la página: si la recargás o la guardás en favoritos, se abre con los mismos filtros. Si ningún reclamo coincide, la bandeja dice "No hay reclamos con estos filtros.". Si el área todavía no tiene reclamos, dice "No hay reclamos en la bandeja.".

## Pantalla 9, Gestión de reclamo

<img src="capturas/gestion.png" alt="Gestión de un reclamo con las fotos, el mapa, la descripción, el historial y el formulario Cambiar estado" width="720">

El título muestra el número del reclamo, la categoría y las adhesiones. Debajo están:

- **Las fotos** que subió el vecino, o "Este reclamo no tiene fotos.".
- **El mapa** con el lugar del reclamo y su dirección.
- **"Descripción del vecino"**, o "El vecino no escribió una descripción.". La gestión no dice qué vecino hizo el reclamo.
- **El estado, el área y la fecha** del reclamo.
- **"Historial"**: cada cambio de estado, con la fecha, quién lo hizo y su observación.

"← Bandeja" vuelve a la bandeja.

El operador solo puede abrir los reclamos de su área. El administrador puede abrir los de todas.

### Cambiar el estado

1. En "Cambiar estado", elegí el "Nuevo estado".
2. Si querés, escribí una "Observación" para el vecino: la ve en el detalle de su reclamo. Es "Obligatoria para rechazar el reclamo.", así el vecino sabe por qué. Admite hasta 500 caracteres.
3. Hacé clic en "Guardar cambio".

Al guardar, aparece "El reclamo pasó a En proceso." (o el estado que elegiste) y el cambio se suma al historial.

Los estados siguen este orden:

| Estado actual | Puede pasar a |
|---|---|
| Recibido | En proceso, Resuelto o Rechazado |
| En proceso | Resuelto o Rechazado |
| Resuelto o Rechazado | Ninguno: es un estado final |

Resuelto y Rechazado no se reabren: si el problema vuelve, el vecino hace otro reclamo. En un estado final, en lugar del formulario aparece, por ejemplo, "Este reclamo ya está Resuelto: su estado no se puede cambiar.".

| Aviso | Qué pasó y qué hacer |
|---|---|
| "Para rechazar el reclamo, escribí el motivo." | Elegiste Rechazado sin escribir la observación. Escribí el motivo y volvé a guardar. |
| "Elegí uno de los estados de la lista." | Mientras tenías la pantalla abierta, otra persona cambió el estado, y el que elegiste ya no corresponde. Recargá la página para ver el estado y el historial actuales. |
| "Mientras tanto, otra persona cambió el estado de este reclamo. Revisá el historial y, si hace falta, volvé a intentarlo." | Otra persona guardó un cambio en el mismo momento que vos. Tu cambio no se guardó. |

## Pantalla 10, Administración

<img src="capturas/administracion-categorias.png" alt="Administración, sección Categorías, con la tabla de categorías" width="720">

Solo para el administrador. Se llega desde su bandeja, con el enlace "Administración" de la barra de arriba, y "Bandeja", en la misma barra, vuelve a ella. Tiene tres secciones: "Categorías", "Áreas" y "Operadores". Cada una muestra una tabla, con "Editar" y "Dar de baja" en cada fila.

En categorías y áreas, dar de baja no borra nada: la fila sigue en la tabla, con No en la columna Activa y el botón "Dar de alta" para volver a activarla.

### Categorías

Son los tipos de problema que elige el vecino al hacer un reclamo, como Bache o Alumbrado. Cada una tiene un "Área que la atiende": sus reclamos van a la bandeja de esa área.

- **"+ Nueva categoría"** pide el nombre y el área que la atiende.
- **"Editar"** cambia el nombre o el área. Los reclamos de la categoría pasan a la bandeja de la nueva área.
- **"Dar de baja"**: la categoría deja de ofrecerse al hacer un reclamo y en el filtro del mapa, pero sus reclamos siguen en la bandeja. Si su área también está dada de baja, para darla de alta primero pasala a otra área con "Editar".

### Áreas

Son los sectores de la municipalidad que atienden los reclamos. La tabla muestra las "Categorías que atiende" cada una.

- **"+ Nueva área"** pide solo el nombre.
- **"Dar de baja"**: el área deja de ofrecerse para atender una categoría. No se puede dar de baja mientras atienda categorías activas: primero pasalas a otra área o dalas de baja.

### Operadores

<img src="capturas/nuevo-operador.png" alt="Formulario para hacer operador a un usuario, con su correo y el área" width="720">

Las cuentas no se crean acá: cada persona crea la suya al entrar a RiojaReporta. Para hacer operador a alguien:

1. Pedile que entre una vez a RiojaReporta, con "Entrar con Google" o con "Entrar con correo electrónico".
2. Hacé clic en "+ Nuevo operador".
3. Escribí el "Correo del usuario", el mismo con el que entró (como dice el formulario: "El correo con el que entra a RiojaReporta. Tiene que haber entrado al menos una vez."), y elegí su área.
4. Hacé clic en "Hacer operador". La próxima vez que entre, llega a la bandeja de su área.

El correo tiene que estar verificado, porque cualquiera podría haber registrado el de otra persona. Con Google ya lo está. Con correo y contraseña, queda verificado cuando toca el enlace que le llega al crear la cuenta y entra.

| Aviso | Qué pasó y qué hacer |
|---|---|
| "No hay ningún usuario registrado con ese correo. Tiene que entrar una vez a RiojaReporta antes de hacerlo operador." | Revisá el correo, o pedile que entre primero. |
| "Ese usuario no verificó su correo. Pedile que entre con su cuenta: ahí puede pedir el enlace para verificarlo." | Creó su cuenta con correo y contraseña, y todavía no la verificó. Cuando le llegue el enlace, tiene que tocarlo y entrar con su contraseña. Después, volvé a intentarlo. |
| "Ese usuario ya es operador. Para cambiarle el área, usá Editar en la tabla." | Ya es operador. |
| "Ese usuario es administrador: no se puede hacer operador." | Los administradores ya ven todas las áreas. |

"Editar" cambia solo el área del operador: su bandeja pasa a mostrar la nueva. "Dar de baja" lo vuelve vecino: puede seguir entrando, pero ya no ve la bandeja. Lo que anotó en el historial de los reclamos queda.
