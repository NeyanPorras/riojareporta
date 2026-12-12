CREATE TABLE "subida_foto" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "subida_foto_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"usuario_id" text,
	"ruta" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subida_foto_ruta_unique" UNIQUE("ruta")
);
--> statement-breakpoint
ALTER TABLE "subida_foto" ADD CONSTRAINT "subida_foto_usuario_id_usuario_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuario"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "subida_foto_usuario_id_creado_en_idx" ON "subida_foto" USING btree ("usuario_id","creado_en");--> statement-breakpoint
CREATE INDEX "subida_foto_creado_en_idx" ON "subida_foto" USING btree ("creado_en");