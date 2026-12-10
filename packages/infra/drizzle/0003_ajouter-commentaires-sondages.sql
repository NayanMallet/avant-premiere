-- Jalon M4 : commentaires horodatés, sondages, options et votes. La clé étrangère
-- partages.sondage_id est sûre : jusqu'ici, aucun partage ne portait de sondage.
CREATE TABLE "commentaires" (
	"id" text PRIMARY KEY NOT NULL,
	"son_id" text NOT NULL,
	"version_id" text NOT NULL,
	"partage_id" text,
	"compte_id" text,
	"invite_id" text,
	"auteur_prenom" text,
	"auteur_anonyme" boolean NOT NULL,
	"position_ms" integer NOT NULL,
	"texte" text NOT NULL,
	"cree_le" timestamp with time zone NOT NULL,
	CONSTRAINT "commentaires_une_identite" CHECK (num_nonnulls("commentaires"."compte_id", "commentaires"."invite_id") = 1),
	CONSTRAINT "commentaires_position_positive" CHECK ("commentaires"."position_ms" >= 0),
	CONSTRAINT "commentaires_anonyme_sans_prenom" CHECK (not "commentaires"."auteur_anonyme" or "commentaires"."auteur_prenom" is null)
);
--> statement-breakpoint
CREATE TABLE "options_sondage" (
	"id" text PRIMARY KEY NOT NULL,
	"sondage_id" text NOT NULL,
	"position" integer NOT NULL,
	"libelle" text NOT NULL,
	"version_id" text,
	"son_id" text,
	"debut_ms" integer,
	"fin_ms" integer,
	CONSTRAINT "options_sondage_position_unique" UNIQUE("sondage_id","position"),
	CONSTRAINT "options_sondage_cible_valide" CHECK (("options_sondage"."version_id" is not null and "options_sondage"."son_id" is null)
        or ("options_sondage"."version_id" is null and "options_sondage"."son_id" is not null
          and "options_sondage"."debut_ms" >= 0 and "options_sondage"."fin_ms" > "options_sondage"."debut_ms"))
);
--> statement-breakpoint
CREATE TABLE "sondages" (
	"id" text PRIMARY KEY NOT NULL,
	"artiste_id" text NOT NULL,
	"question" text NOT NULL,
	"aveugle" boolean NOT NULL,
	"cloture_le" timestamp with time zone,
	"clos_le" timestamp with time zone,
	"resultats_visibles" text NOT NULL,
	"cree_le" timestamp with time zone NOT NULL,
	CONSTRAINT "sondages_resultats_visibles_valide" CHECK ("sondages"."resultats_visibles" in ('artiste', 'apres_vote'))
);
--> statement-breakpoint
CREATE TABLE "votes" (
	"sondage_id" text NOT NULL,
	"option_id" text NOT NULL,
	"compte_id" text,
	"invite_id" text,
	"vote_le" timestamp with time zone NOT NULL,
	CONSTRAINT "votes_une_identite" CHECK (num_nonnulls("votes"."compte_id", "votes"."invite_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "commentaires" ADD CONSTRAINT "commentaires_son_id_sons_id_fk" FOREIGN KEY ("son_id") REFERENCES "public"."sons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commentaires" ADD CONSTRAINT "commentaires_partage_id_partages_id_fk" FOREIGN KEY ("partage_id") REFERENCES "public"."partages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commentaires" ADD CONSTRAINT "commentaires_compte_id_comptes_id_fk" FOREIGN KEY ("compte_id") REFERENCES "public"."comptes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commentaires" ADD CONSTRAINT "commentaires_invite_id_invites_id_fk" FOREIGN KEY ("invite_id") REFERENCES "public"."invites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "options_sondage" ADD CONSTRAINT "options_sondage_sondage_id_sondages_id_fk" FOREIGN KEY ("sondage_id") REFERENCES "public"."sondages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sondages" ADD CONSTRAINT "sondages_artiste_id_comptes_id_fk" FOREIGN KEY ("artiste_id") REFERENCES "public"."comptes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_sondage_id_sondages_id_fk" FOREIGN KEY ("sondage_id") REFERENCES "public"."sondages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_option_id_options_sondage_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."options_sondage"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_compte_id_comptes_id_fk" FOREIGN KEY ("compte_id") REFERENCES "public"."comptes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_invite_id_invites_id_fk" FOREIGN KEY ("invite_id") REFERENCES "public"."invites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "commentaires_son_id_position_index" ON "commentaires" USING btree ("son_id","position_ms","id");--> statement-breakpoint
CREATE INDEX "sondages_artiste_id_cree_le_index" ON "sondages" USING btree ("artiste_id","cree_le");--> statement-breakpoint
CREATE UNIQUE INDEX "votes_un_par_compte" ON "votes" USING btree ("sondage_id","compte_id") WHERE "votes"."compte_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "votes_un_par_invite" ON "votes" USING btree ("sondage_id","invite_id") WHERE "votes"."invite_id" is not null;--> statement-breakpoint
ALTER TABLE "partages" ADD CONSTRAINT "partages_sondage_id_sondages_id_fk" FOREIGN KEY ("sondage_id") REFERENCES "public"."sondages"("id") ON DELETE set null ON UPDATE no action;