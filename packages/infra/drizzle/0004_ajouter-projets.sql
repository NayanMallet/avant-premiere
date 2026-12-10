CREATE TABLE "projets" (
	"id" text PRIMARY KEY NOT NULL,
	"artiste_id" text NOT NULL,
	"titre" text NOT NULL,
	"type" text NOT NULL,
	"sortie_prevue_le" date,
	"genre" text,
	"description" text,
	"visibilite" text NOT NULL,
	"places_visees" integer,
	"pochette_cle" text,
	"valide_le" timestamp with time zone,
	"cree_le" timestamp with time zone NOT NULL,
	CONSTRAINT "projets_type_valide" CHECK ("projets"."type" in ('ep', 'album')),
	CONSTRAINT "projets_visibilite_valide" CHECK ("projets"."visibilite" in ('privee', 'publique', 'programmee')),
	CONSTRAINT "projets_date_si_programme" CHECK ("projets"."visibilite" <> 'programmee' or "projets"."sortie_prevue_le" is not null),
	CONSTRAINT "projets_places_visees" CHECK ("projets"."places_visees" is null or "projets"."places_visees" between 1 and 40)
);
--> statement-breakpoint
CREATE TABLE "sons_du_projet" (
	"projet_id" text NOT NULL,
	"son_id" text NOT NULL,
	"decision" text NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "sons_du_projet_projet_id_son_id_pk" PRIMARY KEY("projet_id","son_id"),
	CONSTRAINT "sons_du_projet_position_unique" UNIQUE("projet_id","position"),
	CONSTRAINT "sons_du_projet_decision_valide" CHECK ("sons_du_projet"."decision" in ('candidat', 'retenu', 'ecarte')),
	CONSTRAINT "sons_du_projet_position_positive" CHECK ("sons_du_projet"."position" >= 1)
);
--> statement-breakpoint
ALTER TABLE "projets" ADD CONSTRAINT "projets_artiste_id_comptes_id_fk" FOREIGN KEY ("artiste_id") REFERENCES "public"."comptes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sons_du_projet" ADD CONSTRAINT "sons_du_projet_projet_id_projets_id_fk" FOREIGN KEY ("projet_id") REFERENCES "public"."projets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sons_du_projet" ADD CONSTRAINT "sons_du_projet_son_id_sons_id_fk" FOREIGN KEY ("son_id") REFERENCES "public"."sons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "projets_artiste_id_cree_le_index" ON "projets" USING btree ("artiste_id","cree_le");--> statement-breakpoint
CREATE INDEX "sons_du_projet_son_id_index" ON "sons_du_projet" USING btree ("son_id");