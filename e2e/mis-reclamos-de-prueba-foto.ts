// Enlace de la foto de prueba de "Mis reclamos", en el almacenamiento falso que intercepta
// `mis-reclamos.spec.ts`. Está aparte porque el script que crea los datos no se puede importar
// desde los tests: corre apenas se carga. Lleva el id de la vecina: la base no admite el mismo
// enlace en dos fotos (#149), y cada proceso de los tests crea su propia vecina con su reclamo.
export const fotoDeMisReclamos = (vecinaId: string) => `https://almacenamiento.e2e.test/fotos/${vecinaId}/mis-reclamos.jpg`;
