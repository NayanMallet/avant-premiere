import { reactive, ref } from "vue";

import { ProblemeApi } from "@/shared/api/probleme";

import type { Ref, UnwrapNestedRefs } from "vue";
import type { z } from "zod";

export interface Formulaire<Schema extends z.ZodObject> {
  readonly valeurs: UnwrapNestedRefs<z.input<Schema>>;
  readonly erreurs: Ref<Partial<Record<keyof z.input<Schema> & string, string>>>;
  /** Message qui ne vise aucun champ (identifiants refusés, réseau…). */
  readonly erreurGenerale: Ref<string | undefined>;
  /** Valide les valeurs : les données propres, ou undefined et les erreurs posées. */
  valider(): z.output<Schema> | undefined;
  /**
   * Place les erreurs renvoyées par l'API sur les champs (pointeurs JSON) ou en
   * message général. `renommer` traduit un champ du contrat en champ du formulaire.
   */
  appliquerProbleme(erreur: unknown, renommer?: Readonly<Record<string, string>>): void;
  reinitialiserErreurs(): void;
}

/**
 * Petit état de formulaire validé par zod. vee-validate 4 ne prend pas encore
 * zod 4 en charge (ADR 0010) : ce composable en reprend le strict nécessaire.
 */
export function useFormulaire<Schema extends z.ZodObject>(
  schema: Schema,
  initiales: z.input<Schema>,
): Formulaire<Schema> {
  const valeurs = reactive({ ...initiales });
  const erreurs = ref<Partial<Record<string, string>>>({});
  const erreurGenerale = ref<string>();

  function reinitialiserErreurs(): void {
    erreurs.value = {};
    erreurGenerale.value = undefined;
  }

  function valider(): z.output<Schema> | undefined {
    reinitialiserErreurs();
    const resultat = schema.safeParse(valeurs);
    if (resultat.success) return resultat.data;
    const parChamp: Record<string, string> = {};
    for (const probleme of resultat.error.issues) {
      const champ = String(probleme.path[0] ?? "");
      parChamp[champ] ??= probleme.message;
    }
    erreurs.value = parChamp;
    return undefined;
  }

  function appliquerProbleme(
    erreur: unknown,
    renommer: Readonly<Record<string, string>> = {},
  ): void {
    const probleme =
      erreur instanceof ProblemeApi ? erreur : ProblemeApi.depuisReponse(undefined, 0);
    const connus = Object.entries(probleme.champs)
      .map(([champ, message]) => [renommer[champ] ?? champ, message] as const)
      .filter(([champ]) => champ in valeurs);
    if (connus.length > 0) {
      erreurs.value = Object.fromEntries(connus);
      return;
    }
    erreurGenerale.value = probleme.message;
  }

  return {
    valeurs,
    erreurs,
    erreurGenerale,
    valider,
    appliquerProbleme,
    reinitialiserErreurs,
  };
}
