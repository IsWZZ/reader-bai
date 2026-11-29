<template>
  <TooltipProvider>
    <div
      class="flex flex-col items-center w-12 shrink-0 bg-background border rounded-lg py-2 gap-2 overflow-y-auto"
    >
      <Tooltip v-for="item in activities" :key="item.id">
        <TooltipTrigger as-child>
          <Button
            variant="ghost"
            size="icon-sm"
            :aria-label="t(item.labelKey)"
            :aria-pressed="shell.isViewActive(item.slot, item.viewId)"
            :class="[
              'rounded-lg transition-colors',
              shell.isViewActive(item.slot, item.viewId) ? 'bg-accent text-accent-foreground' : ''
            ]"
            @click="activate(item)"
          >
            <component :is="item.icon" class="size-5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="right">{{ t(item.titleKey ?? item.labelKey) }}</TooltipContent>
      </Tooltip>

      <div class="flex-1" />

      <Tooltip>
        <TooltipTrigger as-child>
          <Button
            variant="ghost"
            size="icon-sm"
            :aria-label="t('activity.settings')"
            :aria-pressed="shell.settingsOpen"
            :class="[
              'rounded-lg transition-colors',
              shell.settingsOpen ? 'bg-accent text-accent-foreground' : ''
            ]"
            @click="shell.openSettings('basic')"
          >
            <Settings class="size-5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="right">{{ t('activity.settings') }}</TooltipContent>
      </Tooltip>
    </div>
  </TooltipProvider>
</template>

<script setup lang="ts">
import { Button } from '@renderer/components/ui/button'
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider
} from '@renderer/components/ui/tooltip'
import { t } from '@renderer/lib/i18n'
import { Settings } from 'lucide-vue-next'
import { useShellStore, useShellService } from './useShell'
import type { ShellActivity } from './types'

defineProps<{ activities: ShellActivity[] }>()

const shell = useShellStore()
const service = useShellService()

const activate = (item: ShellActivity): void => {
  void item.activate(service)
}
</script>
