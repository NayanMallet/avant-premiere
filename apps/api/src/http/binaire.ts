import type { ErreurMetier } from "@avant-premiere/core";
import type { FastifyInstance, FastifyRequest } from "fastify";

/**
 * Les routes qui reçoivent un fichier (audio, image) laissent passer le corps
 * brut, sans le lire : c'est le cas d'usage qui le consomme en flux. Fastify
 * n'applique pas sa limite de corps à un flux : la réception compte les octets.
 */
export function accepterCorpsBruts(application: FastifyInstance): void {
  application.addContentTypeParser("*", (_requete, flux, termine) => {
    termine(null, flux);
  });
}

/**
 * Le corps d'une requête binaire, si son Content-Type est l'un de ceux du
 * contrat. Le contenu réel est vérifié ensuite par sa signature binaire.
 */
export function corpsBinaire(
  requete: FastifyRequest,
  typesAcceptes: readonly string[],
  refus: () => ErreurMetier,
): AsyncIterable<Uint8Array> {
  const type = requete.headers["content-type"]?.split(";")[0]?.trim().toLowerCase();
  if (type === undefined || !typesAcceptes.includes(type)) throw refus();
  return requete.raw;
}
