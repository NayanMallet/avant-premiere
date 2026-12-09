<script setup lang="ts">
withDefaults(defineProps<{ taille?: number }>(), { taille: 34 });
</script>

<template>
  <span class="flex items-center gap-2.5">
    <span
      aria-hidden="true"
      class="flex items-center justify-center rounded-[10px] bg-[linear-gradient(140deg,#FFC47E_0%,#F08A5D_55%,#9B6FD6_100%)]"
      :style="{ width: `${taille}px`, height: `${taille}px` }"
    >
      <svg
        :width="taille * 0.58"
        :height="taille * 0.58"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#1A1206"
        stroke-width="2.4"
        stroke-linecap="round"
      >
        <path d="M4 17h16" />
        <path d="M7.5 17a4.5 4.5 0 0 1 9 0" />
        <path d="M12 7v2.5M6.6 10.4l1.6 1.4M17.4 10.4l-1.6 1.4" />
      </svg>
    </span>
    <span class="text-xl font-extrabold tracking-[-0.03em]">avant-première</span>
  </span>
</template>
