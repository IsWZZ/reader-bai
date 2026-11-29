<template>
  <section class="space-y-4">
    <div v-if="!hideHeader">
      <h3 class="text-sm font-medium">{{ t('settings.ai.title') }}</h3>
      <p class="text-muted-foreground mt-1 text-xs">
        {{ t('settings.ai.description') }}
      </p>
    </div>

    <p v-if="settingsStore.settings.keyStorage === 'plaintext'" class="text-destructive text-xs">
      {{ t('settings.ai.plaintextWarning') }}
    </p>

    <ul v-if="profiles.length > 0" class="divide-y rounded-md border">
      <li
        v-for="profile in profiles"
        :key="profile.id"
        class="flex items-center gap-2 px-3 py-2"
        :class="profile.enabled ? '' : 'opacity-60'"
      >
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm">{{ aiProfileLabel(profile) }}</p>
          <p class="text-muted-foreground truncate text-xs">
            {{ profile.baseUrl || t('settings.ai.noBaseUrl') }}
          </p>
        </div>
        <Badge v-if="!profile.enabled" variant="secondary" class="text-[10px]">
          {{ t('settings.ai.disabled') }}
        </Badge>
        <Badge v-else-if="profile.id === activeProfile?.id" class="text-[10px]">
          {{ t('settings.ai.inUse') }}
        </Badge>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          :disabled="settingsStore.saving"
          @click="startEdit(profile)"
        >
          {{ t('common.edit') }}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          :disabled="settingsStore.saving"
          @click="toggleProfileEnabled(profile)"
        >
          {{ profile.enabled ? t('settings.ai.disable') : t('settings.ai.enable') }}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          :disabled="settingsStore.saving"
          @click="removeProfile(profile)"
        >
          {{ t('common.delete') }}
        </Button>
      </li>
    </ul>

    <div v-if="!editing" class="flex items-center gap-3">
      <Button type="button" variant="outline" size="sm" @click="startCreate">
        {{ t('settings.ai.add') }}
      </Button>
      <span v-if="status === 'saved'" class="text-muted-foreground text-xs">
        {{ t('common.saved') }}
      </span>
      <span v-else-if="formError" class="text-destructive text-xs">{{ formError }}</span>
    </div>

    <form v-else class="space-y-4 rounded-lg border p-3" @submit.prevent="saveProfile">
      <div class="flex items-center justify-between">
        <h4 class="text-sm font-medium">
          {{ editingIsNew ? t('settings.ai.add') : t('settings.ai.editTitle') }}
        </h4>
        <Button type="button" variant="ghost" size="sm" @click="cancelEdit">
          {{ t('common.cancel') }}
        </Button>
      </div>

      <div class="space-y-1.5">
        <span id="ai-provider-label" class="text-xs font-medium">
          {{ t('settings.ai.form.provider') }}
        </span>
        <ToggleGroup
          type="single"
          :spacing="2"
          :model-value="provider"
          class="grid w-full grid-cols-2"
          aria-labelledby="ai-provider-label"
          @update:model-value="onProviderChange"
        >
          <ToggleGroupItem
            v-for="option in providerOptions"
            :key="option.value"
            :value="option.value"
            variant="outline"
            class="py-2 data-[state=on]:border-primary"
          >
            {{ option.label }}
          </ToggleGroupItem>
        </ToggleGroup>
        <p class="text-muted-foreground text-xs">
          {{ t('settings.ai.form.providerHint') }}
        </p>
      </div>

      <div class="space-y-1.5">
        <Label for="ai-base-url" class="text-xs font-normal">
          {{ t('settings.ai.form.baseUrl') }}
        </Label>
        <Input
          id="ai-base-url"
          v-model="baseUrl"
          :placeholder="baseUrlPlaceholder"
          autocomplete="off"
          spellcheck="false"
        />
      </div>

      <div class="space-y-1.5">
        <Label for="ai-model" class="text-xs font-normal">
          {{ t('settings.ai.form.model') }}
        </Label>
        <Input
          id="ai-model"
          v-model="model"
          :placeholder="modelPlaceholder"
          autocomplete="off"
          spellcheck="false"
        />
        <p class="text-muted-foreground text-xs">
          {{ t('settings.ai.form.modelHint') }}
        </p>
      </div>

      <div class="space-y-1.5">
        <Label for="ai-api-key" class="text-xs font-normal">
          {{ t('settings.ai.form.apiKey') }}
        </Label>
        <div class="relative">
          <Input
            id="ai-api-key"
            v-model="apiKey"
            :type="showKey ? 'text' : 'password'"
            class="pr-9"
            :placeholder="editingProfileHasKey ? t('settings.ai.form.keepKey') : 'sk-...'"
            autocomplete="off"
            spellcheck="false"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            class="text-muted-foreground absolute inset-y-0 right-0 my-auto"
            :aria-label="showKey ? t('settings.ai.form.hideKey') : t('settings.ai.form.showKey')"
            @click="showKey = !showKey"
          >
            <EyeOff v-if="showKey" class="size-4" />
            <Eye v-else class="size-4" />
          </Button>
        </div>
        <p class="text-muted-foreground text-xs">
          <template v-if="editingProfileHasKey">
            {{ t('settings.ai.form.keySaved') }}
          </template>
          <template v-else>
            {{ t('settings.ai.form.keyNew') }}
          </template>
        </p>
      </div>

      <div class="flex items-center gap-3">
        <Button type="button" size="sm" :disabled="settingsStore.saving" @click="saveProfile">
          {{ settingsStore.saving ? t('common.saving') : t('common.save') }}
        </Button>
        <span v-if="status === 'saved'" class="text-muted-foreground text-xs">
          {{ t('common.saved') }}
        </span>
        <span v-else-if="formError" class="text-destructive text-xs">{{ formError }}</span>
      </div>
    </form>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { AiProfile, AiProfilePatch, AiProvider } from '@renderer/types'
import { Badge } from '@renderer/components/ui/badge'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import { Label } from '@renderer/components/ui/label'
import { ToggleGroup, ToggleGroupItem } from '@renderer/components/ui/toggle-group'
import { useSettingsStore } from '@renderer/store/settings'
import { aiProfileLabel } from '@renderer/lib/ai'
import { t } from '@renderer/lib/i18n'
import { Eye, EyeOff } from 'lucide-vue-next'

const props = defineProps<{ hideHeader?: boolean }>()

const settingsStore = useSettingsStore()
const hideHeader = computed(() => props.hideHeader === true)

const providerOptions = computed<{ value: AiProvider; label: string }[]>(() => [
  { value: 'openai', label: t('settings.ai.provider.openai') },
  { value: 'anthropic', label: t('settings.ai.provider.anthropic') }
])

const DEFAULT_AI_MODEL = 'deepseek-flash'
const defaultBaseUrl = (value: AiProvider): string =>
  value === 'anthropic' ? 'https://api.deepseek.com/anthropic' : 'https://api.deepseek.com'

const baseUrlPlaceholder = computed(() => defaultBaseUrl(provider.value))
const modelPlaceholder = computed(() => DEFAULT_AI_MODEL)

const profiles = computed(() => settingsStore.aiProfiles)
const activeProfile = computed(() => settingsStore.activeAiProfile)

// 默认只展示已保存的配置，点「新增模型」或「编辑」才展开表单
const editingId = ref<string | null>(null)
const editingIsNew = ref(true)
const provider = ref<AiProvider>('openai')
const baseUrl = ref('')
const apiKey = ref('')
const model = ref('')
const showKey = ref(false)
const status = ref<'idle' | 'saved'>('idle')
const formError = ref('')

const editing = computed(() => editingId.value !== null)
const editingProfileHasKey = computed(() =>
  editingId.value === null
    ? false
    : Boolean(profiles.value.find((profile) => profile.id === editingId.value)?.hasApiKey)
)

const createId = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

const resetForm = (): void => {
  editingId.value = null
  provider.value = 'openai'
  baseUrl.value = ''
  apiKey.value = ''
  model.value = ''
  showKey.value = false
  status.value = 'idle'
  formError.value = ''
}

const startCreate = (): void => {
  resetForm()
  editingId.value = createId()
  editingIsNew.value = true
  baseUrl.value = defaultBaseUrl(provider.value)
  model.value = DEFAULT_AI_MODEL
}

const onProviderChange = (value: unknown): void => {
  if (value === 'openai' || value === 'anthropic') selectProvider(value)
}

const selectProvider = (value: AiProvider): void => {
  // 新增配置时跟随接口类型切换 DeepSeek 默认地址；用户填过的自定义地址不覆盖
  if (editingIsNew.value) {
    const previous = defaultBaseUrl(provider.value)
    if (!baseUrl.value.trim() || baseUrl.value === previous) {
      baseUrl.value = defaultBaseUrl(value)
    }
    if (!model.value.trim()) model.value = DEFAULT_AI_MODEL
  }
  provider.value = value
}

const startEdit = (profile: AiProfile): void => {
  resetForm()
  editingId.value = profile.id
  editingIsNew.value = false
  provider.value = profile.provider
  baseUrl.value = profile.baseUrl
  // 渲染进程拿不到已保存的 Key，编辑时始终留空
  apiKey.value = ''
  model.value = profile.model
}

const cancelEdit = (): void => {
  resetForm()
}

const isLoopbackHost = (hostname: string): boolean =>
  hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'

// 与主进程策略保持一致：HTTPS，或指向本机服务的 http
const normalizeBaseUrl = (value: string): string | null => {
  const trimmed = value.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'https:') return trimmed.replace(/\/+$/, '')
    if (parsed.protocol === 'http:' && isLoopbackHost(parsed.hostname)) {
      return trimmed.replace(/\/+$/, '')
    }
    return null
  } catch {
    return null
  }
}

/** 把当前作用域的列表转成补丁能接受的形式；未改动的配置不带 Key */
const toPatches = (list: AiProfile[]): AiProfilePatch[] =>
  list.map((item) => ({
    id: item.id,
    provider: item.provider,
    baseUrl: item.baseUrl,
    model: item.model,
    enabled: item.enabled
  }))

const saveProfiles = (
  next: AiProfilePatch[],
  currentActiveId: string | undefined
): Promise<boolean> => {
  const enabled = next.filter((profile) => profile.enabled)
  const nextActiveId = enabled.some((profile) => profile.id === currentActiveId)
    ? currentActiveId
    : (enabled[0]?.id ?? '')
  return settingsStore.saveAiProfiles(next, nextActiveId)
}

const saveProfile = async (): Promise<void> => {
  formError.value = ''
  const id = editingId.value
  if (!id) return

  const normalized = normalizeBaseUrl(baseUrl.value)
  if (normalized === null) {
    formError.value = t('settings.ai.error.baseUrl')
    return
  }
  const trimmedModel = model.value.trim()
  if (!trimmedModel) {
    formError.value = t('settings.ai.error.modelRequired')
    return
  }

  const typedKey = apiKey.value.trim()
  if (editingIsNew.value && !typedKey) {
    formError.value = t('settings.ai.error.keyRequired')
    return
  }

  // 未重新填写 Key 的配置不带 apiKey，主进程会保留原有 Key
  const next = toPatches(profiles.value)
  const entry: AiProfilePatch = {
    id,
    provider: provider.value,
    baseUrl: normalized,
    model: trimmedModel,
    // 编辑禁用配置时保持禁用；新增配置默认启用
    enabled: editingIsNew.value
      ? true
      : (profiles.value.find((profile) => profile.id === id)?.enabled ?? false)
  }
  if (typedKey) entry.apiKey = typedKey
  const index = next.findIndex((profile) => profile.id === id)
  if (index >= 0) {
    next[index] = entry
  } else {
    next.push(entry)
  }

  const saved = await saveProfiles(next, activeProfile.value?.id)
  if (!saved) {
    formError.value = settingsStore.error || t('settings.ai.error.saveFailed')
    return
  }
  resetForm()
  status.value = 'saved'
}

const removeProfile = async (profile: AiProfile): Promise<void> => {
  formError.value = ''
  const next = toPatches(profiles.value.filter((item) => item.id !== profile.id))
  const saved = await saveProfiles(next, activeProfile.value?.id)
  if (!saved) {
    formError.value = settingsStore.error || t('settings.ai.error.deleteFailed')
    return
  }
  if (editingId.value === profile.id) resetForm()
  status.value = 'saved'
}

const toggleProfileEnabled = async (profile: AiProfile): Promise<void> => {
  formError.value = ''
  const next = toPatches(profiles.value).map((item) => ({
    ...item,
    enabled: item.id === profile.id ? !item.enabled : item.enabled
  }))
  const saved = await saveProfiles(next, activeProfile.value?.id)
  if (!saved) {
    formError.value = settingsStore.error || t('settings.ai.error.saveFailed')
    return
  }
  status.value = 'saved'
}
</script>
