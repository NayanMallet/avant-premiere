import { createReadStream, createWriteStream } from "node:fs";
import { rm } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

import {
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { cheminTemporaire, fichierSurDisque } from "./fichiers-temporaires.js";

import type {
  FichierLocal,
  Horloge,
  ObjetMesure,
  StockageFichiers,
  UrlSignee,
} from "@avant-premiere/core";

export interface OptionsStockage {
  /** Adresse vue de l'API et du worker (réseau interne). */
  readonly urlInterne: string;
  /** Adresse vue du navigateur, qui sert à signer les URL de lecture. */
  readonly urlPublique: string;
  readonly region: string;
  readonly bucket: string;
  readonly cleAcces: string;
  readonly cleSecrete: string;
}

/** Contrat (UrlSignee) : une URL de lecture vaut 5 minutes. */
const DUREE_URL_SIGNEE_S = 5 * 60;
const MS_PAR_SECONDE = 1000;
/** DeleteObjects accepte 1 000 clés par appel. */
const CLES_PAR_SUPPRESSION = 1000;

function client(url: string, options: OptionsStockage): S3Client {
  return new S3Client({
    endpoint: url,
    region: options.region,
    // RustFS et MinIO servent les buckets par chemin, pas par sous-domaine.
    forcePathStyle: true,
    credentials: { accessKeyId: options.cleAcces, secretAccessKey: options.cleSecrete },
  });
}

/**
 * Stockage objet compatible S3 (RustFS en local). Le bucket est privé : le
 * navigateur ne lit un fichier que par une URL signée de 5 minutes, et ne
 * voit jamais la clé de stockage elle-même (ADR 0012).
 */
export class StockageS3 implements StockageFichiers {
  private readonly interne: S3Client;
  private readonly publique: S3Client;

  constructor(
    private readonly options: OptionsStockage,
    private readonly horloge: Horloge,
  ) {
    this.interne = client(options.urlInterne, options);
    this.publique = client(options.urlPublique, options);
  }

  async deposer(cle: string, fichier: FichierLocal, typeMime: string): Promise<void> {
    await this.interne.send(
      new PutObjectCommand({
        Bucket: this.options.bucket,
        Key: cle,
        Body: createReadStream(fichier.reference),
        ContentLength: fichier.taille,
        ContentType: typeMime,
      }),
    );
  }

  async deposerOctets(cle: string, octets: Uint8Array, typeMime: string): Promise<void> {
    await this.interne.send(
      new PutObjectCommand({
        Bucket: this.options.bucket,
        Key: cle,
        Body: octets,
        ContentType: typeMime,
      }),
    );
  }

  async telecharger(cle: string): Promise<FichierLocal> {
    const chemin = cheminTemporaire();
    try {
      const { Body } = await this.interne.send(
        new GetObjectCommand({ Bucket: this.options.bucket, Key: cle }),
      );
      if (!(Body instanceof Readable)) throw new Error(`Objet illisible : ${cle}`);
      await pipeline(Body, createWriteStream(chemin));
      return await fichierSurDisque(chemin);
    } catch (erreur) {
      await rm(chemin, { force: true });
      throw erreur;
    }
  }

  async urlSignee(cle: string): Promise<UrlSignee> {
    const url = await getSignedUrl(
      this.publique,
      new GetObjectCommand({ Bucket: this.options.bucket, Key: cle }),
      { expiresIn: DUREE_URL_SIGNEE_S },
    );
    const expireLe = new Date(
      this.horloge.maintenant().getTime() + DUREE_URL_SIGNEE_S * MS_PAR_SECONDE,
    );
    return { url, expireLe };
  }

  async mesurer(prefixe: string): Promise<readonly ObjetMesure[]> {
    const objets: ObjetMesure[] = [];
    let jeton: string | undefined;
    do {
      const page = await this.interne.send(
        new ListObjectsV2Command({
          Bucket: this.options.bucket,
          Prefix: prefixe,
          ContinuationToken: jeton,
        }),
      );
      for (const objet of page.Contents ?? []) {
        if (objet.Key !== undefined) objets.push({ cle: objet.Key, octets: objet.Size ?? 0 });
      }
      jeton = page.IsTruncated === true ? page.NextContinuationToken : undefined;
    } while (jeton !== undefined);
    return objets;
  }

  async supprimerDossier(prefixe: string): Promise<void> {
    let jeton: string | undefined;
    do {
      const page = await this.interne.send(
        new ListObjectsV2Command({
          Bucket: this.options.bucket,
          Prefix: prefixe,
          MaxKeys: CLES_PAR_SUPPRESSION,
          ContinuationToken: jeton,
        }),
      );
      const cles = (page.Contents ?? []).flatMap((objet) =>
        objet.Key === undefined ? [] : [{ Key: objet.Key }],
      );
      if (cles.length > 0) {
        await this.interne.send(
          new DeleteObjectsCommand({
            Bucket: this.options.bucket,
            Delete: { Objects: cles, Quiet: true },
          }),
        );
      }
      jeton = page.IsTruncated === true ? page.NextContinuationToken : undefined;
    } while (jeton !== undefined);
  }

  /** Sonde de /sante/pret : le bucket répond. */
  async joignable(): Promise<boolean> {
    try {
      await this.interne.send(
        new ListObjectsV2Command({ Bucket: this.options.bucket, MaxKeys: 1 }),
      );
      return true;
    } catch {
      return false;
    }
  }
}
