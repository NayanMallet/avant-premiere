<script setup lang="ts">
import { AvisEcoute } from "@/features/avis";
import { EcouteLien } from "@/features/ecoute";
import BoutonTheme from "@/shared/ui/BoutonTheme.vue";
import Logo from "@/shared/ui/Logo.vue";

/**
 * Ce que voit un proche qui ouvre un lien de partage, sans compte ni
 * connexion : le lecteur, et sous lui ses avis (deux fonctionnalités réunies ici).
 */
defineProps<{ jeton: string }>();
</script>

<template>
  <div class="mx-auto flex min-h-dvh max-w-[560px] flex-col gap-8 px-5 py-8">
    <header class="flex items-center justify-between">
      <Logo :taille="26" />
      <BoutonTheme />
    </header>
    <main id="contenu" class="flex flex-col">
      <EcouteLien :jeton="jeton">
        <template #avis="portee">
          <AvisEcoute
            :jeton="portee.jeton"
            :partage="portee.partage"
            :son="portee.son"
            :position-ms="portee.positionMs"
            :version-id="portee.versionId"
            @chercher="portee.chercher"
            @changer-version="portee.changerVersion"
          />
        </template>
      </EcouteLien>
    </main>
  </div>
</template>
