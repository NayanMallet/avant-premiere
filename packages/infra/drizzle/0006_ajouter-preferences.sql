CREATE TABLE "preferences" (
	"compte_id" text PRIMARY KEY NOT NULL,
	"preferences" jsonb,
	"notifications" jsonb
);
--> statement-breakpoint
ALTER TABLE "preferences" ADD CONSTRAINT "preferences_compte_id_comptes_id_fk" FOREIGN KEY ("compte_id") REFERENCES "public"."comptes"("id") ON DELETE cascade ON UPDATE no action;