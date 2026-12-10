ALTER TABLE "partages" ADD COLUMN "projet_id" text;--> statement-breakpoint
ALTER TABLE "partages" ADD CONSTRAINT "partages_projet_id_projets_id_fk" FOREIGN KEY ("projet_id") REFERENCES "public"."projets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "partages_projet_id_index" ON "partages" USING btree ("projet_id");--> statement-breakpoint
ALTER TABLE "partages" ADD CONSTRAINT "partages_projet_si_cible_projet" CHECK ("partages"."cible_type" <> 'projet' or "partages"."projet_id" is not null);