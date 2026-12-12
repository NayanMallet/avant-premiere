import { defineStore } from "pinia";
import { computed, ref, watchEffect } from "vue";

export type Theme = "sombre" | "clair";

/** Lue aussi par public/theme.js, avant le premier rendu. */
const CLE_STOCKAGE = "avp-theme";

function themeEnregistre(): Theme {
  try {
    return localStorage.getItem(CLE_STOCKAGE) === "clair" ? "clair" : "sombre";
  } catch {
    return "sombre";
  }
}

/**
 * Préférence d'interface (état client, donc Pinia) : le thème sombre de la
 * maquette par défaut, ou le clair. Appliqué sur <html data-theme>.
 */
export const useTheme = defineStore("theme", () => {
  const theme = ref<Theme>(themeEnregistre());
  const estSombre = computed(() => theme.value === "sombre");

  watchEffect(() => {
    document.documentElement.dataset.theme = theme.value;
    try {
      localStorage.setItem(CLE_STOCKAGE, theme.value);
    } catch {
      // Stockage indisponible (navigation privée) : le choix vaut pour la page.
    }
  });

  function basculer(): void {
    theme.value = estSombre.value ? "clair" : "sombre";
  }

  return { theme, estSombre, basculer };
});
