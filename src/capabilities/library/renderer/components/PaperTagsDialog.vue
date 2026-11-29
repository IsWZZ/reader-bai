<template>
  <Dialog :open="open" @update:open="emit('update:open', $event)">
    <DialogContent class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{{ t('library.tags.title') }}</DialogTitle>
      </DialogHeader>

      <div class="space-y-3 text-sm">
        <div class="flex gap-2">
          <Input
            id="paper-tags-input"
            v-model="draft"
            :aria-label="t('library.tags.add')"
            :placeholder="t('library.tags.placeholder')"
            :disabled="tags.length >= MAX_PAPER_TAGS"
            @keydown.enter="onEnter"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            class="shrink-0"
            :disabled="!canAdd"
            @click="addTag"
          >
            {{ t('library.tags.add') }}
          </Button>
        </div>
        <p class="text-muted-foreground text-xs">
          {{ t('library.tags.hint', { max: MAX_PAPER_TAGS, length: MAX_TAG_LENGTH }) }}
        </p>

        <div class="space-y-1.5">
          <p class="text-muted-foreground text-xs font-medium">{{ t('library.tags.pick') }}</p>
          <div
            v-if="availableTags.length > 0"
            class="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto p-0.5"
          >
            <button
              v-for="tag in availableTags"
              :key="tag"
              type="button"
              class="inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium transition-opacity"
              :class="[
                tagColorClass(tag),
                isSelected(tag) ? 'ring-2 ring-foreground/20' : 'opacity-60 hover:opacity-100'
              ]"
              :aria-pressed="isSelected(tag)"
              :disabled="!isSelected(tag) && tags.length >= MAX_PAPER_TAGS"
              @click="toggleTag(tag)"
            >
              <Check v-if="isSelected(tag)" class="size-3 shrink-0" />
              <span class="truncate">{{ tag }}</span>
            </button>
          </div>
          <p v-else class="text-muted-foreground text-xs">{{ t('library.tags.empty') }}</p>
        </div>

        <p v-if="saveError" class="text-destructive text-xs">{{ saveError }}</p>
      </div>

      <div class="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" @click="emit('update:open', false)">
          {{ t('common.cancel') }}
        </Button>
        <Button type="button" size="sm" :disabled="saving" @click="submit">
          <Loader2 v-if="saving" class="size-4 animate-spin" />
          {{ saving ? t('common.saving') : t('common.save') }}
        </Button>
      </div>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Check, Loader2 } from 'lucide-vue-next'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@renderer/components/ui/dialog'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import { t } from '../lib/i18n'
import { MAX_PAPER_TAGS, MAX_TAG_LENGTH, normalizeTags } from '../../shared/tags'
import { tagColorClass } from '../lib/tag-colors'
import type { Paper } from '@renderer/types'

const props = withDefaults(
  defineProps<{
    paper: Paper | null
    open: boolean
    /** 论文库中已用过的标签，供用户直接勾选 */
    availableTags?: string[]
    saving?: boolean
    saveError?: string | null
  }>(),
  { availableTags: () => [] }
)

const emit = defineEmits<{
  'update:open': [value: boolean]
  save: [paper: Paper, tags: string[]]
}>()

const tags = ref<string[]>([])
const draft = ref('')
// 本次新建的标签：保存前也要出现在可选列表里
const createdTags = ref<string[]>([])

watch(
  () => props.open,
  (open) => {
    if (!open) return
    tags.value = normalizeTags(props.paper?.tags ?? [])
    createdTags.value = []
    draft.value = ''
  },
  { immediate: true }
)

// 去重但不受「每篇论文最多 N 个标签」的限制，避免已有标签被截断
const uniqueTags = (items: string[]): string[] => {
  const seen = new Map<string, string>()
  for (const item of items) {
    const key = item.toLowerCase()
    if (!seen.has(key)) seen.set(key, item)
  }
  return [...seen.values()]
}

// 可选列表包含：论文库已有标签 + 本次新建的标签 + 当前已选标签
const availableTags = computed(() =>
  uniqueTags([...props.availableTags, ...createdTags.value, ...tags.value]).sort((a, b) =>
    a.localeCompare(b)
  )
)

const selectedKeys = computed(() => new Set(tags.value.map((tag) => tag.toLowerCase())))

const isSelected = (tag: string): boolean => selectedKeys.value.has(tag.toLowerCase())

const canAdd = computed(() => draft.value.trim().length > 0 && tags.value.length < MAX_PAPER_TAGS)

const toggleTag = (tag: string): void => {
  const key = tag.toLowerCase()
  if (selectedKeys.value.has(key)) {
    tags.value = tags.value.filter((item) => item.toLowerCase() !== key)
    return
  }
  if (tags.value.length < MAX_PAPER_TAGS) tags.value = normalizeTags([...tags.value, tag])
}

const addTag = (): void => {
  if (!canAdd.value) return
  const typed = draft.value.trim()
  // 输入已存在的标签时沿用原有大小写，不重复创建
  const existing = availableTags.value.find((tag) => tag.toLowerCase() === typed.toLowerCase())
  const tag = existing ?? typed
  if (!isSelected(tag) && tags.value.length < MAX_PAPER_TAGS) {
    tags.value = normalizeTags([...tags.value, tag])
    if (!existing) createdTags.value = normalizeTags([...createdTags.value, tag])
  }
  draft.value = ''
}

const isComposingEvent = (event: KeyboardEvent): boolean =>
  event.isComposing || event.keyCode === 229

const onEnter = (event: KeyboardEvent): void => {
  // 中文输入法组词中的 Enter 只确认候选词，不能当成添加标签
  if (isComposingEvent(event)) return
  event.preventDefault()
  addTag()
}

const submit = (): void => {
  if (!props.paper || props.saving) return
  emit('save', props.paper, [...tags.value])
}
</script>
