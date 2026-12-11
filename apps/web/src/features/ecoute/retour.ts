import { formaterPosition } from "@/shared/lib/temps";

import type { SonPartage, SuiviPartage, SuiviSon } from "./types";

/** « 1 commentaire », « 2 commentaires ». */
function compter(nombre: number, mot: string): string {
  return `${String(nombre)} ${mot}${nombre > 1 ? "s" : ""}`;
}

/** « ton commentaire », « tes 2 commentaires ». */
function tes(nombre: number, mot: string): string {
  return nombre > 1 ? `tes ${compter(nombre, mot)}` : `ton ${mot}`;
}

export function libelleVersion(son: SonPartage, versionId: string): string {
  return son.versions.find(({ id }) => id === versionId)?.libelle ?? "Version principale";
}

/** Où en est la personne sur un son, ligne grise sous son titre (écran 16). */
function avancement(son: SonPartage, suivi: SuiviSon | undefined): string {
  if (suivi?.ecouteComplete === true) return "Écouté jusqu’au bout";
  if (suivi === undefined || suivi.reprise === null) return "Pas encore écouté";
  const position = `${formaterPosition(suivi.reprise.positionMs)} sur ${formaterPosition(son.dureeMs)}`;
  return son.versions.length > 1
    ? `${libelleVersion(son, suivi.reprise.versionId)} · ${position}`
    : position;
}

/** « Mix 1 · 1:12 sur 3:12 · 1 commentaire · ton vote : Mix 1 ». */
export function etatDuSon(
  son: SonPartage,
  suivi: SuiviSon | undefined,
  vote: string | undefined,
): string {
  const morceaux = [avancement(son, suivi)];
  const commentaires = suivi?.commentaires ?? 0;
  if (commentaires > 0) morceaux.push(compter(commentaires, "commentaire"));
  if (vote !== undefined) morceaux.push(`ton vote : ${vote}`);
  return morceaux.join(" · ");
}

/** « Tes 4 écoutes, tes 2 commentaires et ton vote restent rattachés à toi… » */
export function phraseRattachee(suivi: SuiviPartage): string {
  const ecoutes = suivi.sons.filter(({ reprise }) => reprise !== null).length;
  const commentaires = suivi.sons.reduce((total, son) => total + son.commentaires, 0);
  const parties = [tes(ecoutes, "écoute")];
  if (commentaires > 0) parties.push(tes(commentaires, "commentaire"));
  if (suivi.vote !== null) parties.push("ton vote");
  const derniere = parties.pop() ?? "";
  const liste = parties.length === 0 ? derniere : `${parties.join(", ")} et ${derniere}`;
  const accord = liste === tes(1, "écoute") ? "reste rattachée" : "restent rattachés";
  return `${liste.charAt(0).toUpperCase()}${liste.slice(1)} ${accord} à toi, même sur un autre téléphone.`;
}

/** La largeur de la barre de progression, en pourcentage de la durée. */
export function progression(positionMs: number, dureeMs: number): string {
  return `${String(Math.min(100, Math.round((positionMs / Math.max(1, dureeMs)) * 100)))}%`;
}
