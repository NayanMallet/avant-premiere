import type { CookieSerializeOptions } from "@fastify/cookie";

export const COOKIE_SESSION = "session";
export const COOKIE_INVITE = "invite";

/** Un an : l'invité garde son identité d'une écoute à l'autre sur le même appareil. */
const DUREE_COOKIE_INVITE_S = 365 * 24 * 60 * 60;

/**
 * HttpOnly (le JavaScript de la page ne lit pas le jeton), Secure (HTTPS
 * seulement ; les navigateurs l'acceptent aussi sur http://localhost),
 * SameSite=Lax (première barrière contre la CSRF, avec la vérification de
 * l'en-tête Origin).
 */
const OPTIONS_COMMUNES: CookieSerializeOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
};

export function optionsCookieSession(expireLe: Date): CookieSerializeOptions {
  return { ...OPTIONS_COMMUNES, expires: expireLe };
}

export const OPTIONS_COOKIE_INVITE: CookieSerializeOptions = {
  ...OPTIONS_COMMUNES,
  maxAge: DUREE_COOKIE_INVITE_S,
};

export const OPTIONS_EFFACEMENT: CookieSerializeOptions = OPTIONS_COMMUNES;
