<script setup lang="ts">
/** Écran 12, section « Bientôt » : ce que la V1 ne fait pas encore, annoncé sans bouton. */
const A_VENIR = [
  {
    libelle: "Validation en deux étapes",
    detail: "Un code à chaque connexion depuis un nouvel appareil.",
  },
  {
    libelle: "Appareils connectés",
    detail: "Voir les appareils où tu es connecté et les déconnecter à distance.",
  },
] as const;
</script>

<template>
  <section
    id="bientot"
    aria-labelledby="titre-bientot"
    class="flex flex-col gap-1 rounded-[22px] border border-border bg-card p-5 sm:p-6"
  >
    <h2 id="titre-bientot" class="m-0 text-xl font-extrabold">Bientôt</h2>
    <p class="m-0 text-sm text-muted-foreground">
      Ces réglages arrivent dans une prochaine version.
    </p>
    <ul class="m-0 mt-2 list-none p-0">
      <li
        v-for="reglage in A_VENIR"
        :key="reglage.libelle"
        class="flex items-center justify-between gap-4 border-t border-border py-4 first:border-0"
      >
        <span>
          <span class="block text-sm font-bold">{{ reglage.libelle }}</span>
          <span class="block text-xs text-muted-foreground">{{ reglage.detail }}</span>
        </span>
        <span
          class="inline-flex h-6 shrink-0 items-center rounded-full bg-chaleur-1/15 px-2.5 text-[11px] font-extrabold text-chaleur-1"
          >Bientôt</span
        >
      </li>
    </ul>
  </section>
</template>
