<script setup lang="ts">
import { computed } from "vue";

import { CompleterInfos } from "@/features/sons";

const props = defineProps<{ sons?: string | undefined }>();

const sonIds = computed(() => (props.sons ?? "").split(",").filter((id) => id !== ""));
</script>

<template>
  <CompleterInfos :son-ids="sonIds" />
</template>
