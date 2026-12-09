import { readonly, ref } from "vue";

const message = ref("");

/** Message lu par les lecteurs d'écran (région aria-live de App.vue). */
export const annonceCourante = readonly(message);

export function annoncer(texte: string): void {
  // Vider puis remplir : le même message répété est annoncé à nouveau.
  message.value = "";
  queueMicrotask(() => {
    message.value = texte;
  });
}
