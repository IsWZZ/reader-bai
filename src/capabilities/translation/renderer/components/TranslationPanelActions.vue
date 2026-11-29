<template>
  <DropdownMenu v-if="settingsStore.enabledAiProfiles.length > 0">
    <DropdownMenuTrigger as-child>
      <Button
        variant="ghost"
        size="icon-sm"
        :aria-label="t('translation.moreActions')"
        :disabled="store.translation?.loading || settingsStore.saving"
      >
        <Ellipsis class="size-4" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-56">
      <DropdownMenuLabel>{{ t('translation.selectModel') }}</DropdownMenuLabel>
      <DropdownMenuItem
        v-for="profile in settingsStore.enabledAiProfiles"
        :key="profile.id"
        role="menuitemradio"
        :aria-checked="profile.id === activeProfileId"
        @select="handleProfileChange(profile.id)"
      >
        <Check v-if="profile.id === activeProfileId" class="size-4" />
        <span v-else class="size-4" aria-hidden="true" />
        <span class="truncate">{{ profileLabel(profile) }}</span>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Check, Ellipsis } from 'lucide-vue-next'
import { Button } from '@renderer/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { useSettingsStore } from '@renderer/store/settings'
import type { AiProfile } from '@renderer/types'
import { t } from '../lib/i18n'
import { useTranslationStore } from '../store/translation'

const store = useTranslationStore()
const settingsStore = useSettingsStore()

const activeProfileId = computed(() => settingsStore.activeAiProfile?.id ?? '')

const profileLabel = (profile: AiProfile): string =>
  profile.model || profile.baseUrl || t('common.untitledProfile')

const handleProfileChange = (id: string): void => {
  if (!id || id === activeProfileId.value) return
  void settingsStore.setActiveAiProfile(id)
}
</script>
