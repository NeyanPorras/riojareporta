// Esquema único de la base de datos (ver docs/arquitectura.md, sección 4).
// Sigue el diagrama entidad-relación (docs/diagrama-entidad-relacion.png). Las tablas
// `usuario`, `sesion`, `cuenta` y `verificacion` llevan además los campos que exige
// Better Auth; la tarea A1 le indica a Better Auth estos nombres en castellano.
import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { puntoGps } from "./punto-gps";

export const ROLES = ["vecino", "operador", "administrador"] as const;
export type Rol = (typeof ROLES)[number];

export const ESTADOS_RECLAMO = [
  "recibido",
  "en_proceso",
  "resuelto",
  "rechazado",
  "anulado",
] as const;
export type EstadoReclamo = (typeof ESTADOS_RECLAMO)[number];

// Arma `columna in ('a', 'b', ...)` para las restricciones `check` de valores fijos.
function valorPermitido(columna: string, valores: readonly string[]) {
  const lista = valores.map((valor) => `'${valor}'`).join(", ");
  return sql.raw(`${columna} in (${lista})`);
}

const creadoEn = () =>
  timestamp("creado_en", { withTimezone: true }).notNull().defaultNow();
const actualizadoEn = () =>
  timestamp("actualizado_en", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// Áreas municipales que atienden los reclamos (por ejemplo, Alumbrado Público).
export const area = pgTable("area", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  nombre: text("nombre").notNull().unique(),
  activa: boolean("activa").notNull().default(true),
});

// Categorías de reclamo. Cada una la atiende un área.
export const categoria = pgTable("categoria", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  nombre: text("nombre").notNull().unique(),
  areaId: integer("area_id")
    .notNull()
    .references(() => area.id),
  activa: boolean("activa").notNull().default(true),
});

// Usuarios: vecinos, operadores y administradores. El id lo genera Better Auth.
// Solo los operadores tienen área, y todo operador tiene una.
export const usuario = pgTable(
  "usuario",
  {
    id: text("id").primaryKey(),
    nombre: text("nombre").notNull(),
    email: text("email").notNull().unique(),
    emailVerificado: boolean("email_verificado").notNull().default(false),
    imagen: text("imagen"),
    rol: text("rol", { enum: ROLES }).notNull().default("vecino"),
    areaId: integer("area_id").references(() => area.id),
    // Último cambio de nombre desde el perfil: hay que esperar para el siguiente (#241). `null`, si nunca lo cambió.
    nombreCambiadoEn: timestamp("nombre_cambiado_en", { withTimezone: true }),
    creadoEn: creadoEn(),
    actualizadoEn: actualizadoEn(),
  },
  () => [
    check("usuario_rol_valido", valorPermitido("rol", ROLES)),
    check(
      "usuario_area_solo_operador",
      sql`(rol = 'operador') = (area_id is not null)`,
    ),
  ],
);

// Sesiones abiertas (Better Auth).
export const sesion = pgTable(
  "sesion",
  {
    id: text("id").primaryKey(),
    usuarioId: text("usuario_id")
      .notNull()
      .references(() => usuario.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    expiraEn: timestamp("expira_en", { withTimezone: true }).notNull(),
    direccionIp: text("direccion_ip"),
    agenteUsuario: text("agente_usuario"),
    creadoEn: creadoEn(),
    actualizadoEn: actualizadoEn(),
  },
  (t) => [index("sesion_usuario_id_idx").on(t.usuarioId)],
);

// Formas de ingreso de cada usuario (Better Auth): Google o correo electrónico.
export const cuenta = pgTable(
  "cuenta",
  {
    id: text("id").primaryKey(),
    usuarioId: text("usuario_id")
      .notNull()
      .references(() => usuario.id, { onDelete: "cascade" }),
    // Proveedor de ingreso ("google" o el de correo) y el id del usuario en ese proveedor.
    proveedor: text("proveedor").notNull(),
    idEnProveedor: text("id_en_proveedor").notNull(),
    tokenAcceso: text("token_acceso"),
    tokenRefresco: text("token_refresco"),
    tokenId: text("token_id"),
    tokenAccesoExpiraEn: timestamp("token_acceso_expira_en", {
      withTimezone: true,
    }),
    tokenRefrescoExpiraEn: timestamp("token_refresco_expira_en", {
      withTimezone: true,
    }),
    alcance: text("alcance"),
    contrasena: text("contrasena"),
    creadoEn: creadoEn(),
    actualizadoEn: actualizadoEn(),
  },
  (t) => [index("cuenta_usuario_id_idx").on(t.usuarioId)],
);

// Códigos de verificación temporales (Better Auth), por ejemplo el del ingreso por correo.
export const verificacion = pgTable(
  "verificacion",
  {
    id: text("id").primaryKey(),
    identificador: text("identificador").notNull(),
    valor: text("valor").notNull(),
    expiraEn: timestamp("expira_en", { withTimezone: true }).notNull(),
    creadoEn: creadoEn(),
    actualizadoEn: actualizadoEn(),
  },
  (t) => [index("verificacion_identificador_idx").on(t.identificador)],
);

// Reclamos de los vecinos. La ubicación es un punto PostGIS en coordenadas GPS
// (SRID 4326): `x` es la longitud e `y` la latitud.
export const reclamo = pgTable(
  "reclamo",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    usuarioId: text("usuario_id")
      .notNull()
      .references(() => usuario.id),
    categoriaId: integer("categoria_id")
      .notNull()
      .references(() => categoria.id),
    descripcion: text("descripcion"),
    ubicacion: puntoGps("ubicacion").notNull(),
    direccion: text("direccion"),
    estado: text("estado", { enum: ESTADOS_RECLAMO })
      .notNull()
      .default("recibido"),
    creadoEn: creadoEn(),
    actualizadoEn: actualizadoEn(),
  },
  (t) => [
    check("reclamo_estado_valido", valorPermitido("estado", ESTADOS_RECLAMO)),
    index("reclamo_usuario_id_idx").on(t.usuarioId),
    index("reclamo_categoria_id_idx").on(t.categoriaId),
    // Índice espacial para la búsqueda de reclamos cercanos (M8).
    index("reclamo_ubicacion_idx").using("gist", t.ubicacion),
  ],
);

// Fotos de cada reclamo (de 1 a 3, lo controla `validarFotos`). Guarda solo el enlace. Un enlace
// está en un solo reclamo: `crearReclamo` lo controla antes, y la restricción `unique` frena a dos
// reclamos con la misma foto enviados a la vez (#149).
export const reclamoFoto = pgTable(
  "reclamo_foto",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    reclamoId: integer("reclamo_id")
      .notNull()
      .references(() => reclamo.id, { onDelete: "cascade" }),
    url: text("url").notNull().unique(),
    creadoEn: creadoEn(),
  },
  (t) => [index("reclamo_foto_reclamo_id_idx").on(t.reclamoId)],
);

// Fotos con URL de subida pedida (#140). Sirve para limitar cuántas pide cada vecino por día y para
// borrar del almacenamiento las que no quedaron en ningún reclamo (docs/arquitectura.md, "Fotos").
// Al crear el reclamo, sus fotos dejan de estar acá.
export const subidaFoto = pgTable(
  "subida_foto",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    // Si se borrara el usuario, la fila queda sin él: la foto se sigue pudiendo limpiar.
    usuarioId: text("usuario_id").references(() => usuario.id, { onDelete: "set null" }),
    ruta: text("ruta").notNull().unique(),
    creadoEn: creadoEn(),
  },
  (t) => [
    index("subida_foto_usuario_id_creado_en_idx").on(t.usuarioId, t.creadoEn),
    index("subida_foto_creado_en_idx").on(t.creadoEn),
  ],
);

// Adhesiones ("Yo también"). Un vecino adhiere una sola vez a cada reclamo.
export const adhesion = pgTable(
  "adhesion",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    reclamoId: integer("reclamo_id")
      .notNull()
      .references(() => reclamo.id, { onDelete: "cascade" }),
    usuarioId: text("usuario_id")
      .notNull()
      .references(() => usuario.id, { onDelete: "cascade" }),
    creadoEn: creadoEn(),
  },
  (t) => [unique("adhesion_reclamo_usuario_unico").on(t.reclamoId, t.usuarioId)],
);

// Cada cambio de estado de un reclamo. El primer registro, al crearlo, no tiene estado anterior.
export const historialEstado = pgTable(
  "historial_estado",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    reclamoId: integer("reclamo_id")
      .notNull()
      .references(() => reclamo.id, { onDelete: "cascade" }),
    usuarioId: text("usuario_id")
      .notNull()
      .references(() => usuario.id),
    estadoAnterior: text("estado_anterior", { enum: ESTADOS_RECLAMO }),
    estadoNuevo: text("estado_nuevo", { enum: ESTADOS_RECLAMO }).notNull(),
    observacion: text("observacion"),
    creadoEn: creadoEn(),
  },
  (t) => [
    check(
      "historial_estado_anterior_valido",
      valorPermitido("estado_anterior", ESTADOS_RECLAMO),
    ),
    check(
      "historial_estado_nuevo_valido",
      valorPermitido("estado_nuevo", ESTADOS_RECLAMO),
    ),
    index("historial_estado_reclamo_id_idx").on(t.reclamoId),
  ],
);

// Relaciones para las consultas con `db.query` (por ejemplo, un reclamo con sus fotos).
export const areaRelaciones = relations(area, ({ many }) => ({
  categorias: many(categoria),
  operadores: many(usuario),
}));

export const categoriaRelaciones = relations(categoria, ({ one, many }) => ({
  area: one(area, { fields: [categoria.areaId], references: [area.id] }),
  reclamos: many(reclamo),
}));

export const usuarioRelaciones = relations(usuario, ({ one, many }) => ({
  area: one(area, { fields: [usuario.areaId], references: [area.id] }),
  sesiones: many(sesion),
  cuentas: many(cuenta),
  reclamos: many(reclamo),
  adhesiones: many(adhesion),
  cambiosDeEstado: many(historialEstado),
}));

export const sesionRelaciones = relations(sesion, ({ one }) => ({
  usuario: one(usuario, { fields: [sesion.usuarioId], references: [usuario.id] }),
}));

export const cuentaRelaciones = relations(cuenta, ({ one }) => ({
  usuario: one(usuario, { fields: [cuenta.usuarioId], references: [usuario.id] }),
}));

export const reclamoRelaciones = relations(reclamo, ({ one, many }) => ({
  usuario: one(usuario, { fields: [reclamo.usuarioId], references: [usuario.id] }),
  categoria: one(categoria, {
    fields: [reclamo.categoriaId],
    references: [categoria.id],
  }),
  fotos: many(reclamoFoto),
  adhesiones: many(adhesion),
  historial: many(historialEstado),
}));

export const reclamoFotoRelaciones = relations(reclamoFoto, ({ one }) => ({
  reclamo: one(reclamo, { fields: [reclamoFoto.reclamoId], references: [reclamo.id] }),
}));

export const adhesionRelaciones = relations(adhesion, ({ one }) => ({
  reclamo: one(reclamo, { fields: [adhesion.reclamoId], references: [reclamo.id] }),
  usuario: one(usuario, { fields: [adhesion.usuarioId], references: [usuario.id] }),
}));

export const historialEstadoRelaciones = relations(historialEstado, ({ one }) => ({
  reclamo: one(reclamo, {
    fields: [historialEstado.reclamoId],
    references: [reclamo.id],
  }),
  usuario: one(usuario, {
    fields: [historialEstado.usuarioId],
    references: [usuario.id],
  }),
}));
