<script setup lang="ts">
import { useRouter } from "vue-router";

import { useDeconnexion, useMonCompte } from "@/features/compte";
import BoutonTheme from "@/shared/ui/BoutonTheme.vue";
import { Button } from "@/shared/ui/button";
import Logo from "@/shared/ui/Logo.vue";

const routeur = useRouter();
const compte = useMonCompte();
const deconnexion = useDeconnexion();

async function seDeconnecter(): Promise<void> {
  await deconnexion.mutateAsync();
  await routeur.push("/connexion");
}
</script>

<template>
  <div class="mx-auto flex min-h-dvh max-w-5xl flex-col gap-8 px-6 py-6">
    <header class="flex items-center justify-between gap-3">
      <Logo :taille="30" />
      <div class="flex items-center gap-2">
        <BoutonTheme />
        <Button
          variante="secondaire"
          type="button"
          :disabled="deconnexion.isPending.value"
          @click="seDeconnecter"
        >
          Se déconnecter
        </Button>
      </div>
    </header>
    <main class="flex flex-col gap-3">
      <div
        v-if="compte.isPending.value"
        class="h-9 w-64 animate-pulse rounded-md bg-muted"
        aria-hidden="true"
      />
      <h1 v-else class="m-0 text-[30px] leading-9 font-extrabold tracking-[-0.035em]">
        Bonjour, {{ compte.data.value?.prenom }}.
      </h1>
      <p class="m-0 max-w-prose text-[15px] leading-[22px] text-foreground-2">
        Ton studio se construit : l’import de tes sons et leurs statistiques arrivent avec les
        prochaines versions.
      </p>
    </main>
  </div>
</template>
