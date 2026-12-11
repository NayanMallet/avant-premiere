import type { ProjetResume, SonResume, TriSons } from "./types";

/** Écran 6 : une carte de la liste, un son ou un projet (EP, album). */
export type Entree =
  | { readonly genre: "son"; readonly id: string; readonly ajouteLe: Date; readonly son: SonResume }
  | {
      readonly genre: "projet";
      readonly id: string;
      readonly ajouteLe: Date;
      readonly projet: ProjetResume;
    };

export type FiltreType = "tout" | "son" | "ep" | "album";

export const LIBELLES_TYPE: Readonly<Record<ProjetResume["type"], string>> = {
  ep: "EP",
  album: "Album",
};

function garde(entree: Entree, filtre: FiltreType): boolean {
  if (filtre === "tout") return true;
  if (entree.genre === "son") return filtre === "son";
  return entree.projet.type === filtre;
}

function titreDe(entree: Entree): string {
  return entree.genre === "son" ? entree.son.titre : entree.projet.titre;
}

/** Sons et projets mêlés, filtrés par type et triés comme le demande l'artiste. */
export function entreesDeLaBibliotheque(
  sons: readonly SonResume[],
  projets: readonly ProjetResume[],
  filtre: FiltreType,
  tri: TriSons,
): Entree[] {
  const entrees: Entree[] = [
    ...sons.map((son) => ({
      genre: "son" as const,
      id: son.id,
      ajouteLe: new Date(son.creeLe),
      son,
    })),
    ...projets.map((projet) => ({
      genre: "projet" as const,
      id: projet.id,
      ajouteLe: new Date(projet.creeLe),
      projet,
    })),
  ].filter((entree) => garde(entree, filtre));
  if (tri === "titre") return entrees.sort((a, b) => titreDe(a).localeCompare(titreDe(b), "fr"));
  const sens = tri === "creeLe" ? 1 : -1;
  return entrees.sort((a, b) => sens * (a.ajouteLe.getTime() - b.ajouteLe.getTime()));
}

export interface GroupeMois {
  /** « Décembre 2026 », ou "" quand la liste n'est pas classée par date. */
  readonly mois: string;
  readonly entrees: readonly Entree[];
}

const MOIS = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" });

/** Les cartes regroupées par mois d'ajout, dans l'ordre de la liste. */
export function parMois(entrees: readonly Entree[], tri: TriSons): GroupeMois[] {
  if (tri === "titre") return entrees.length === 0 ? [] : [{ mois: "", entrees }];
  const groupes: { mois: string; entrees: Entree[] }[] = [];
  for (const entree of entrees) {
    const brut = MOIS.format(entree.ajouteLe);
    const mois = brut.charAt(0).toUpperCase() + brut.slice(1);
    const dernier = groupes.at(-1);
    if (dernier?.mois === mois) dernier.entrees.push(entree);
    else groupes.push({ mois, entrees: [entree] });
  }
  return groupes;
}

const JOUR_MS = 86_400_000;
const COURT = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });

function debutDuJour(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** « ajouté aujourd'hui », « ajouté hier », « ajouté il y a 3 jours », « ajouté le 21 nov. ». */
export function ajoute(date: Date, maintenant: Date): string {
  const jours = Math.round((debutDuJour(maintenant) - debutDuJour(date)) / JOUR_MS);
  if (jours <= 0) return "ajouté aujourd'hui";
  if (jours === 1) return "ajouté hier";
  if (jours < 7) return `ajouté il y a ${String(jours)} jours`;
  return `ajouté le ${COURT.format(date)}`;
}

/** Badge « Nouveau » : ajouté dans les dernières 24 heures. */
export function estNouveau(date: Date, maintenant: Date): boolean {
  return maintenant.getTime() - date.getTime() < JOUR_MS;
}

/** « Dans l'EP Avant l'aube », ou « Single · hors projet ». */
export function placeDuSon(son: SonResume): string {
  const { projet } = son.apercu;
  if (projet === null) return "Single · hors projet";
  return projet.type === "ep" ? `Dans l'EP ${projet.titre}` : `Dans l'album ${projet.titre}`;
}

export function pluriel(nombre: number, singulier: string, plurielForme = `${singulier}s`): string {
  return `${nombre.toLocaleString("fr-FR")} ${nombre > 1 ? plurielForme : singulier}`;
}

/** « 212 écoutes », « 7 commentaires » ou « aucun commentaire », « 82 % d'écoute complète ». */
export function chiffresDuSon(son: SonResume): string[] {
  const { ecoutes, commentaires, tauxEcouteComplete } = son.apercu;
  const chiffres = [
    pluriel(ecoutes, "écoute"),
    commentaires === 0 ? "aucun commentaire" : pluriel(commentaires, "commentaire"),
  ];
  if (tauxEcouteComplete !== null) {
    chiffres.push(`${String(Math.round(tauxEcouteComplete * 100))} % d'écoute complète`);
  }
  return chiffres;
}

/** Les barres d'une frise marquées dans le pic (index de début et de fin inclus). */
export function barresDuPic(
  nombre: number,
  dureeMs: number | null,
  pic: { readonly debutMs: number; readonly finMs: number } | null,
): { readonly debut: number; readonly fin: number } | null {
  if (pic === null || dureeMs === null || dureeMs <= 0 || nombre <= 0) return null;
  const debut = Math.floor((pic.debutMs / dureeMs) * nombre);
  const fin = Math.min(nombre - 1, Math.max(debut, Math.ceil((pic.finMs / dureeMs) * nombre) - 1));
  return { debut, fin };
}
