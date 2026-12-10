import { REGLAGES_PAR_DEFAUT } from "../../domain/sons/son.js";
import { creerSlug } from "../../domain/valeurs/slug.js";

import type { Genre, InfosSon, Section, Visibilite } from "../../domain/sons/son.js";

/** Champs d'un son tels qu'ils arrivent de l'API (dates en chaînes ISO 8601). */
export interface ChampsSon {
  readonly titre?: string;
  readonly visibilite?: Visibilite;
  readonly publieLe?: string;
  readonly genre?: Genre;
  readonly tags?: readonly string[];
  readonly description?: string;
  readonly artistes?: readonly string[];
  readonly sections?: readonly Section[];
  readonly commentairesAutorises?: boolean;
  readonly votesAutorises?: boolean;
  readonly telechargementAutorise?: boolean;
  readonly tempo?: number;
  readonly tonalite?: string;
  readonly enregistreLe?: string;
  readonly credits?: string;
  readonly paroles?: string;
  readonly slug?: string | null;
}

/** Retire les clés absentes : `{ ...son, ...modifs }` ne doit pas écraser par undefined. */
function definies<T extends object>(objet: T): { [K in keyof T]?: Exclude<T[K], undefined> } {
  return Object.fromEntries(Object.entries(objet).filter(([, valeur]) => valeur !== undefined)) as {
    [K in keyof T]?: Exclude<T[K], undefined>;
  };
}

/** Les champs fournis, convertis en valeurs du domaine (les absents restent absents). */
export function versInfos(champs: ChampsSon): Partial<InfosSon> {
  const slug = champs.slug;
  return definies({
    titre: champs.titre?.trim(),
    visibilite: champs.visibilite,
    publieLe: champs.publieLe === undefined ? undefined : new Date(champs.publieLe),
    slug: slug === undefined || slug === null ? slug : creerSlug(slug),
    genre: champs.genre,
    tags: champs.tags,
    description: champs.description,
    artistes: champs.artistes,
    sections: champs.sections?.toSorted((a, b) => a.debutMs - b.debutMs),
    commentairesAutorises: champs.commentairesAutorises,
    votesAutorises: champs.votesAutorises,
    telechargementAutorise: champs.telechargementAutorise,
    tempo: champs.tempo,
    tonalite: champs.tonalite,
    enregistreLe: champs.enregistreLe,
    credits: champs.credits,
    paroles: champs.paroles,
  });
}

/** Un son neuf : ce qui n'est pas donné prend la valeur par défaut. */
export function infosCompletes(titre: string, visibilite: Visibilite, champs: ChampsSon): InfosSon {
  return {
    titre,
    visibilite,
    publieLe: null,
    slug: null,
    genre: null,
    tags: [],
    description: null,
    artistes: [],
    sections: [],
    ...REGLAGES_PAR_DEFAUT,
    tempo: null,
    tonalite: null,
    enregistreLe: null,
    credits: null,
    paroles: null,
    ...versInfos(champs),
  };
}
