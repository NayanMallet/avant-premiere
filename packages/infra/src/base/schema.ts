import { sql } from "drizzle-orm";
import { boolean, check, index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/** Toutes les dates sont stockées avec fuseau (timestamptz). */
const date = () => timestamp({ withTimezone: true, mode: "date" });

export const comptes = pgTable(
  "comptes",
  {
    id: text().primaryKey(),
    /** Normalisée en minuscules par l'objet valeur Email : l'unicité suffit. */
    email: text().notNull().unique("comptes_email_unique"),
    prenom: text().notNull(),
    role: text({ enum: ["artiste", "auditeur"] }).notNull(),
    langue: text({ enum: ["fr", "en", "es"] }).notNull(),
    motDePasseHache: text(),
    creeLe: date().notNull(),
    suppressionPrevueLe: date(),
  },
  (table) => [
    check("comptes_role_valide", sql`${table.role} in ('artiste', 'auditeur')`),
    check("comptes_langue_valide", sql`${table.langue} in ('fr', 'en', 'es')`),
    check(
      "comptes_mot_de_passe_selon_role",
      sql`(${table.role} = 'artiste') = (${table.motDePasseHache} is not null)`,
    ),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text().primaryKey(),
    compteId: text()
      .notNull()
      .references(() => comptes.id, { onDelete: "cascade" }),
    /** SHA-256 du jeton : le jeton lui-même ne vit que dans le cookie. */
    empreinteJeton: text().notNull().unique("sessions_empreinte_jeton_unique"),
    creeLe: date().notNull(),
    expireLe: date().notNull(),
  },
  (table) => [index("sessions_compte_id_index").on(table.compteId)],
);

export const liensConnexion = pgTable(
  "liens_connexion",
  {
    empreinteJeton: text().primaryKey(),
    compteId: text()
      .notNull()
      .references(() => comptes.id, { onDelete: "cascade" }),
    creeLe: date().notNull(),
    expireLe: date().notNull(),
    utiliseLe: date(),
  },
  (table) => [index("liens_connexion_compte_id_index").on(table.compteId)],
);

/**
 * Partages, réduits en M1 à ce qui décide de l'accès (R10, R15). Le jalon M3
 * y ajoute le son ou le projet visé, les réglages et la copie chiffrée du jeton.
 */
export const partages = pgTable(
  "partages",
  {
    id: text().primaryKey(),
    artisteId: text()
      .notNull()
      .references(() => comptes.id, { onDelete: "cascade" }),
    empreinteJeton: text().notNull().unique("partages_empreinte_jeton_unique"),
    expireLe: date(),
    revoqueLe: date(),
    ecoutesMax: integer(),
    ecoutesUtilisees: integer().notNull().default(0),
    anonymatAutorise: boolean().notNull().default(false),
    creeLe: date().notNull(),
  },
  (table) => [
    index("partages_artiste_id_index").on(table.artisteId),
    check(
      "partages_ecoutes_bornees",
      sql`${table.ecoutesMax} is null or ${table.ecoutesUtilisees} <= ${table.ecoutesMax}`,
    ),
  ],
);

export const invites = pgTable(
  "invites",
  {
    id: text().primaryKey(),
    empreinteJeton: text().notNull().unique("invites_empreinte_jeton_unique"),
    partageId: text()
      .notNull()
      .references(() => partages.id, { onDelete: "cascade" }),
    prenom: text(),
    anonyme: boolean(),
    compteId: text().references(() => comptes.id, { onDelete: "set null" }),
    creeLe: date().notNull(),
  },
  (table) => [index("invites_compte_id_index").on(table.compteId)],
);

export const schema = { comptes, sessions, liensConnexion, partages, invites };
