# RiojaReporta — Pantallas

> Estado: **aprobado por el grupo** (25/11/2026). Los wireframes de cada pantalla están en [wireframes/wireframes.pdf](wireframes/wireframes.pdf).

## Vecino (celular)

| # | Pantalla | Qué contiene | Módulo |
|---|---|---|---|
| 1 | Ingreso | Botones "Entrar con Google" y "Entrar con correo electrónico", que abre el formulario para entrar, crear una cuenta (se verifica desde el correo) o pedir una contraseña nueva | Autenticación |
| 2 | Mapa (pantalla principal) | Mapa con los reclamos, filtro por categoría y botón "+ Nuevo reclamo" | Mapa |
| 3 | Detalle de reclamo | Fotos, categoría, estado, dirección, cantidad de adhesiones y botón "Yo también" | Mapa |
| 4 | Nuevo reclamo (en pasos) | 1. Categoría → 2. Fotos (1 a 3) → 3. Ubicación por GPS con pin ajustable y aviso si ya hay un reclamo cerca → 4. Descripción y dirección o referencia, las dos opcionales → 5. Confirmar: resumen y envío, que abre el detalle del reclamo | Reclamos (aviso: Mapa) |
| 5 | Mis reclamos | Lista de los reclamos propios con su estado | Reclamos |
| 6 | Detalle de mi reclamo | Fotos, categoría, estado, dirección, descripción, fecha y cantidad de adhesiones (sin "Yo también"), el historial de estados y el botón "Anular reclamo" (solo en estado Recibido) | Reclamos |
| 7 | Perfil | Nombre, correo y cerrar sesión | Autenticación |

## Municipalidad (computadora)

| # | Pantalla | Qué contiene | Módulo |
|---|---|---|---|
| 8 | Bandeja del área | Tabla de reclamos del área, filtros por estado y categoría, buscador por dirección, orden por cantidad de adhesiones | Gestión |
| 9 | Gestión de reclamo | Fotos, ubicación en el mapa, historial y cambio de estado con observación (En proceso, Resuelto o Rechazado) | Gestión |
| 10 | Administración | Secciones para categorías, áreas y operadores (alta, edición y baja) | Gestión |

## Decisiones de diseño

- La identidad visual es **Tierra riojana** (#231): terracota de Talampaya como color principal, fondo arena y verde olivo, con títulos en Bricolage Grotesque. Los colores están en `src/app/globals.css`. Cada estado de un reclamo tiene su color y su ícono (`src/shared/ui/estado-del-reclamo.tsx`): azul Recibido, naranja En proceso, verde Resuelto, rojo Rechazado y gris Anulado. El color nunca va solo: la etiqueta dice el nombre del estado y el pin del mapa lo dice al lector de pantalla. Cada categoría muestra un ícono según su nombre (`src/shared/ui/icono-de-categoria.tsx`), o un pin si no coincide con ninguno.
- El panel municipal (bandeja, gestión y administración) tiene arriba una barra con la marca, "Panel municipal" y sus enlaces, como "Administración" y "Bandeja" (#232). La bandeja muestra, antes de los filtros, cuántos reclamos hay en cada estado sin contar los filtros; cada total filtra la tabla por su estado.
- El mapa es la pantalla principal del vecino: primero ve lo que ya está reportado y después carga lo suyo.
- Mapa, Mis reclamos y Perfil tienen abajo la barra de pestañas "Mapa", "Mis reclamos" y "Perfil" (#138). Mis reclamos no tiene "Volver al mapa", porque la pestaña hace lo mismo. Los pasos del nuevo reclamo y los detalles no la muestran.
- El mapa y el detalle de reclamo son públicos: se ven sin sesión. Mis reclamos y el detalle de mi reclamo los abre solo un vecino; otro rol vuelve a su pantalla principal. El perfil lo abre cualquiera con sesión: el operador y el administrador lo ven sin pestañas y con "← Volver a la bandeja" (#214). Desde la bandeja se llega con el enlace "Perfil" de la barra de arriba, al lado de "Administración" para el administrador (#227).
- En el paso 3, la ubicación tiene que estar dentro de la ciudad de La Rioja (#151): el mapa no sale de la ciudad, y si el GPS ubica al vecino afuera, se lo avisa y marca el lugar en el mapa.
- En el paso 3, el GPS no siempre es exacto: la primera ubicación del teléfono suele venir del wifi o de las antenas. La app sigue escuchando al GPS hasta 15 segundos después de la primera ubicación, sin contar el tiempo que el vecino tarda en dar permiso, y mueve el pin a la mejor ubicación que recibe, hasta que una tiene 30 m de precisión o menos. Una primera ubicación aproximada fuera de la ciudad no corta esa espera: el aviso de que está afuera aparece solo si es precisa o si no llega ninguna de adentro. Si al final queda una peor, el mensaje avisa "Ubicación aproximada (a unos N m)" para que el vecino revise el pin. Si el vecino ya movió el pin, el GPS no se lo cambia (#229).
- El nuevo reclamo lo abre solo un vecino (#226). Sin sesión, lleva al ingreso; un operador o un administrador vuelve a la bandeja, aunque el mapa les muestra "+ Nuevo reclamo" igual que a todos.
- El aviso de reclamo cercano aparece en el paso 3 del nuevo reclamo, cuando ya se conoce la ubicación, para que el vecino pueda adherir en lugar de duplicar.
- Administración es una sola pantalla con tres secciones.
- El ingreso es el mismo para todos: según el rol, el usuario entra al mapa (vecino) o a la bandeja (operador o administrador).
- El administrador no tiene área: su bandeja muestra los reclamos de todas las áreas, con una columna Área. El operador ve solo los de su área (tarea G3).
- La gestión de un reclamo (`/bandeja/<número>`) sigue la misma regla: el operador solo abre los de su área, y un reclamo de otra área o anulado se muestra como no encontrado. No dice quién hizo el reclamo; el historial nombra solo a quien cambió el estado (tarea G6).
- El detalle de mi reclamo (`/mis-reclamos/<número>`) lo abre solo el vecino que hizo el reclamo: el de otro vecino se muestra como no encontrado. A diferencia del detalle público, abre también los anulados, y muestra la descripción y el historial de estados con la observación del operador, sin decir quién hizo cada cambio (tarea R10).
- Mientras el reclamo está en Recibido, el detalle de mi reclamo muestra el botón "Anular reclamo". Anular es definitivo, así que antes pregunta "¿Anular el reclamo N? No se puede deshacer.", con "Sí, anular" y "Cancelar". El reclamo anulado sigue en Mis reclamos y en su detalle, con el registro en el historial, pero deja de verse en el mapa, en su detalle público y en la bandeja. En otro estado el botón no aparece, y la acción también lo rechaza, por ejemplo si un operador lo pasó a En proceso mientras tanto (tarea R11).
- El buscador de la bandeja encuentra lo escrito en cualquier parte de la dirección, sin distinguir mayúsculas ni tildes ("martin" encuentra "San Martín"). Busca mientras se escribe y queda en la dirección de la página (`?buscar=`), como los filtros. Los reclamos sin dirección no aparecen al buscar (tarea G5).
- El formulario "Cambiar estado" de la gestión ofrece solo los estados a los que puede pasar el reclamo. Lo usan el operador, en los reclamos de su área, y el administrador, en todos. La observación es obligatoria solo para Rechazado. En un estado final, el formulario se reemplaza por un aviso (tarea G7).
- Cada sección de Administración tiene su propia dirección (`/administracion/categorias`, `/administracion/areas` y `/administracion/operadores`), así se puede volver a ella. Se llega desde la bandeja del administrador, con el enlace "Administración" (tarea G8); `/administracion` abre Categorías. Cada sección tiene sus formularios de alta (`/nueva` o `/nuevo`) y de edición (`/<número>`), a los que se llega con "+ Nueva categoría", "+ Nueva área" o "+ Nuevo operador", y con "Editar".
- Dar de baja una categoría no la borra: deja de ofrecerse al hacer un reclamo y en el filtro del mapa, pero sus reclamos siguen en la bandeja. Sigue en la tabla, con el botón "Dar de alta" para volver a activarla (tarea G8).
- Dar de baja un área tampoco la borra: deja de ofrecerse para atender una categoría, pero sus operadores y los reclamos de sus categorías la siguen usando. No se puede dar de baja mientras atienda categorías activas, porque sus reclamos nuevos irían a un área dada de baja: primero hay que pasarlas a otra área o darlas de baja. Por lo mismo, una categoría cuya área está dada de baja no se puede dar de alta hasta pasarla a otra área (tarea G9).
- Las cuentas las crea cada persona al entrar, con Google o con su correo. Para hacer operador a alguien, el administrador escribe el correo con el que se registró y elige un área activa: solo se puede con un vecino, no con un administrador ni con alguien que ya es operador. El vecino tiene que tener el correo verificado, porque cualquiera podría haber registrado el de otra persona: las cuentas de Google ya lo están, y las de correo y contraseña lo verifican con el enlace que les llega (#115). Editar cambia solo el área, y la bandeja del operador pasa a mostrar la nueva. Dar de baja a un operador lo vuelve vecino, sin área: puede seguir entrando, pero ya no ve la bandeja, y lo que anotó en el historial de los reclamos queda (tarea G10).
- Otras pantallas: `/ingreso/continuar` ("Entrando…") lleva a cada uno a la pantalla de su rol, o al reclamo desde el que tocó "Ingresá" (#157); un reclamo que no existe muestra "No encontramos ese reclamo"; si una pantalla falla, se muestra la pantalla de error (#120); y sin conexión, la app ya visitada abre con un aviso (B13). Se recarga sola cuando vuelve la conexión, y "Reintentar" prueba en el momento: si todavía no hay, lo avisa sin recargar (#234).
