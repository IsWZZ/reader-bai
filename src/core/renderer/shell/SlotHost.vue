<template>
  <component :is="view.component" v-if="view" :data-view-id="view.id" />
</template>

<script setup lang="ts">
import type { ShellView } from './types'

defineProps<{ view: ShellView | null }>()
</script>
