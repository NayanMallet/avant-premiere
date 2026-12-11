// Graine de la charge (M9, ADR 0031) : un artiste, un son de 3 minutes prêt,
// et assez de liens pour 500 auditeurs (100 nouveaux invités par lien et par heure).
// Usage : node tests/charge/preparer.mjs > tests/charge/graine.json
import { setTimeout as attendre } from "node:timers/promises";

const URL_API = process.env.CHARGE_URL ?? "http://localhost:3000/v1";
const ORIGINE = process.env.CHARGE_ORIGINE ?? "http://localhost:5173";
const LIENS = Number(process.env.CHARGE_LIENS ?? 8);
const DUREE_S = 180;

let cookie = "";
async function appeler(methode, chemin, corps, type = "application/json") {
  const reponse = await fetch(`${URL_API}${chemin}`, {
    method: methode,
    headers: { origin: ORIGINE, cookie, ...(corps === undefined ? {} : { "content-type": type }) },
    body:
      corps === undefined ? undefined : type === "application/json" ? JSON.stringify(corps) : corps,
  });
  const session = reponse.headers.getSetCookie().find((c) => c.startsWith("session="));
  if (session !== undefined) cookie = session.split(";")[0];
  if (!reponse.ok)
    throw new Error(`${methode} ${chemin} : ${reponse.status} ${await reponse.text()}`);
  return reponse.status === 204 ? null : reponse.json();
}

/** Un WAV PCM 16 bits mono à 8 kHz (sinusoïde) : la vraie chaîne ffprobe et ffmpeg. */
function wav(secondes, frequence = 8000) {
  const echantillons = secondes * frequence;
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
    tampon.writeInt16LE(
      Math.round(Math.sin((2 * Math.PI * 440 * i) / frequence) * 12_000),
      44 + i * 2,
    );
  }
  return tampon;
}

const email = `charge-${Date.now()}@example.com`;
const motDePasse = "une phrase de passe solide";
await appeler("POST", "/comptes", { email, prenom: "Charge", role: "artiste", motDePasse });
await appeler("POST", "/sessions", { email, motDePasse });
const son = await appeler("POST", "/sons", { titre: "Minuit (charge)", visibilite: "privee" });
const versionId = son.versionPrincipale.id;
await appeler("PUT", `/versions/${versionId}/audio`, wav(DUREE_S), "audio/wav");
for (let essai = 0; ; essai += 1) {
  const etat = await appeler("GET", `/sons/${son.id}`);
  if (etat.statut === "pret") break;
  if (essai === 120) throw new Error("Le son n'est jamais prêt : le worker tourne-t-il ?");
  await attendre(1000);
}
const jetons = [];
for (let i = 0; i < LIENS; i += 1) {
  // Écoutes illimitées : la charge mesure l'API, pas le plafond d'un lien.
  const partage = await appeler("POST", "/partages", {
    cible: { type: "son", id: son.id },
    ecoutesMax: null,
  });
  jetons.push(partage.jeton);
}
process.stdout.write(
  `${JSON.stringify({ sonId: son.id, versionId, dureeMs: DUREE_S * 1000, jetons })}\n`,
);
