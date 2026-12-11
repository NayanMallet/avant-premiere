// Données de démonstration (M10) : un artiste, six sons dont deux publics, une
// seconde version, un EP et un album, un sondage, deux liens, et cinq proches
// qui écoutent, commentent et votent. Tout passe par l'API, comme un vrai client.
//
//   DEMO_URL=http://localhost:8080/v1 DEMO_ORIGINE=http://localhost:8080 node deploy/demo/semer.mjs
//
// Le worker doit tourner : il convertit les fichiers. Les liens à ouvrir sont
// écrits à la fin. Ne jamais lancer contre une base de production réelle.
import { setTimeout as attendre } from "node:timers/promises";

const URL_API = process.env.DEMO_URL ?? "http://localhost:3000/v1";
const ORIGINE = process.env.DEMO_ORIGINE ?? "http://localhost:5173";
const EMAIL = process.env.DEMO_EMAIL ?? "nayan@demo.avant-premiere.example";
const MOT_DE_PASSE = process.env.DEMO_MOT_DE_PASSE ?? "une phrase de passe solide";

/** Un client HTTP avec son pot à cookies : l'artiste, ou un proche sur son appareil. */
class Client {
  cookies = new Map();

  async appeler(methode, chemin, corps, type = "application/json") {
    const entetes = { origin: ORIGINE };
    if (this.cookies.size > 0) {
      entetes.cookie = [...this.cookies].map(([nom, valeur]) => `${nom}=${valeur}`).join("; ");
    }
    if (corps !== undefined) entetes["content-type"] = type;
    const reponse = await fetch(`${URL_API}${chemin}`, {
      method: methode,
      headers: entetes,
      body: corps === undefined || type !== "application/json" ? corps : JSON.stringify(corps),
    });
    for (const cookie of reponse.headers.getSetCookie()) {
      const [paire = ""] = cookie.split(";");
      const egal = paire.indexOf("=");
      this.cookies.set(paire.slice(0, egal), paire.slice(egal + 1));
    }
    const texte = await reponse.text();
    if (!reponse.ok)
      throw new Error(`${methode} ${chemin} : ${reponse.status} ${texte.slice(0, 300)}`);
    return texte === "" ? null : JSON.parse(texte);
  }
}

/** Un WAV PCM 16 bits mono : un accord de deux notes, pour des formes d'onde variées. */
function wav(secondes, notes, frequence = 22_050) {
  const echantillons = Math.round(secondes * frequence);
  const tampon = Buffer.alloc(44 + echantillons * 2);
  tampon.write("RIFF", 0, "ascii");
  tampon.writeUInt32LE(36 + echantillons * 2, 4);
  tampon.write("WAVEfmt ", 8, "ascii");
  tampon.writeUInt32LE(16, 16);
  tampon.writeUInt16LE(1, 20);
  tampon.writeUInt16LE(1, 22);
  tampon.writeUInt32LE(frequence, 24);
  tampon.writeUInt32LE(frequence * 2, 28);
  tampon.writeUInt16LE(2, 32);
  tampon.writeUInt16LE(16, 34);
  tampon.write("data", 36, "ascii");
  tampon.writeUInt32LE(echantillons * 2, 40);
  for (let i = 0; i < echantillons; i += 1) {
    const t = i / frequence;
    // Une enveloppe qui respire toutes les 4 secondes : la forme d'onde a du relief.
    const enveloppe = 0.35 + 0.65 * Math.abs(Math.sin((Math.PI * t) / 4));
    const signal = notes.reduce((somme, note) => somme + Math.sin(2 * Math.PI * note * t), 0);
    tampon.writeInt16LE(Math.round((signal / notes.length) * enveloppe * 14_000), 44 + i * 2);
  }
  return tampon;
}

const artiste = new Client();
await artiste.appeler("POST", "/comptes", {
  email: EMAIL,
  prenom: "Nayan",
  role: "artiste",
  motDePasse: MOT_DE_PASSE,
});
await artiste.appeler("POST", "/sessions", { email: EMAIL, motDePasse: MOT_DE_PASSE });
await artiste.appeler("PATCH", "/artistes/moi", {
  nomScene: "Nayan",
  ville: "Toulouse",
  genres: ["Rap", "R&B"],
  bio: "Rappeur toulousain. Des nuits sur la Garonne, des démos au petit matin.",
});

const CATALOGUE = [
  { titre: "Minuit sur la Garonne", visibilite: "publique", duree: 96, notes: [220, 277] },
  { titre: "Toulouse 3h", visibilite: "publique", duree: 84, notes: [196, 247] },
  { titre: "Dernier métro", visibilite: "privee", duree: 102, notes: [174, 220] },
  { titre: "Brume", visibilite: "privee", duree: 78, notes: [165, 208] },
  { titre: "Lumière froide", visibilite: "privee", duree: 90, notes: [247, 311] },
  { titre: "Retour", visibilite: "privee", duree: 70, notes: [147, 185] },
];
const sons = [];
for (const { titre, visibilite, duree, notes } of CATALOGUE) {
  const son = await artiste.appeler("POST", "/sons", { titre, visibilite, genre: "rap" });
  await artiste.appeler(
    "PUT",
    `/versions/${son.versionPrincipale.id}/audio`,
    wav(duree, notes),
    "audio/wav",
  );
  sons.push({ id: son.id, titre, duree, v1: son.versionPrincipale.id });
}
const [minuit] = sons;
const mix2 = await artiste.appeler("POST", `/sons/${minuit.id}/versions`, { libelle: "Mix 2" });
await artiste.appeler(
  "PUT",
  `/versions/${mix2.id}/audio`,
  wav(minuit.duree, [220, 330]),
  "audio/wav",
);
minuit.v2 = mix2.id;

process.stderr.write("Conversion des fichiers par le worker");
for (let essai = 0; ; essai += 1) {
  const etats = await Promise.all(sons.map((son) => artiste.appeler("GET", `/sons/${son.id}`)));
  const version = await artiste.appeler("GET", `/versions/${mix2.id}`);
  if (etats.every((son) => son.statut === "pret") && version.statut === "pret") break;
  if (essai === 90) throw new Error("Fichiers jamais prêts : le worker tourne-t-il ?");
  process.stderr.write(".");
  await attendre(2000);
}
process.stderr.write(" prêts.\n");

const ep = await artiste.appeler("POST", "/projets", {
  titre: "Avant l’aube",
  type: "ep",
  sortiePrevueLe: "2027-03-14",
  genre: "rap",
  placesVisees: 4,
});
await artiste.appeler("PUT", `/projets/${ep.id}/sons`, {
  sons: sons.map((son, i) => ({
    sonId: son.id,
    decision: i < 3 ? "retenu" : i === 5 ? "ecarte" : "candidat",
  })),
});
const album = await artiste.appeler("POST", "/projets", { titre: "Démos d’hiver", type: "album" });
await artiste.appeler("PUT", `/projets/${album.id}/sons`, {
  sons: [sons[3], sons[4]].map((son) => ({ sonId: son.id, decision: "candidat" })),
});
const sondage = await artiste.appeler("POST", "/sondages", {
  question: "Quel mix préfères-tu ?",
  options: [
    { libelle: "Mix 1", versionId: minuit.v1 },
    { libelle: "Mix 2", versionId: minuit.v2 },
  ],
  resultatsVisibles: "apres_vote",
});
const lienSon = await artiste.appeler("POST", "/partages", {
  cible: { type: "son", id: minuit.id },
  commentairesAutorises: true,
  sondageId: sondage.id,
});
const lienEp = await artiste.appeler("POST", "/partages", {
  cible: { type: "projet", id: ep.id },
  commentairesAutorises: true,
});

const PROCHES = [
  {
    prenom: "Léa",
    mix: 0,
    finPct: 1,
    reecoute: true,
    commentaire: [18, "L’intro au piano, frissons direct."],
  },
  {
    prenom: "Hugo",
    mix: 0,
    finPct: 1,
    reecoute: false,
    commentaire: [47, "La basse arrive un peu tard, non ?"],
  },
  {
    prenom: "Inès",
    mix: 0,
    finPct: 1,
    reecoute: true,
    commentaire: [30, "CE REFRAIN. Remis quatre fois de suite."],
  },
  {
    prenom: "Malik",
    mix: 1,
    finPct: 1,
    reecoute: false,
    commentaire: [40, "Sur ce mix, les chœurs ressortent bien mieux."],
  },
  {
    prenom: "Chloé",
    mix: 1,
    finPct: 0.6,
    reecoute: true,
    commentaire: [70, "Le fondu de fin arrive trop vite à mon goût."],
  },
];
const { options } = await artiste.appeler("GET", `/sondages/${sondage.id}`);
for (const proche of PROCHES) {
  const appareil = new Client();
  await appareil.appeler("POST", "/invites", {
    jetonPartage: lienSon.jeton,
    prenom: proche.prenom,
  });
  const versionId = proche.mix === 0 ? minuit.v1 : minuit.v2;
  const ecoute = await appareil.appeler("POST", "/ecoutes", {
    sonId: minuit.id,
    versionId,
    jetonPartage: lienSon.jeton,
  });
  const finMs = Math.round(minuit.duree * 1000 * proche.finPct) - 500;
  const passages = [{ debutMs: 0, finMs }];
  if (proche.reecoute) passages.push({ debutMs: 25_000, finMs: 38_000 });
  await appareil.appeler("PUT", `/ecoutes/${ecoute.id}/segments/1`, {
    versionId,
    passages,
    positionMs: finMs,
  });
  const [seconde, texte] = proche.commentaire;
  await appareil.appeler("POST", `/sons/${minuit.id}/commentaires`, {
    positionMs: seconde * 1000,
    versionId,
    texte,
  });
  await appareil.appeler("POST", `/sondages/${sondage.id}/votes`, {
    optionId: options[proche.mix].id,
  });
}

const web = ORIGINE.replace(/\/$/u, "");
process.stdout.write(
  [
    `Artiste : ${EMAIL} (mot de passe : ${MOT_DE_PASSE})`,
    `Lien du son « Minuit sur la Garonne » : ${web}/p/${lienSon.jeton}`,
    `Lien de l’EP « Avant l’aube » : ${web}/p/${lienEp.jeton}`,
    "",
  ].join("\n"),
);
