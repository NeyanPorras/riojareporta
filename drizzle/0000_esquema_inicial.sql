-- PostGIS: la imagen de Docker ya la trae activa, pero otras bases (tests, producción) no.
CREATE EXTENSION IF NOT EXISTS postgis;
--> statement-breakpoint
CREATE TABLE "adhesion" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "adhesion_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"reclamo_id" integer NOT NULL,
	"usuario_id" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "adhesion_reclamo_usuario_unico" UNIQUE("reclamo_id","usuario_id")
);
--> statement-breakpoint
CREATE TABLE "area" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "area_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nombre" text NOT NULL,
	"activa" boolean DEFAULT true NOT NULL,
	CONSTRAINT "area_nombre_unique" UNIQUE("nombre")
);
--> statement-breakpoint
CREATE TABLE "categoria" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "categoria_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"nombre" text NOT NULL,
	"area_id" integer NOT NULL,
	"activa" boolean DEFAULT true NOT NULL,
	CONSTRAINT "categoria_nombre_unique" UNIQUE("nombre")
);
--> statement-breakpoint
CREATE TABLE "cuenta" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" text NOT NULL,
	"proveedor" text NOT NULL,
	"id_en_proveedor" text NOT NULL,
	"token_acceso" text,
	"token_refresco" text,
	"token_id" text,
	"token_acceso_expira_en" timestamp with time zone,
	"token_refresco_expira_en" timestamp with time zone,
	"alcance" text,
	"contrasena" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "historial_estado" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "historial_estado_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"reclamo_id" integer NOT NULL,
	"usuario_id" text NOT NULL,
	"estado_anterior" text,
	"estado_nuevo" text NOT NULL,
	"observacion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "historial_estado_anterior_valido" CHECK (estado_anterior in ('recibido', 'en_proceso', 'resuelto', 'rechazado', 'anulado')),
	CONSTRAINT "historial_estado_nuevo_valido" CHECK (estado_nuevo in ('recibido', 'en_proceso', 'resuelto', 'rechazado', 'anulado'))
);
--> statement-breakpoint
CREATE TABLE "reclamo" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "reclamo_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"usuario_id" text NOT NULL,
	"categoria_id" integer NOT NULL,
	"descripcion" text,
	"ubicacion" geometry(point, 4326) NOT NULL,
	"direccion" text,
	"estado" text DEFAULT 'recibido' NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reclamo_estado_valido" CHECK (estado in ('recibido', 'en_proceso', 'resuelto', 'rechazado', 'anulado'))
);
--> statement-breakpoint
CREATE TABLE "reclamo_foto" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "reclamo_foto_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"reclamo_id" integer NOT NULL,
	"url" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sesion" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" text NOT NULL,
	"token" text NOT NULL,
	"expira_en" timestamp with time zone NOT NULL,
	"direccion_ip" text,
	"agente_usuario" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sesion_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "usuario" (
	"id" text PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"email" text NOT NULL,
	"email_verificado" boolean DEFAULT false NOT NULL,
	"imagen" text,
	"rol" text DEFAULT 'vecino' NOT NULL,
	"area_id" integer,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuario_email_unique" UNIQUE("email"),
	CONSTRAINT "usuario_rol_valido" CHECK (rol in ('vecino', 'operador', 'administrador')),
	CONSTRAINT "usuario_area_solo_operador" CHECK ((rol = 'operador') = (area_id is not null))
);
--> statement-breakpoint
CREATE TABLE "verificacion" (
	"id" text PRIMARY KEY NOT NULL,
	"identificador" text NOT NULL,
	"valor" text NOT NULL,
	"expira_en" timestamp with time zone NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "adhesion" ADD CONSTRAINT "adhesion_reclamo_id_reclamo_id_fk" FOREIGN KEY ("reclamo_id") REFERENCES "public"."reclamo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adhesion" ADD CONSTRAINT "adhesion_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categoria" ADD CONSTRAINT "categoria_area_id_area_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."area"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuenta" ADD CONSTRAINT "cuenta_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "historial_estado" ADD CONSTRAINT "historial_estado_reclamo_id_reclamo_id_fk" FOREIGN KEY ("reclamo_id") REFERENCES "public"."reclamo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "historial_estado" ADD CONSTRAINT "historial_estado_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reclamo" ADD CONSTRAINT "reclamo_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reclamo" ADD CONSTRAINT "reclamo_categoria_id_categoria_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categoria"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reclamo_foto" ADD CONSTRAINT "reclamo_foto_reclamo_id_reclamo_id_fk" FOREIGN KEY ("reclamo_id") REFERENCES "public"."reclamo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sesion" ADD CONSTRAINT "sesion_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_area_id_area_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."area"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cuenta_usuario_id_idx" ON "cuenta" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "historial_estado_reclamo_id_idx" ON "historial_estado" USING btree ("reclamo_id");--> statement-breakpoint
CREATE INDEX "reclamo_usuario_id_idx" ON "reclamo" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "reclamo_categoria_id_idx" ON "reclamo" USING btree ("categoria_id");--> statement-breakpoint
CREATE INDEX "reclamo_ubicacion_idx" ON "reclamo" USING gist ("ubicacion");--> statement-breakpoint
CREATE INDEX "reclamo_foto_reclamo_id_idx" ON "reclamo_foto" USING btree ("reclamo_id");--> statement-breakpoint
CREATE INDEX "sesion_usuario_id_idx" ON "sesion" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "verificacion_identificador_idx" ON "verificacion" USING btree ("identificador");