CREATE TABLE "comptes" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"prenom" text NOT NULL,
	"role" text NOT NULL,
	"langue" text NOT NULL,
	"mot_de_passe_hache" text,
	"cree_le" timestamp with time zone NOT NULL,
	"suppression_prevue_le" timestamp with time zone,
	CONSTRAINT "comptes_email_unique" UNIQUE("email"),
	CONSTRAINT "comptes_role_valide" CHECK ("comptes"."role" in ('artiste', 'auditeur')),
	CONSTRAINT "comptes_langue_valide" CHECK ("comptes"."langue" in ('fr', 'en', 'es')),
	CONSTRAINT "comptes_mot_de_passe_selon_role" CHECK (("comptes"."role" = 'artiste') = ("comptes"."mot_de_passe_hache" is not null))
);
--> statement-breakpoint
CREATE TABLE "invites" (
	"id" text PRIMARY KEY NOT NULL,
	"empreinte_jeton" text NOT NULL,
	"partage_id" text NOT NULL,
	"prenom" text,
	"anonyme" boolean,
	"compte_id" text,
	"cree_le" timestamp with time zone NOT NULL,
	CONSTRAINT "invites_empreinte_jeton_unique" UNIQUE("empreinte_jeton")
);
--> statement-breakpoint
CREATE TABLE "liens_connexion" (
	"empreinte_jeton" text PRIMARY KEY NOT NULL,
	"compte_id" text NOT NULL,
	"cree_le" timestamp with time zone NOT NULL,
	"expire_le" timestamp with time zone NOT NULL,
	"utilise_le" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "partages" (
	"id" text PRIMARY KEY NOT NULL,
	"artiste_id" text NOT NULL,
	"empreinte_jeton" text NOT NULL,
	"expire_le" timestamp with time zone,
	"revoque_le" timestamp with time zone,
	"ecoutes_max" integer,
	"ecoutes_utilisees" integer DEFAULT 0 NOT NULL,
	"anonymat_autorise" boolean DEFAULT false NOT NULL,
	"cree_le" timestamp with time zone NOT NULL,
	CONSTRAINT "partages_empreinte_jeton_unique" UNIQUE("empreinte_jeton"),
	CONSTRAINT "partages_ecoutes_bornees" CHECK ("partages"."ecoutes_max" is null or "partages"."ecoutes_utilisees" <= "partages"."ecoutes_max")
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"compte_id" text NOT NULL,
	"empreinte_jeton" text NOT NULL,
	"cree_le" timestamp with time zone NOT NULL,
	"expire_le" timestamp with time zone NOT NULL,
	CONSTRAINT "sessions_empreinte_jeton_unique" UNIQUE("empreinte_jeton")
);
--> statement-breakpoint
ALTER TABLE "invites" ADD CONSTRAINT "invites_partage_id_partages_id_fk" FOREIGN KEY ("partage_id") REFERENCES "public"."partages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invites" ADD CONSTRAINT "invites_compte_id_comptes_id_fk" FOREIGN KEY ("compte_id") REFERENCES "public"."comptes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "liens_connexion" ADD CONSTRAINT "liens_connexion_compte_id_comptes_id_fk" FOREIGN KEY ("compte_id") REFERENCES "public"."comptes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partages" ADD CONSTRAINT "partages_artiste_id_comptes_id_fk" FOREIGN KEY ("artiste_id") REFERENCES "public"."comptes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_compte_id_comptes_id_fk" FOREIGN KEY ("compte_id") REFERENCES "public"."comptes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "invites_compte_id_index" ON "invites" USING btree ("compte_id");--> statement-breakpoint
CREATE INDEX "liens_connexion_compte_id_index" ON "liens_connexion" USING btree ("compte_id");--> statement-breakpoint
CREATE INDEX "partages_artiste_id_index" ON "partages" USING btree ("artiste_id");--> statement-breakpoint
CREATE INDEX "sessions_compte_id_index" ON "sessions" USING btree ("compte_id");