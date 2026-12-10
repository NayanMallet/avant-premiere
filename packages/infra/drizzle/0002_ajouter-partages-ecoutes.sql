-- Aucun partage ne pouvait être créé avant le jalon M3 : la table est vide, les colonnes
-- NOT NULL s'ajoutent donc sans valeur par défaut.
CREATE TABLE "demandes_lien" (
	"id" text PRIMARY KEY NOT NULL,
	"partage_id" text NOT NULL,
	"prenom" text NOT NULL,
	"email" text NOT NULL,
	"demandee_le" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ecoutes" (
	"id" text PRIMARY KEY NOT NULL,
	"son_id" text NOT NULL,
	"version_id" text NOT NULL,
	"partage_id" text NOT NULL,
	"compte_id" text,
	"invite_id" text,
	"position_ms" integer DEFAULT 0 NOT NULL,
	"segment_suivant" integer DEFAULT 1 NOT NULL,
	"ouverte_le" timestamp with time zone NOT NULL,
	CONSTRAINT "ecoutes_une_identite" CHECK (num_nonnulls("ecoutes"."compte_id", "ecoutes"."invite_id") = 1),
	CONSTRAINT "ecoutes_position_positive" CHECK ("ecoutes"."position_ms" >= 0)
);
--> statement-breakpoint
CREATE TABLE "segments_ecoute" (
	"ecoute_id" text NOT NULL,
	"numero" integer NOT NULL,
	"version_id" text NOT NULL,
	"passages" jsonb NOT NULL,
	"position_ms" integer NOT NULL,
	"recu_le" timestamp with time zone NOT NULL,
	CONSTRAINT "segments_ecoute_ecoute_id_numero_pk" PRIMARY KEY("ecoute_id","numero"),
	CONSTRAINT "segments_ecoute_numero_positif" CHECK ("segments_ecoute"."numero" >= 1)
);
--> statement-breakpoint
DROP INDEX "partages_artiste_id_index";--> statement-breakpoint
ALTER TABLE "partages" ADD COLUMN "jeton_chiffre" text NOT NULL;--> statement-breakpoint
ALTER TABLE "partages" ADD COLUMN "cible_type" text NOT NULL;--> statement-breakpoint
ALTER TABLE "partages" ADD COLUMN "son_id" text;--> statement-breakpoint
ALTER TABLE "partages" ADD COLUMN "sondage_id" text;--> statement-breakpoint
ALTER TABLE "partages" ADD COLUMN "motif_revocation" text;--> statement-breakpoint
ALTER TABLE "partages" ADD COLUMN "commentaires_autorises" boolean NOT NULL;--> statement-breakpoint
ALTER TABLE "partages" ADD COLUMN "aveugle" boolean NOT NULL;--> statement-breakpoint
ALTER TABLE "demandes_lien" ADD CONSTRAINT "demandes_lien_partage_id_partages_id_fk" FOREIGN KEY ("partage_id") REFERENCES "public"."partages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ecoutes" ADD CONSTRAINT "ecoutes_son_id_sons_id_fk" FOREIGN KEY ("son_id") REFERENCES "public"."sons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ecoutes" ADD CONSTRAINT "ecoutes_partage_id_partages_id_fk" FOREIGN KEY ("partage_id") REFERENCES "public"."partages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ecoutes" ADD CONSTRAINT "ecoutes_compte_id_comptes_id_fk" FOREIGN KEY ("compte_id") REFERENCES "public"."comptes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ecoutes" ADD CONSTRAINT "ecoutes_invite_id_invites_id_fk" FOREIGN KEY ("invite_id") REFERENCES "public"."invites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "segments_ecoute" ADD CONSTRAINT "segments_ecoute_ecoute_id_ecoutes_id_fk" FOREIGN KEY ("ecoute_id") REFERENCES "public"."ecoutes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "demandes_lien_partage_id_index" ON "demandes_lien" USING btree ("partage_id","demandee_le");--> statement-breakpoint
CREATE INDEX "ecoutes_son_id_index" ON "ecoutes" USING btree ("son_id");--> statement-breakpoint
CREATE INDEX "ecoutes_partage_id_index" ON "ecoutes" USING btree ("partage_id");--> statement-breakpoint
ALTER TABLE "partages" ADD CONSTRAINT "partages_son_id_sons_id_fk" FOREIGN KEY ("son_id") REFERENCES "public"."sons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "partages_artiste_id_cree_le_index" ON "partages" USING btree ("artiste_id","cree_le");--> statement-breakpoint
CREATE INDEX "partages_son_id_index" ON "partages" USING btree ("son_id");--> statement-breakpoint
ALTER TABLE "partages" ADD CONSTRAINT "partages_cible_type_valide" CHECK ("partages"."cible_type" in ('son', 'projet', 'sondage'));--> statement-breakpoint
ALTER TABLE "partages" ADD CONSTRAINT "partages_son_si_cible_son" CHECK ("partages"."cible_type" <> 'son' or "partages"."son_id" is not null);