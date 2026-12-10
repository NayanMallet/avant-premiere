CREATE TABLE "artistes" (
	"compte_id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"nom_scene" text NOT NULL,
	"cree_le" timestamp with time zone NOT NULL,
	CONSTRAINT "artistes_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "sons" (
	"id" text PRIMARY KEY NOT NULL,
	"artiste_id" text NOT NULL,
	"titre" text NOT NULL,
	"visibilite" text NOT NULL,
	"publie_le" timestamp with time zone,
	"slug" text,
	"genre" text,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"description" text,
	"artistes" text[] DEFAULT '{}'::text[] NOT NULL,
	"sections" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"commentaires_autorises" boolean NOT NULL,
	"votes_autorises" boolean NOT NULL,
	"telechargement_autorise" boolean NOT NULL,
	"tempo" integer,
	"tonalite" text,
	"enregistre_le" date,
	"credits" text,
	"paroles" text,
	"pochette_cle" text,
	"version_principale_id" text NOT NULL,
	"cree_le" timestamp with time zone NOT NULL,
	CONSTRAINT "sons_artiste_slug_unique" UNIQUE("artiste_id","slug"),
	CONSTRAINT "sons_visibilite_valide" CHECK ("sons"."visibilite" in ('privee', 'publique', 'programmee')),
	CONSTRAINT "sons_slug_si_public" CHECK ("sons"."slug" is null or "sons"."visibilite" <> 'privee'),
	CONSTRAINT "sons_date_si_programme" CHECK ("sons"."visibilite" <> 'programmee' or "sons"."publie_le" is not null)
);
--> statement-breakpoint
CREATE TABLE "versions" (
	"id" text PRIMARY KEY NOT NULL,
	"son_id" text NOT NULL,
	"libelle" text NOT NULL,
	"position" integer NOT NULL,
	"statut" text NOT NULL,
	"duree_ms" integer,
	"cle_original" text,
	"cle_ecoute" text,
	"cle_forme_onde" text,
	"message_echec" text,
	"ecoutee_le" timestamp with time zone,
	"ajoutee_le" timestamp with time zone NOT NULL,
	CONSTRAINT "versions_statut_valide" CHECK ("versions"."statut" in ('attente_audio', 'en_traitement', 'pret', 'echec')),
	CONSTRAINT "versions_duree_positive" CHECK ("versions"."duree_ms" is null or "versions"."duree_ms" >= 0)
);
--> statement-breakpoint
ALTER TABLE "artistes" ADD CONSTRAINT "artistes_compte_id_comptes_id_fk" FOREIGN KEY ("compte_id") REFERENCES "public"."comptes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sons" ADD CONSTRAINT "sons_artiste_id_comptes_id_fk" FOREIGN KEY ("artiste_id") REFERENCES "public"."comptes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "versions" ADD CONSTRAINT "versions_son_id_sons_id_fk" FOREIGN KEY ("son_id") REFERENCES "public"."sons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sons_artiste_id_cree_le_index" ON "sons" USING btree ("artiste_id","cree_le");--> statement-breakpoint
CREATE INDEX "versions_son_id_index" ON "versions" USING btree ("son_id");--> statement-breakpoint
-- Profils des artistes inscrits avant ce jalon : une adresse tirée de leur identifiant (unique).
INSERT INTO "artistes" ("compte_id", "slug", "nom_scene", "cree_le")
SELECT "id", 'artiste-' || right("id", 10), "prenom", "cree_le" FROM "comptes" WHERE "role" = 'artiste';
