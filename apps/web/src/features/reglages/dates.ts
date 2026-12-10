const FORMAT_JOUR = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** « 9 janvier 2027 » : les échéances de l'export et de la suppression (écran 12). */
export function dateLongue(iso: string): string {
  return FORMAT_JOUR.format(new Date(iso));
}
