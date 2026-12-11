<script setup lang="ts">
import { ProblemeApi } from "@/shared/api/probleme";
import { annoncer } from "@/shared/ui/annonce";
import Interrupteur from "@/shared/ui/Interrupteur.vue";

import { usePreferencesNotifications, useRemplacerPreferencesNotifications } from "../api/requetes";
import { EVENEMENTS } from "../options";

import type { EvenementNotifie, PreferencesNotifications } from "../types";

/** Écran 12, section « Notifications » : ce qui prévient l'artiste, et comment. */
const notifications = usePreferencesNotifications();
const remplacer = useRemplacerPreferencesNotifications();

const CANAUX = [
  { cle: "email", libelle: "E-mail", suffixe: "par e-mail" },
  { cle: "telephone", libelle: "Téléphone", suffixe: "sur le téléphone" },
] as const;
const HEURES_CALMES_PAR_DEFAUT = { debut: "22:00", fin: "08:00" };

async function enregistrer(
  modif: (actuelles: PreferencesNotifications) => PreferencesNotifications,
  message: string,
): Promise<void> {
  const actuelles = notifications.data.value;
  if (actuelles === undefined) return;
  try {
    await remplacer.mutateAsync(modif(actuelles));
    annoncer(message);
  } catch (probleme) {
    annoncer(probleme instanceof ProblemeApi ? probleme.message : "L’enregistrement a échoué.");
  }
}

function basculer(
  evenement: EvenementNotifie,
  canal: "email" | "telephone",
  libelle: string,
): void {
  const etait = notifications.data.value?.evenements[evenement][canal] ?? false;
  void enregistrer(
    (actuelles) => ({
      ...actuelles,
      evenements: {
        ...actuelles.evenements,
        [evenement]: { ...actuelles.evenements[evenement], [canal]: !etait },
      },
    }),
    `${libelle} ${etait ? "désactivé" : "activé"}.`,
  );
}

function heuresCalmes(actives: boolean): void {
  void enregistrer(
    (actuelles) => ({ ...actuelles, heuresCalmes: actives ? HEURES_CALMES_PAR_DEFAUT : null }),
    `Heures calmes ${actives ? "activées" : "désactivées"}.`,
  );
}

function changerHeure(borne: "debut" | "fin", evenement: Event): void {
  const heure = (evenement.target as HTMLInputElement).value;
  if (heure === "") return;
  void enregistrer(
    (actuelles) => ({
      ...actuelles,
      heuresCalmes: { ...(actuelles.heuresCalmes ?? HEURES_CALMES_PAR_DEFAUT), [borne]: heure },
    }),
    borne === "debut"
      ? "Début des heures calmes enregistré."
      : "Fin des heures calmes enregistrée.",
  );
}

const classeHeure = "h-12 rounded-md border border-input bg-muted px-3.5 text-base text-foreground";
</script>

<template>
  <section
    id="notifications"
    aria-labelledby="titre-notifications"
    class="flex flex-col gap-5 rounded-[22px] border border-border bg-card p-5 sm:p-6"
  >
    <div>
      <h2 id="titre-notifications" class="m-0 text-xl font-extrabold">Notifications</h2>
      <p class="m-0 mt-1 text-sm text-muted-foreground">Choisis ce qui te prévient, et comment.</p>
    </div>
    <p v-if="notifications.isPending.value" class="m-0 text-muted-foreground">Chargement…</p>
    <p v-else-if="notifications.isError.value" role="alert" class="m-0 font-bold text-primary-text">
      Impossible de charger tes notifications.
    </p>
    <template v-else-if="notifications.data.value">
      <table class="w-full border-collapse text-left">
        <caption class="sr-only">
          Notifications par e-mail et sur le téléphone
        </caption>
        <thead>
          <tr class="text-xs text-muted-foreground">
            <th scope="col" class="pb-2 font-bold">Quand</th>
            <th
              v-for="canal in CANAUX"
              :key="canal.cle"
              scope="col"
              class="w-24 pb-2 text-center font-bold"
            >
              {{ canal.libelle }}
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          <tr v-for="evenement in EVENEMENTS" :key="evenement.cle">
            <th scope="row" class="py-3 pr-3 font-normal">
              <span class="block text-[15px] font-bold">{{ evenement.libelle }}</span>
              <span class="block text-xs text-muted-foreground">{{ evenement.detail }}</span>
            </th>
            <td v-for="canal in CANAUX" :key="canal.cle" class="text-center">
              <input
                type="checkbox"
                class="size-5 accent-primary"
                :aria-label="`${evenement.libelle}, ${canal.suffixe}`"
                :checked="notifications.data.value.evenements[evenement.cle][canal.cle]"
                @change="
                  basculer(evenement.cle, canal.cle, `${evenement.libelle}, ${canal.suffixe},`)
                "
              />
            </td>
          </tr>
        </tbody>
      </table>
      <div class="rounded-2xl border border-border">
        <Interrupteur
          id="heures-calmes"
          :model-value="notifications.data.value.heuresCalmes !== null"
          libelle="Heures calmes"
          detail="Aucune notification sur le téléphone pendant ces heures."
          @update:model-value="heuresCalmes"
        />
        <div
          v-if="notifications.data.value.heuresCalmes"
          class="flex flex-wrap items-end gap-3 border-t border-border p-3"
        >
          <label class="flex flex-col gap-1.5 text-sm font-bold">
            Début des heures calmes
            <input
              type="time"
              :class="classeHeure"
              :value="notifications.data.value.heuresCalmes.debut"
              @change="changerHeure('debut', $event)"
            />
          </label>
          <span aria-hidden="true" class="pb-3">→</span>
          <label class="flex flex-col gap-1.5 text-sm font-bold">
            Fin des heures calmes
            <input
              type="time"
              :class="classeHeure"
              :value="notifications.data.value.heuresCalmes.fin"
              @change="changerHeure('fin', $event)"
            />
          </label>
        </div>
      </div>
    </template>
  </section>
</template>
