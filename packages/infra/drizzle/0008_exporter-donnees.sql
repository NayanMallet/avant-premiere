CREATE TABLE "exports" (
	"id" text PRIMARY KEY NOT NULL,
	"compte_id" text NOT NULL,
	"demande_le" timestamp with time zone NOT NULL,
	"prete_le" timestamp with time zone,
	"expire_le" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "exports" ADD CONSTRAINT "exports_compte_id_comptes_id_fk" FOREIGN KEY ("compte_id") REFERENCES "public"."comptes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "exports_compte_id_index" ON "exports" USING btree ("compte_id");--> statement-breakpoint
CREATE UNIQUE INDEX "exports_un_en_preparation" ON "exports" USING btree ("compte_id") WHERE "exports"."prete_le" is null;