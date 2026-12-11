/* global __ENV, __VU */
// Charge du jalon M9 (ADR 0031) : 500 auditeurs écoutent en même temps et
// envoient un segment toutes les 10 secondes, comme le lecteur (ligne 64).
// Objectif : p95 < 200 ms sur l'envoi des segments, moins de 1 % d'erreurs.
//
//   node tests/charge/preparer.mjs > tests/charge/graine.json
//   k6 run tests/charge/ecoute.js
//
// Variables : CHARGE_URL (http://localhost:3000/v1), CHARGE_ORIGINE,
// CHARGE_AUDITEURS (500), CHARGE_PALIER (3m), CHARGE_PAUSE_S (10).
import { check, sleep } from "k6";
import http from "k6/http";

const graine = JSON.parse(open(__ENV.CHARGE_GRAINE || "./graine.json"));
const URL_API = __ENV.CHARGE_URL || "http://localhost:3000/v1";
const ENTETES = {
  "Content-Type": "application/json",
  Origin: __ENV.CHARGE_ORIGINE || "http://localhost:5173",
};
const AUDITEURS = Number(__ENV.CHARGE_AUDITEURS || 500);
const PAUSE_S = Number(__ENV.CHARGE_PAUSE_S || 10);
const SEGMENT_MS = 10_000;
const SEGMENTS_PAR_ECOUTE = Math.floor(graine.dureeMs / SEGMENT_MS);

export const options = {
  // Un auditeur garde son cookie d'invité d'une itération à l'autre, comme un navigateur.
  noCookiesReset: true,
  scenarios: {
    auditeurs: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "1m", target: AUDITEURS },
        { duration: __ENV.CHARGE_PALIER || "3m", target: AUDITEURS },
        { duration: "20s", target: 0 },
      ],
      gracefulRampDown: "15s",
    },
  },
  thresholds: {
    "http_req_duration{operation:enregistrerSegment}": ["p(95)<200"],
    "http_req_duration{operation:ouvrirEcoute}": ["p(95)<300"],
    http_req_failed: ["rate<0.01"],
    checks: ["rate>0.99"],
  },
};

// État d'un auditeur virtuel : chaque VU a le sien, et son propre pot à cookies.
let jeton = null;
let ecoute = null;
let numero = 1;

function devenirInvite() {
  jeton = graine.jetons[(__VU - 1) % graine.jetons.length];
  const reponse = http.post(`${URL_API}/invites`, JSON.stringify({ jetonPartage: jeton }), {
    headers: ENTETES,
    tags: { operation: "creerInvite" },
  });
  check(reponse, { "invité créé": (r) => r.status === 201 });
}

function ouvrirEcoute() {
  const corps = { sonId: graine.sonId, versionId: graine.versionId, jetonPartage: jeton };
  const reponse = http.post(`${URL_API}/ecoutes`, JSON.stringify(corps), {
    headers: ENTETES,
    tags: { operation: "ouvrirEcoute" },
  });
  check(reponse, { "écoute ouverte": (r) => r.status === 201 });
  ecoute = reponse.status === 201 ? reponse.json("id") : null;
  numero = 1;
}

export default function () {
  if (jeton === null) devenirInvite();
  if (ecoute === null || numero > SEGMENTS_PAR_ECOUTE) ouvrirEcoute();
  if (ecoute === null) {
    sleep(PAUSE_S);
    return;
  }
  const debutMs = (numero - 1) * SEGMENT_MS;
  const segment = {
    versionId: graine.versionId,
    passages: [{ debutMs, finMs: debutMs + SEGMENT_MS }],
    positionMs: debutMs + SEGMENT_MS,
  };
  const reponse = http.put(
    `${URL_API}/ecoutes/${ecoute}/segments/${numero}`,
    JSON.stringify(segment),
    { headers: ENTETES, tags: { operation: "enregistrerSegment" } },
  );
  check(reponse, { "segment reçu": (r) => r.status === 201 || r.status === 204 });
  numero += 1;
  // Un auditeur réel n'est pas synchronisé avec les autres : un peu de gigue.
  sleep(PAUSE_S * (0.9 + Math.random() * 0.2));
}
