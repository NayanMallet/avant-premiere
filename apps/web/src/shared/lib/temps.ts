const MS_PAR_SECONDE = 1000;
const SECONDES_PAR_MINUTE = 60;

/** 72 000 ms → « 1:12 ». */
export function formaterPosition(ms: number): string {
  const secondes = Math.max(0, Math.floor(ms / MS_PAR_SECONDE));
  const reste = secondes % SECONDES_PAR_MINUTE;
  return `${String(Math.floor(secondes / SECONDES_PAR_MINUTE))}:${String(reste).padStart(2, "0")}`;
}

/** 72 000 ms → « 1 min 12 s », lu par les lecteurs d'écran. */
export function positionParlee(ms: number): string {
  const secondes = Math.max(0, Math.floor(ms / MS_PAR_SECONDE));
  const minutes = Math.floor(secondes / SECONDES_PAR_MINUTE);
  const reste = secondes % SECONDES_PAR_MINUTE;
  return minutes > 0 ? `${String(minutes)} min ${String(reste)} s` : `${String(reste)} s`;
}

/** « 1:12 » → 72 000 ms ; undefined si la saisie n'est pas au format m:ss. */
export function lirePosition(saisie: string): number | undefined {
  const correspondance = /^(\d{1,3}):([0-5]\d)$/u.exec(saisie.trim());
  if (correspondance === null) return undefined;
  const [, minutes = "0", secondes = "0"] = correspondance;
  return (Number(minutes) * SECONDES_PAR_MINUTE + Number(secondes)) * MS_PAR_SECONDE;
}
