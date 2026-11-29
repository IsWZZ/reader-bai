<template>
  <Dialog :open="open" @update:open="(value) => emit('update:open', value)">
    <DialogContent
      :aria-describedby="undefined"
      class="flex h-[520px] max-h-[85vh] w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
    >
      <DialogHeader class="border-b px-5 py-4 pr-12">
        <DialogTitle>{{ t('settings.title') }}</DialogTitle>
      </DialogHeader>

      <div class="flex min-h-0 flex-1">
        <nav class="w-40 shrink-0 border-r p-2">
          <Button
            v-for="item in sections"
            :key="item.id"
            type="button"
            variant="ghost"
            class="w-full justify-start px-2.5"
            :class="
              activeSection === item.id
                ? 'bg-accent text-accent-foreground'
                : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
            "
            @click="activeSection = item.id"
          >
            <component :is="item.icon" class="size-4" />
            {{ item.label }}
          </Button>
        </nav>

        <div class="min-w-0 flex-1 overflow-y-auto p-5">
          <section v-if="activeSection === 'basic'" class="space-y-6">
            <div class="space-y-4">
              <div>
                <h3 class="text-sm font-medium">{{ t('settings.basic.appearance.title') }}</h3>
              </div>
              <ToggleGroup
                type="single"
                :spacing="2"
                :model-value="settingsStore.theme"
                :disabled="settingsStore.saving"
                class="grid w-full grid-cols-2"
                @update:model-value="onThemeChange"
              >
                <ToggleGroupItem
                  v-for="option in themeOptions"
                  :key="option.value"
                  :value="option.value"
                  variant="outline"
                  class="h-14 flex-col gap-1 rounded-lg p-2 text-sm data-[state=on]:border-primary"
                >
                  <component :is="option.icon" class="size-4" />
                  {{ option.label }}
                </ToggleGroupItem>
              </ToggleGroup>
            </div>

            <div class="space-y-4 border-t pt-4">
              <div>
                <h3 class="text-sm font-medium">{{ t('settings.basic.language.title') }}</h3>
              </div>
              <ToggleGroup
                type="single"
                :spacing="2"
                :model-value="settingsStore.language"
                :disabled="settingsStore.saving"
                class="grid w-full grid-cols-2"
                :aria-label="t('settings.basic.language.label')"
                @update:model-value="onLanguageChange"
              >
                <ToggleGroupItem
                  v-for="option in languageOptions"
                  :key="option.code"
                  :value="option.code"
                  variant="outline"
                  :lang="option.code"
                  class="h-14 flex-col gap-1 rounded-lg p-2 text-sm data-[state=on]:border-primary"
                >
                  {{ option.label }}
                </ToggleGroupItem>
              </ToggleGroup>
            </div>

            <div class="space-y-2 border-t pt-4">
              <div>
                <h3 class="text-sm font-medium">{{ t('settings.basic.analysis.title') }}</h3>
                <p class="text-muted-foreground mt-1 text-xs">
                  {{ t('settings.basic.analysis.description') }}
                </p>
              </div>
              <Label
                for="auto-analyze-papers"
                class="flex items-start gap-2 text-xs leading-normal font-normal"
              >
                <Checkbox
                  id="auto-analyze-papers"
                  class="mt-0.5"
                  :model-value="settingsStore.autoAnalyze"
                  :disabled="settingsStore.saving"
                  @update:model-value="(value) => toggleAutoAnalyze(value === true)"
                />
                <span class="flex flex-col gap-0.5">
                  <span class="font-medium">{{ t('settings.basic.analysis.toggle') }}</span>
                  <span class="text-muted-foreground">
                    {{ t('settings.basic.analysis.hint') }}
                  </span>
                </span>
              </Label>
            </div>

            <div class="flex items-center gap-3">
              <span v-if="status === 'saved'" class="text-muted-foreground text-xs">
                {{ t('common.saved') }}
              </span>
              <span v-else-if="formError || settingsStore.error" class="text-destructive text-xs">
                {{ formError || settingsStore.error }}
              </span>
            </div>
          </section>

          <section v-else-if="activeSection === 'library'" class="space-y-6">
            <div class="space-y-4">
              <div>
                <h3 class="text-sm font-medium">{{ t('settings.library.title') }}</h3>
                <p class="text-muted-foreground mt-1 text-xs">
                  {{ t('settings.library.description') }}
                </p>
              </div>

              <div class="space-y-1.5">
                <Label for="library-directory" class="text-xs font-normal">
                  {{ t('settings.library.directoryLabel') }}
                </Label>
                <Input
                  id="library-directory"
                  :model-value="settingsStore.libraryDirectory"
                  readonly
                  class="font-mono text-xs"
                  :placeholder="t('common.loading')"
                />
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  :disabled="settingsStore.saving"
                  @click="chooseLibraryDirectory"
                >
                  {{ settingsStore.saving ? t('common.saving') : t('common.chooseFolder') }}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  :disabled="settingsStore.saving"
                  @click="resetLibraryDirectory"
                >
                  {{ t('common.resetDefault') }}
                </Button>
                <span v-if="status === 'saved'" class="text-muted-foreground text-xs">
                  {{ t('common.saved') }}
                </span>
                <span v-else-if="formError" class="text-destructive text-xs">{{ formError }}</span>
              </div>

              <p class="text-muted-foreground text-xs">
                {{ t('settings.library.removeNote') }}
              </p>
            </div>

            <div class="space-y-4 border-t pt-4">
              <div>
                <h3 class="text-sm font-medium">{{ t('settings.storage.title') }}</h3>
                <p class="text-muted-foreground mt-1 text-xs">
                  {{ t('settings.storage.description') }}
                </p>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  :disabled="clearingCache"
                  @click="clearCache"
                >
                  {{ clearingCache ? t('settings.storage.clearing') : t('settings.storage.clear') }}
                </Button>
                <span v-if="cacheStatus === 'cleared'" class="text-muted-foreground text-xs">
                  {{ t('settings.storage.cleared') }}
                </span>
                <span v-else-if="cacheError" class="text-destructive text-xs">{{
                  cacheError
                }}</span>
              </div>

              <p class="text-muted-foreground text-xs">
                {{ t('settings.storage.note') }}
              </p>
            </div>
          </section>

          <section v-else-if="activeSection === 'uninstall'" class="space-y-4">
            <h3 class="text-destructive text-sm font-medium">
              {{ t('settings.uninstall.title') }}
            </h3>

            <div class="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="destructive"
                size="sm"
                :disabled="uninstalling"
                @click="openUninstallConfirm"
              >
                {{
                  uninstalling ? t('settings.uninstall.working') : t('settings.uninstall.action')
                }}
              </Button>
              <span v-if="uninstallError" class="text-destructive text-xs">
                {{ uninstallError }}
              </span>
            </div>
          </section>

          <section v-else-if="activeSection === 'ai'" class="space-y-4">
            <AiProfilesSection />
          </section>
        </div>
      </div>
    </DialogContent>
  </Dialog>

  <AlertDialog :open="confirmUninstallOpen" @update:open="confirmUninstallOpen = $event">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{{ t('settings.uninstall.confirm.title') }}</AlertDialogTitle>
        <AlertDialogDescription>
          {{ t('settings.uninstall.confirm.description') }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{{ t('common.cancel') }}</AlertDialogCancel>
        <AlertDialogAction
          class="bg-destructive text-white hover:bg-destructive/90"
          @click="uninstallApp"
        >
          {{ t('settings.uninstall.confirm.action') }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { AppTheme } from '@renderer/types'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@renderer/components/ui/alert-dialog'
import { Button } from '@renderer/components/ui/button'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@renderer/components/ui/dialog'
import { Input } from '@renderer/components/ui/input'
import { Label } from '@renderer/components/ui/label'
import { ToggleGroup, ToggleGroupItem } from '@renderer/components/ui/toggle-group'
import AiProfilesSection from './AiProfilesSection.vue'
import { useSettingsStore } from '@renderer/store/settings'
import { availableLocales, t } from '@renderer/lib/i18n'
import { FolderOpen, Moon, SlidersHorizontal, Sparkles, Sun, Trash2 } from 'lucide-vue-next'

const props = defineProps<{ open: boolean; initialSection?: SectionId }>()
const emit = defineEmits<{ 'update:open': [value: boolean] }>()

const settingsStore = useSettingsStore()

type SectionId = 'basic' | 'ai' | 'library' | 'uninstall'
type IconComponent = typeof SlidersHorizontal

const sections = computed<{ id: SectionId; label: string; icon: IconComponent }[]>(() => [
  { id: 'basic', label: t('settings.section.basic'), icon: SlidersHorizontal },
  { id: 'library', label: t('settings.section.libraryStorage'), icon: FolderOpen },
  { id: 'ai', label: t('settings.section.ai'), icon: Sparkles },
  { id: 'uninstall', label: t('settings.section.uninstall'), icon: Trash2 }
])

const themeOptions = computed<{ value: AppTheme; label: string; icon: IconComponent }[]>(() => [
  { value: 'light', label: t('settings.basic.theme.light'), icon: Sun },
  { value: 'dark', label: t('settings.basic.theme.dark'), icon: Moon }
])

const languageOptions = availableLocales

const activeSection = ref<SectionId>('basic')
const confirmUninstallOpen = ref(false)

// 打开时跳到指定分区；调用方未指定时仍从基础设置开始
watch(
  () => [props.open, props.initialSection] as const,
  ([open]) => {
    if (open) activeSection.value = props.initialSection ?? 'basic'
    else confirmUninstallOpen.value = false
  },
  { immediate: true }
)
const status = ref<'idle' | 'saved'>('idle')
const formError = ref('')
const clearingCache = ref(false)
const cacheStatus = ref<'idle' | 'cleared'>('idle')
const cacheError = ref('')
const uninstalling = ref(false)
const uninstallError = ref('')

const onThemeChange = (value: unknown): void => {
  if (value === 'light' || value === 'dark') void settingsStore.setTheme(value)
}

const onLanguageChange = (value: unknown): void => {
  if (typeof value === 'string' && value) void settingsStore.setLanguage(value)
}

const resetCacheState = (): void => {
  cacheStatus.value = 'idle'
  cacheError.value = ''
}

const resetUninstallState = (): void => {
  uninstalling.value = false
  uninstallError.value = ''
}

watch(
  () => props.open,
  (open) => {
    if (!open) return
    settingsStore.clearError()
    resetCacheState()
    resetUninstallState()
  }
)

watch(activeSection, () => {
  status.value = 'idle'
  formError.value = ''
  resetCacheState()
  resetUninstallState()
})

const saveLibraryDirectory = async (directory: string): Promise<void> => {
  formError.value = ''
  const saved = await settingsStore.setLibraryDirectory(directory)
  if (!saved) {
    formError.value = settingsStore.error || t('settings.ai.error.saveFailed')
    return
  }
  status.value = 'saved'
}

const chooseLibraryDirectory = async (): Promise<void> => {
  formError.value = ''
  const api = window.api
  if (!api?.chooseDirectory) {
    formError.value = t('settings.library.error.pickerUnavailable')
    return
  }
  try {
    const directory = await api.chooseDirectory()
    if (directory) await saveLibraryDirectory(directory)
  } catch (e) {
    formError.value = e instanceof Error ? e.message : t('settings.library.error.pickerFailed')
  }
}

const resetLibraryDirectory = (): Promise<void> => saveLibraryDirectory('')

const toggleAutoAnalyze = async (enabled: boolean): Promise<void> => {
  formError.value = ''
  const saved = await settingsStore.setAutoAnalyze(enabled)
  if (!saved) {
    formError.value = settingsStore.error || t('settings.ai.error.saveFailed')
    return
  }
  status.value = 'saved'
}

const clearCache = async (): Promise<void> => {
  if (clearingCache.value) return
  cacheStatus.value = 'idle'
  cacheError.value = ''
  const api = window.api
  if (!api?.clearCache) {
    cacheError.value = t('settings.storage.error.unavailable')
    return
  }

  clearingCache.value = true
  try {
    await api.clearCache()
    cacheStatus.value = 'cleared'
  } catch (e) {
    cacheStatus.value = 'idle'
    cacheError.value = e instanceof Error ? e.message : t('settings.storage.error.failed')
  } finally {
    clearingCache.value = false
  }
}

const openUninstallConfirm = (): void => {
  uninstallError.value = ''
  if (!window.api?.uninstallApp) {
    uninstallError.value = t('settings.uninstall.error.unavailable')
    return
  }
  confirmUninstallOpen.value = true
}

const uninstallApp = async (): Promise<void> => {
  if (uninstalling.value) return
  uninstallError.value = ''
  confirmUninstallOpen.value = false
  const api = window.api
  if (!api?.uninstallApp) {
    uninstallError.value = t('settings.uninstall.error.unavailable')
    return
  }

  uninstalling.value = true
  try {
    await api.uninstallApp()
    // 清除成功后主进程会退出应用，按钮保持禁用
  } catch (e) {
    uninstalling.value = false
    uninstallError.value = e instanceof Error ? e.message : t('settings.uninstall.error.failed')
  }
}
</script>
