CREATE TABLE "confirmations_email" (
	"empreinte_jeton" text PRIMARY KEY NOT NULL,
	"compte_id" text NOT NULL,
	"nouvel_email" text NOT NULL,
	"cree_le" timestamp with time zone NOT NULL,
	"expire_le" timestamp with time zone NOT NULL,
	"utilise_le" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "confirmations_email" ADD CONSTRAINT "confirmations_email_compte_id_comptes_id_fk" FOREIGN KEY ("compte_id") REFERENCES "public"."comptes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "confirmations_email_compte_id_index" ON "confirmations_email" USING btree ("compte_id");