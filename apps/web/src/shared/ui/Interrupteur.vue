<script setup lang="ts">
/**
 * Un interrupteur de la maquette (role="switch") : libellé et détail à
 * gauche, bascule à droite. Le libellé nomme le bouton, le détail le décrit.
 */
const props = defineProps<{ id: string; libelle: string; detail?: string }>();
const actif = defineModel<boolean>({ required: true });
</script>

<template>
  <div class="flex min-h-14 items-center gap-3 py-1 pr-1 pl-3">
    <span class="flex min-w-0 flex-auto flex-col">
      <span :id="`${props.id}-libelle`" class="text-[15px] leading-5 font-bold">{{ libelle }}</span>
      <span
        v-if="detail"
        :id="`${props.id}-detail`"
        class="text-xs leading-4 text-muted-foreground"
      >
        {{ detail }}
      </span>
    </span>
    <button
      :id="id"
      type="button"
      role="switch"
      :aria-checked="actif"
      :aria-labelledby="`${props.id}-libelle`"
      :aria-describedby="detail ? `${props.id}-detail` : undefined"
      class="relative h-[30px] w-[50px] shrink-0 rounded-[15px] transition-colors"
      :class="actif ? 'bg-primary' : 'bg-muted-2'"
      @click="actif = !actif"
    >
      <span
        aria-hidden="true"
        class="absolute top-[3px] left-[3px] size-6 rounded-full bg-white shadow transition-transform"
        :class="actif ? 'translate-x-5' : ''"
      />
    </button>
  </div>
</template>
