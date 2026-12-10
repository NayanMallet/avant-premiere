<script setup lang="ts">
import { useRouter } from "vue-router";

import { EditionSon } from "@/features/sons";

defineProps<{ id: string }>();
const routeur = useRouter();
</script>

<template>
  <EditionSon :id="id" @supprime="routeur.push('/sons')" />
</template>
