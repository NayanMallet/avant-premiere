<script setup lang="ts">
import { Label } from "./label";

/** Attributs à poser sur le contrôle pour le relier à son étiquette et à son message. */
export interface AttributsControle {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby": string;
}

/**
 * Un champ de formulaire accessible : étiquette reliée, message d'aide ou
 * d'erreur annoncé par aria-describedby. Le contrôle est passé en slot et
 * reçoit les attributs à poser.
 */
const props = defineProps<{
  id: string;
  etiquette: string;
  aide?: string;
  erreur?: string | undefined;
}>();

defineSlots<{
  etiquette?: () => unknown;
  default: (portee: { attributs: AttributsControle }) => unknown;
}>();

const idMessage = `${props.id}-message`;
</script>

<template>
  <div>
    <slot name="etiquette">
      <Label :for="id">{{ etiquette }}</Label>
    </slot>
    <slot
      :attributs="{ id, 'aria-invalid': erreur !== undefined, 'aria-describedby': idMessage }"
    />
    <p
      :id="idMessage"
      class="mt-1.5 text-xs leading-4"
      :class="erreur === undefined ? 'text-muted-foreground' : 'text-primary-text'"
    >
      {{ erreur ?? aide ?? "" }}
    </p>
  </div>
</template>
