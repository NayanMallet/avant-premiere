import { createTransport } from "nodemailer";

import type { MessageLienConnexion, Messagerie } from "@avant-premiere/core";
import type { Transporter } from "nodemailer";

export interface OptionsSmtp {
  readonly hote: string;
  readonly port: number;
  readonly expediteur: string;
}

/** Délai maximal d'une conversation SMTP : un serveur lent ne bloque pas l'API. */
const DELAI_SMTP_MS = 10_000;

const FORMAT_HEURE = new Intl.DateTimeFormat("fr-FR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Paris",
});

const FORMAT_JOUR = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  timeZone: "Europe/Paris",
});

function echapperHtml(texte: string): string {
  return texte
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** Le texte de l'e-mail de connexion, en français, avec une version HTML sobre. */
export function redigerLienConnexion(message: MessageLienConnexion): {
  sujet: string;
  texte: string;
  html: string;
} {
  const heure = FORMAT_HEURE.format(message.expireLe);
  const texte = [
    `Bonjour ${message.prenom},`,
    "",
    "Voici ton lien pour te connecter à Avant-première :",
    message.url,
    "",
    `Il sert une seule fois et marche jusqu'à ${heure} (15 minutes).`,
    "Si tu n'as rien demandé, ignore cet e-mail : personne ne peut se connecter sans ce lien.",
  ].join("\n");
  const html = `<p>Bonjour ${echapperHtml(message.prenom)},</p>
<p><a href="${echapperHtml(message.url)}">Me connecter à Avant-première</a></p>
<p>Ce lien sert une seule fois et marche jusqu'à ${heure} (15 minutes).</p>
<p>Si tu n'as rien demandé, ignore cet e-mail : personne ne peut se connecter sans ce lien.</p>`;
  return { sujet: "Ton lien de connexion à Avant-première", texte, html };
}

/** Le texte de l'e-mail qui confirme une nouvelle adresse (ligne 9). */
export function redigerConfirmationEmail(message: MessageLienConnexion): {
  sujet: string;
  texte: string;
  html: string;
} {
  const heure = FORMAT_HEURE.format(message.expireLe);
  const texte = [
    `Bonjour ${message.prenom},`,
    "",
    "Pour utiliser cette adresse sur Avant-première, ouvre ce lien :",
    message.url,
    "",
    `Il sert une seule fois et marche jusqu'à ${heure} (15 minutes).`,
    "Si tu n'as rien demandé, ignore cet e-mail : ton adresse ne changera pas.",
  ].join("\n");
  const html = `<p>Bonjour ${echapperHtml(message.prenom)},</p>
<p><a href="${echapperHtml(message.url)}">Confirmer cette adresse</a></p>
<p>Ce lien sert une seule fois et marche jusqu'à ${heure} (15 minutes).</p>
<p>Si tu n'as rien demandé, ignore cet e-mail : ton adresse ne changera pas.</p>`;
  return { sujet: "Confirme ta nouvelle adresse sur Avant-première", texte, html };
}

/** Ligne 17 : l'archive est prête ; le lien ouvre les réglages, qui la signent à la demande. */
export function redigerExportPret(message: MessageLienConnexion): {
  sujet: string;
  texte: string;
  html: string;
} {
  const jour = FORMAT_JOUR.format(message.expireLe);
  const texte = [
    `Bonjour ${message.prenom},`,
    "",
    "L'archive de tes données Avant-première est prête. Pour la télécharger :",
    message.url,
    "",
    `Elle reste disponible jusqu'au ${jour}, puis elle est effacée.`,
  ].join("\n");
  const html = `<p>Bonjour ${echapperHtml(message.prenom)},</p>
<p>L'archive de tes données Avant-première est prête.</p>
<p><a href="${echapperHtml(message.url)}">Télécharger mes données</a></p>
<p>Elle reste disponible jusqu'au ${jour}, puis elle est effacée.</p>`;
  return { sujet: "Tes données Avant-première sont prêtes", texte, html };
}

/** E-mails par SMTP : Mailpit en local, le relais du fournisseur en production. */
export class MessagerieSmtp implements Messagerie {
  constructor(
    private readonly options: OptionsSmtp,
    private readonly transport: Transporter = createTransport({
      host: options.hote,
      port: options.port,
      connectionTimeout: DELAI_SMTP_MS,
      socketTimeout: DELAI_SMTP_MS,
    }),
  ) {}

  async envoyerLienConnexion(message: MessageLienConnexion): Promise<void> {
    await this.envoyer(message.destinataire, redigerLienConnexion(message));
  }

  async envoyerConfirmationEmail(message: MessageLienConnexion): Promise<void> {
    await this.envoyer(message.destinataire, redigerConfirmationEmail(message));
  }

  async envoyerExportPret(message: MessageLienConnexion): Promise<void> {
    await this.envoyer(message.destinataire, redigerExportPret(message));
  }

  private async envoyer(
    destinataire: string,
    { sujet, texte, html }: { sujet: string; texte: string; html: string },
  ): Promise<void> {
    await this.transport.sendMail({
      from: this.options.expediteur,
      to: destinataire,
      subject: sujet,
      text: texte,
      html,
    });
  }
}
