import { z } from "zod";

import { TITRE_MAX } from "./format";

import type { ModificationSon, Son } from "./types";

/**
 * Règles de saisie des écrans 8 et 9 (infos d'un son). Elles reprennent les
 * bornes de ModificationSon pour prévenir avant l'envoi ; l'API reste juge et
 * ses erreurs s'affichent sur les mêmes champs.
 */
const SANS_CONTROLE = /^[^\p{Cc}]*$/u;
/** Texte sur plusieurs lignes : tabulations et retours permis, autres caractères de contrôle non. */
const TEXTE_LIBRE = /^(?:[^\p{Cc}]|[\t\n\r])*$/u;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

/** « #nuit, lofi  chill » → ["nuit", "lofi", "chill"] (sans doublon). */
function decouperTags(texte: string): string[] {
  const tags = texte
    .split(/[\s,]+/u)
    .map((tag) => tag.replace(/^#+/u, "").toLowerCase())
    .filter((tag) => tag !== "");
  return [...new Set(tags)];
}

/** « Nayan, Léa Nova » → ["Nayan", "Léa Nova"]. */
function decouperNoms(texte: string): string[] {
  return texte
    .split(",")
    .map((nom) => nom.trim())
    .filter((nom) => nom !== "");
}

const texteLibre = (max: number) =>
  z
    .string()
    .max(max, `${String(max)} caractères au plus.`)
    .regex(TEXTE_LIBRE, "Caractères de contrôle interdits.");

export const schemaInfosSon = z
  .object({
    titre: z
      .string()
      .trim()
      .min(1, "Donne un titre à ton son.")
      .max(TITRE_MAX, `${String(TITRE_MAX)} caractères au plus.`)
      .regex(SANS_CONTROLE, "Caractères de contrôle interdits."),
    visibilite: z.enum(["privee", "publique", "programmee"]),
    publieLe: z.string(),
    slug: z.string().trim(),
    genre: z.enum([
      "",
      "rap",
      "rnb",
      "pop_urbaine",
      "electro",
      "lofi",
      "afro",
      "chanson",
      "rock",
      "autre",
    ]),
    tags: z
      .string()
      .refine((texte) => decouperTags(texte).length <= 10, "10 tags au plus.")
      .refine(
        (texte) => decouperTags(texte).every((tag) => tag.length <= 30),
        "30 caractères au plus par tag.",
      ),
    description: texteLibre(500),
    artistes: z
      .string()
      .refine((texte) => decouperNoms(texte).length <= 10, "10 artistes au plus.")
      .refine(
        (texte) => decouperNoms(texte).every((nom) => nom.length <= 60),
        "60 caractères au plus par nom.",
      ),
    commentairesAutorises: z.boolean(),
    votesAutorises: z.boolean(),
    telechargementAutorise: z.boolean(),
    tempo: z
      .string()
      .trim()
      .refine(
        (texte) =>
          texte === "" || (/^\d+$/u.test(texte) && Number(texte) >= 20 && Number(texte) <= 300),
        "Un tempo entre 20 et 300 BPM.",
      ),
    tonalite: z.string().trim().max(20, "20 caractères au plus."),
    credits: texteLibre(1000),
    paroles: texteLibre(10_000),
  })
  .superRefine((valeurs, contexte) => {
    if (valeurs.visibilite === "programmee" && Number.isNaN(Date.parse(valeurs.publieLe))) {
      contexte.addIssue({
        code: "custom",
        path: ["publieLe"],
        message: "Choisis la date et l'heure de sortie.",
      });
    }
    if (valeurs.visibilite !== "privee" && valeurs.slug !== "" && !SLUG.test(valeurs.slug)) {
      contexte.addIssue({
        code: "custom",
        path: ["slug"],
        message: "Minuscules, chiffres et tirets seulement, par exemple nuit-blanche.",
      });
    }
  });

export type ValeursInfosSon = z.input<typeof schemaInfosSon>;
export type InfosSon = z.output<typeof schemaInfosSon>;

/** Valeur d'un champ datetime-local (heure locale) pour une date ISO. */
function versDateLocale(iso: string | null | undefined): string {
  if (iso === null || iso === undefined) return "";
  const date = new Date(iso);
  const decalage = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - decalage).toISOString().slice(0, 16);
}

function ou<T>(valeur: T | null | undefined, defaut: T): T {
  return valeur ?? defaut;
}

/** Valeurs initiales du formulaire d'après un son de l'API. */
export function valeursDepuisSon(son: Son): ValeursInfosSon {
  return {
    titre: son.titre,
    visibilite: son.visibilite,
    publieLe: versDateLocale(son.publieLe),
    slug: typeof son.slug === "string" ? son.slug : "",
    genre: ou<ValeursInfosSon["genre"]>(son.genre, ""),
    tags: ou(son.tags, []).join(", "),
    description: ou(son.description, ""),
    artistes: ou(son.artistes, []).join(", "),
    commentairesAutorises: ou(son.commentairesAutorises, true),
    votesAutorises: ou(son.votesAutorises, true),
    telechargementAutorise: ou(son.telechargementAutorise, false),
    tempo: ou<number | string>(son.tempo, "").toString(),
    tonalite: ou(son.tonalite, ""),
    credits: ou(son.credits, ""),
    paroles: ou(son.paroles, ""),
  };
}

/** Corps de PATCH /sons/{id} : les champs vides facultatifs ne sont pas envoyés. */
export function versModification(infos: InfosSon): ModificationSon {
  const publique = infos.visibilite !== "privee";
  return {
    titre: infos.titre,
    visibilite: infos.visibilite,
    ...(infos.visibilite === "programmee"
      ? { publieLe: new Date(infos.publieLe).toISOString() }
      : {}),
    ...(publique ? { slug: infos.slug === "" ? null : infos.slug } : {}),
    ...(infos.genre === "" ? {} : { genre: infos.genre }),
    tags: decouperTags(infos.tags),
    description: infos.description,
    artistes: decouperNoms(infos.artistes),
    commentairesAutorises: infos.commentairesAutorises,
    votesAutorises: infos.votesAutorises,
    telechargementAutorise: infos.telechargementAutorise,
    ...(infos.tempo === "" ? {} : { tempo: Number(infos.tempo) }),
    ...(infos.tonalite === "" ? {} : { tonalite: infos.tonalite }),
    credits: infos.credits,
    paroles: infos.paroles,
  };
}
