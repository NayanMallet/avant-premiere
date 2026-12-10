const FORMAT = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const UNITES = ["octets", "Ko", "Mo", "Go"] as const;

/** Une taille lisible, à la française : « 1,6 Go », « 320 Ko ». */
export function tailleLisible(octets: number): string {
  let valeur = octets;
  let unite = 0;
  while (valeur >= 1024 && unite < UNITES.length - 1) {
    valeur /= 1024;
    unite += 1;
  }
  return `${FORMAT.format(valeur)} ${UNITES[unite] ?? "Go"}`;
}
