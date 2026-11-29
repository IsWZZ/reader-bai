<template>
  <div
    ref="rootRef"
    class="flex rounded-lg border"
    :class="expanded ? 'min-w-0 flex-1' : ''"
    :style="expanded ? undefined : { width: width + 'px' }"
  >
    <SidebarProvider :default-open="true">
      <Sidebar collapsible="none" class="w-full h-full">
        <SidebarContent>
          <!-- 头部：检索框在整行居中，占 60%；操作按钮靠右 -->
          <SidebarHeader class="border-b px-4 py-1">
            <div class="grid grid-cols-[1fr_60%_1fr] items-center gap-2">
              <div aria-hidden="true" />
              <div class="relative min-w-0">
                <Search
                  class="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  v-model="searchQuery"
                  class="h-7 pr-7 pl-7 text-xs"
                  :aria-label="t('library.searchPlaceholder')"
                  :placeholder="t('library.searchPlaceholder')"
                  @keydown.esc="clearSearch"
                />
                <Button
                  v-if="searchQuery"
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  class="absolute right-0.5 top-1/2 -translate-y-1/2 rounded-sm"
                  :aria-label="t('library.clearSearch')"
                  @click="clearSearch"
                >
                  <X class="size-3.5" />
                </Button>
              </div>
              <div class="flex shrink-0 items-center justify-end">
                <Tooltip>
                  <TooltipTrigger as-child>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      class="rounded-lg"
                      :aria-label="t('library.newSpace')"
                      @click="startCreateSpace"
                    >
                      <FolderPlus class="size-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">{{ t('library.newSpace') }}</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger as-child>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      class="rounded-lg"
                      :aria-label="t('library.importPaper')"
                      @click="importPaper()"
                    >
                      <Plus class="size-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">{{ t('library.importPaper') }}</TooltipContent>
                </Tooltip>
              </div>
            </div>
          </SidebarHeader>

          <div class="flex-1 overflow-y-auto">
            <!-- 新建空间 -->
            <div v-if="creatingSpace" class="flex items-center gap-2 px-3 py-1.5">
              <FolderPlus class="size-4 shrink-0 text-muted-foreground" />
              <Input
                v-model="newSpaceName"
                data-inline-input
                class="h-7 px-2 text-sm"
                :placeholder="t('library.spaceNamePlaceholder')"
                @keydown.enter="onInlineEnter($event, confirmCreateSpace)"
                @keydown.esc="onInlineEscape($event, cancelCreateSpace)"
                @blur="confirmCreateSpace"
              />
            </div>

            <!-- 空状态 -->
            <div
              v-if="loaded && !hasAnyItem && !creatingSpace"
              class="flex flex-col items-center justify-center h-full text-center p-6"
            >
              <LibraryBig class="size-12 text-muted-foreground/40 mb-3" />
              <p class="text-sm text-muted-foreground">{{ t('library.empty') }}</p>
              <p class="text-xs text-muted-foreground/70 mt-1">{{ t('library.emptyHint') }}</p>
            </div>

            <!-- 检索无结果 -->
            <div
              v-if="loaded && hasAnyItem && isSearching && groups.length === 0"
              class="flex flex-col items-center justify-center p-6 text-center"
            >
              <SearchX class="size-10 text-muted-foreground/40 mb-3" />
              <p class="text-sm text-muted-foreground">
                {{ t('library.searchNoResults', { query: searchQueryText }) }}
              </p>
            </div>

            <!-- 空间与论文 -->
            <SidebarGroup
              v-for="group in groups"
              :key="group.key"
              class="py-1 rounded-md transition-colors"
              :class="dragOverGroupKey === group.key ? 'bg-accent/50 ring-1 ring-primary/30' : ''"
              @dragover="onGroupDragOver($event, group)"
              @dragleave="onGroupDragLeave($event, group)"
              @drop="onGroupDrop($event, group)"
            >
              <!-- 空间标题行 -->
              <div
                class="group/space flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent/60"
              >
                <template v-if="group.space && renamingSpaceId === group.space.id">
                  <Folder class="size-3.5 shrink-0" />
                  <Input
                    v-model="spaceNameDraft"
                    data-inline-input
                    class="h-6 min-w-0 flex-1 px-1.5 text-xs"
                    @keydown.enter="onInlineEnter($event, confirmRenameSpace)"
                    @keydown.esc="onInlineEscape($event, cancelRenameSpace)"
                    @blur="confirmRenameSpace"
                  />
                </template>
                <template v-else>
                  <Button
                    type="button"
                    variant="ghost"
                    class="h-auto min-w-0 flex-1 justify-start gap-1.5 px-0 py-0 text-left font-normal hover:bg-transparent"
                    @click="toggleGroup(group.key)"
                  >
                    <ChevronDown
                      class="size-3.5 shrink-0 transition-transform"
                      :class="isCollapsed(group.key) ? '-rotate-90' : ''"
                    />
                    <Folder class="size-3.5 shrink-0" />
                    <span class="truncate">{{ group.name }}</span>
                    <span class="ml-auto shrink-0 pr-1 text-[10px] tabular-nums opacity-60">
                      {{ group.papers.length }}
                    </span>
                  </Button>
                  <!-- 导入论文到该空间 -->
                  <Tooltip v-if="group.space">
                    <TooltipTrigger as-child>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        class="text-muted-foreground shrink-0"
                        :aria-label="t('library.importTo', { name: group.name })"
                        @click.stop="importPaper(group.space.id)"
                      >
                        <FilePlus class="size-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="right">{{ t('library.import') }}</TooltipContent>
                  </Tooltip>
                  <DropdownMenu v-if="group.space">
                    <DropdownMenuTrigger as-child>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        class="shrink-0 opacity-0 focus-visible:opacity-100 group-hover/space:opacity-100 data-[state=open]:opacity-100"
                        :aria-label="t('library.spaceActions', { name: group.name })"
                        @click.stop
                      >
                        <MoreHorizontal class="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent side="right" align="start">
                      <DropdownMenuItem @select="startRenameSpace(group.space)">
                        <Pencil class="size-4" />
                        {{ t('library.renameSpace') }}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        class="text-destructive focus:text-destructive"
                        @select="deleteSpace(group.space)"
                      >
                        <Trash2 class="size-4" />
                        {{ t('library.deleteSpace') }}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </template>
              </div>

              <!-- 空间内的论文 -->
              <SidebarGroupContent v-show="!isCollapsed(group.key)">
                <SidebarMenu>
                  <SidebarMenuItem v-for="paper in group.papers" :key="paper.id">
                    <div
                      v-if="renamingPaperId === paper.id"
                      class="flex h-8 items-center gap-2 px-2"
                    >
                      <FileText class="size-4 shrink-0" />
                      <Input
                        v-model="paperTitleDraft"
                        data-inline-input
                        class="h-6 min-w-0 flex-1 px-1.5 text-sm"
                        @keydown.enter="onInlineEnter($event, confirmRenamePaper)"
                        @keydown.esc="onInlineEscape($event, cancelRenamePaper)"
                        @blur="confirmRenamePaper"
                      />
                    </div>
                    <template v-else>
                      <SidebarMenuButton
                        :is-active="paper.id === currentPaperId"
                        draggable="true"
                        class="h-auto min-h-8 items-start py-1.5 pr-14!"
                        :class="draggingPaperId === paper.id ? 'opacity-50' : ''"
                        @click="selectPaper(paper)"
                        @dblclick="startRenamePaper(paper)"
                        @dragstart="onPaperDragStart($event, paper)"
                        @dragend="onDragEnd"
                      >
                        <FileText class="mt-0.5 size-4" />
                        <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span class="truncate">{{ paper.title }}</span>
                          <!-- 副标题显示标签；没有标签时不占行，点击标签直接检索 -->
                          <span v-if="paper.tags?.length" class="flex min-w-0 flex-wrap gap-1">
                            <span
                              v-for="tag in paper.tags"
                              :key="tag"
                              class="max-w-full cursor-pointer truncate rounded-full px-1.5 py-0.5 text-[10px] leading-tight font-medium transition-opacity hover:opacity-80"
                              :class="tagColorClass(tag)"
                              @click.stop="filterByTag(tag)"
                              @dblclick.stop
                            >
                              {{ tag }}
                            </span>
                          </span>
                        </span>
                        <Loader2
                          v-if="isAnalyzing(paper.id)"
                          class="text-muted-foreground size-3 shrink-0 animate-spin"
                          :aria-label="t('library.metadata.analyzing')"
                        />
                        <CircleAlert
                          v-else-if="analysisError(paper.id)"
                          class="text-destructive size-3 shrink-0"
                          :title="analysisError(paper.id)"
                          :aria-label="t('library.metadata.failed')"
                        />
                      </SidebarMenuButton>
                      <Tooltip>
                        <TooltipTrigger as-child>
                          <SidebarMenuAction
                            :show-on-hover="!paper.favorite"
                            :aria-pressed="paper.favorite === true"
                            :aria-label="favoriteLabel(paper)"
                            @click.stop="toggleFavorite(paper)"
                          >
                            <Star :class="paper.favorite ? 'fill-current text-amber-500' : ''" />
                          </SidebarMenuAction>
                        </TooltipTrigger>
                        <TooltipContent side="right">
                          {{
                            paper.favorite
                              ? t('library.unfavoriteAction')
                              : t('library.favoriteAction')
                          }}
                        </TooltipContent>
                      </Tooltip>
                      <DropdownMenu>
                        <DropdownMenuTrigger as-child>
                          <SidebarMenuAction
                            show-on-hover
                            class="right-8"
                            :aria-label="t('library.paperActions', { title: paper.title })"
                            @click.stop
                            @mousedown.stop
                            @dblclick.stop
                          >
                            <MoreHorizontal />
                          </SidebarMenuAction>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent side="right" align="start">
                          <DropdownMenuItem @select="startRenamePaper(paper)">
                            <Pencil class="size-4" />
                            {{ t('library.rename') }}
                          </DropdownMenuItem>
                          <DropdownMenuItem @select="emit('showPaperInfo', paper)">
                            <Info class="size-4" />
                            {{ t('library.metadata.view') }}
                          </DropdownMenuItem>
                          <DropdownMenuItem @select="openTags(paper)">
                            <Tag class="size-4" />
                            {{ t('library.tags.edit') }}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            :disabled="isAnalyzing(paper.id)"
                            @select="analyzePaper(paper)"
                          >
                            <Sparkles class="size-4" />
                            {{
                              paper.metadata
                                ? t('library.metadata.reanalyze')
                                : t('library.metadata.analyze')
                            }}
                          </DropdownMenuItem>
                          <DropdownMenuLabel>{{ t('library.moveToSpace') }}</DropdownMenuLabel>
                          <DropdownMenuItem
                            v-for="target in moveTargets"
                            :key="target.id ?? 'unassigned'"
                            :disabled="paper.spaceId === target.id"
                            @select="movePaper(paper, target.id)"
                          >
                            <Folder class="size-4" />
                            {{ target.name }}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            class="text-destructive focus:text-destructive"
                            @select="removePaper(paper)"
                          >
                            <Trash2 class="size-4" />
                            {{ t('library.remove') }}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </template>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </div>
        </SidebarContent>
      </Sidebar>
    </SidebarProvider>

    <PaperMetadataDialog
      :paper="metadataPaper"
      :open="metadataOpen"
      :editing="metadataEditing"
      :analyzing="metadataPaper ? isAnalyzing(metadataPaper.id) : false"
      :saving="metadataSaving"
      :save-error="metadataSaveError"
      @update:open="onMetadataOpenChange"
      @update:editing="metadataEditing = $event"
      @analyze="analyzePaper"
      @save="saveMetadata"
    />

    <PaperTagsDialog
      :paper="tagsPaper"
      :open="tagsOpen"
      :available-tags="allTags"
      :saving="tagsSaving"
      :save-error="tagsSaveError"
      @update:open="onTagsOpenChange"
      @save="saveTags"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider
} from '@renderer/components/ui/sidebar'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@renderer/components/ui/dropdown-menu'
import { Tooltip, TooltipTrigger, TooltipContent } from '@renderer/components/ui/tooltip'
import {
  ChevronDown,
  CircleAlert,
  FilePlus,
  FileText,
  Folder,
  FolderPlus,
  Info,
  LibraryBig,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  SearchX,
  Sparkles,
  Star,
  Tag,
  Trash2,
  X
} from 'lucide-vue-next'
import PaperMetadataDialog from './PaperMetadataDialog.vue'
import PaperTagsDialog from './PaperTagsDialog.vue'
import { t } from '../lib/i18n'
import { readPdfTitle } from '../lib/pdf'
import { tagColorClass } from '../lib/tag-colors'
import { useSettingsStore } from '@renderer/store/settings'
import type { LibraryData, Paper, PaperMetadataInput, Space } from '@renderer/types'

const emit = defineEmits<{
  selectPaper: [paper: Paper]
  updatePaper: [paper: Paper]
  showPaperInfo: [paper: Paper]
  requestAiSettings: []
}>()

interface PaperGroup {
  key: string
  space: Space | null
  name: string
  papers: Paper[]
}

const rootRef = ref<HTMLDivElement | null>(null)
const loaded = ref(false)
const spaces = ref<Space[]>([])
const papers = ref<Paper[]>([])
// 折叠的空间（按分组 key 记录）
const collapsedGroups = ref(new Set<string>())
const props = defineProps<{
  width: number
  /** 阅读区未打开时占满主区域，不再使用固定宽度 */
  expanded?: boolean
  currentPaperId?: string | null
}>()

const settingsStore = useSettingsStore()

interface AnalysisState {
  status: 'running' | 'error'
  message?: string
}

// 按论文记录解析状态；成功时删除条目，失败时保留错误供图标提示
const analysis = ref<Record<string, AnalysisState>>({})
const isAnalyzing = (id: string): boolean => analysis.value[id]?.status === 'running'
const analysisError = (id: string): string => {
  const state = analysis.value[id]
  return state?.status === 'error' ? (state.message ?? t('library.metadata.failed')) : ''
}

const setAnalysis = (id: string, state: AnalysisState): void => {
  analysis.value = { ...analysis.value, [id]: state }
}

const clearAnalysis = (id: string): void => {
  const next = { ...analysis.value }
  delete next[id]
  analysis.value = next
}

// 元数据详情弹窗：查看、手动编辑和 AI 解析共用
const metadataPaper = ref<Paper | null>(null)
const metadataOpen = ref(false)
const metadataEditing = ref(false)
const metadataSaving = ref(false)
const metadataSaveError = ref<string | null>(null)

const openMetadata = (paper: Paper, editing = false): void => {
  metadataPaper.value = paper
  metadataEditing.value = editing
  metadataOpen.value = true
}

// 论文信息面板的「编辑」按钮通过外壳调用，复用同一个详情弹窗
defineExpose({ openMetadata })

const onMetadataOpenChange = (open: boolean): void => {
  metadataOpen.value = open
  if (!open) {
    metadataPaper.value = null
    metadataEditing.value = false
    metadataSaveError.value = null
  }
}

// 手动保存后由主进程返回更新后的论文；重新解析也会走 applyPaper
const saveMetadata = async (paper: Paper, input: PaperMetadataInput): Promise<void> => {
  const api = window.api
  if (!api?.updatePaperMetadata || metadataSaving.value) return
  metadataSaving.value = true
  metadataSaveError.value = null
  try {
    applyPaper(await api.updatePaperMetadata(paper.id, input))
    metadataEditing.value = false
  } catch (error) {
    metadataSaveError.value =
      error instanceof Error ? error.message : t('library.metadata.saveFailed')
    console.warn(`保存论文信息失败: ${paper.id}`, error)
  } finally {
    metadataSaving.value = false
  }
}

// 论文标签弹窗：右键菜单「标签…」打开
const tagsPaper = ref<Paper | null>(null)
const tagsOpen = ref(false)
const tagsSaving = ref(false)
const tagsSaveError = ref<string | null>(null)

const openTags = (paper: Paper): void => {
  tagsPaper.value = paper
  tagsSaveError.value = null
  tagsOpen.value = true
}

const onTagsOpenChange = (open: boolean): void => {
  tagsOpen.value = open
  if (!open) {
    tagsPaper.value = null
    tagsSaveError.value = null
  }
}

const saveTags = async (paper: Paper, tags: string[]): Promise<void> => {
  const api = window.api
  if (!api?.setPaperTags || tagsSaving.value) return
  tagsSaving.value = true
  tagsSaveError.value = null
  try {
    applyPaper(await api.setPaperTags(paper.id, tags))
    tagsOpen.value = false
    tagsPaper.value = null
  } catch (error) {
    tagsSaveError.value = error instanceof Error ? error.message : t('library.tags.saveFailed')
    console.warn(`保存论文标签失败: ${paper.id}`, error)
  } finally {
    tagsSaving.value = false
  }
}

// 新建/重命名空间的临时输入状态
const creatingSpace = ref(false)
const newSpaceName = ref('')
const renamingSpaceId = ref<string | null>(null)
const spaceNameDraft = ref('')

// 重命名论文的临时输入状态
const renamingPaperId = ref<string | null>(null)
const paperTitleDraft = ref('')

const hasAnyItem = computed(() => spaces.value.length > 0 || papers.value.length > 0)

// 论文库中用过的全部标签（不区分大小写去重），供标签弹窗直接勾选
const allTags = computed(() => {
  const seen = new Map<string, string>()
  for (const paper of papers.value) {
    for (const tag of paper.tags ?? []) {
      const key = tag.toLowerCase()
      if (!seen.has(key)) seen.set(key, tag)
    }
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b))
})

// ---------- 论文检索 ----------

const searchQuery = ref('')
const searchQueryText = computed(() => searchQuery.value.trim())
// 多个空格分隔的关键词需要同时命中，便于按「作者 + 会议」缩小范围
const searchTerms = computed(() => searchQueryText.value.toLowerCase().split(/\s+/).filter(Boolean))
const isSearching = computed(() => searchTerms.value.length > 0)

// 检索范围：标题、文件名、标签以及解析出的书目信息
const paperSearchText = (paper: Paper): string => {
  const metadata = paper.metadata
  return [
    paper.title,
    paper.fileName,
    ...(paper.tags ?? []),
    metadata?.title ?? '',
    ...(metadata?.authors ?? []),
    metadata?.venue ?? '',
    metadata?.year ? String(metadata.year) : '',
    metadata?.doi ?? '',
    ...(metadata?.keywords ?? [])
  ]
    .join(' ')
    .toLowerCase()
}

const matchesSearch = (paper: Paper): boolean => {
  const text = paperSearchText(paper)
  return searchTerms.value.every((term) => text.includes(term))
}

const clearSearch = (): void => {
  searchQuery.value = ''
}

// 点击论文行上的标签：把标签填进检索框，走统一的检索和清除逻辑
const filterByTag = (tag: string): void => {
  searchQuery.value = tag
}

// 收藏的论文置顶；sort 是稳定的，其余论文保持原顺序
const favoritesFirst = (items: Paper[]): Paper[] =>
  [...items].sort((a, b) => Number(b.favorite === true) - Number(a.favorite === true))

const groups = computed<PaperGroup[]>(() => {
  const visible = isSearching.value ? papers.value.filter(matchesSearch) : papers.value
  const result: PaperGroup[] = spaces.value.map((space) => ({
    key: space.id,
    space,
    name: space.name,
    papers: favoritesFirst(visible.filter((paper) => paper.spaceId === space.id))
  }))
  const unassigned = favoritesFirst(
    visible.filter(
      (paper) => !paper.spaceId || !spaces.value.some((space) => space.id === paper.spaceId)
    )
  )
  if (unassigned.length > 0) {
    result.push({
      key: 'unassigned',
      space: null,
      name: t('common.uncategorized'),
      papers: unassigned
    })
  }
  // 检索时只保留有命中的空间，避免整列空分组干扰结果
  return isSearching.value ? result.filter((group) => group.papers.length > 0) : result
})

const moveTargets = computed<{ id: string | null; name: string }[]>(() => [
  { id: null, name: t('common.uncategorized') },
  ...spaces.value.map((space) => ({ id: space.id, name: space.name }))
])

const applyState = (state: LibraryData): void => {
  spaces.value = state.spaces
  papers.value = state.papers
}

// 检索时强制展开所有分组，避免命中结果被折叠隐藏
const isCollapsed = (key: string): boolean => !isSearching.value && collapsedGroups.value.has(key)

const toggleGroup = (key: string): void => {
  const next = new Set(collapsedGroups.value)
  if (next.has(key)) {
    next.delete(key)
  } else {
    next.add(key)
  }
  collapsedGroups.value = next
}

// 聚焦当前展开的行内输入框（新建空间 / 重命名）
const focusInlineInput = async (): Promise<void> => {
  await nextTick()
  rootRef.value?.querySelector<HTMLInputElement>('[data-inline-input]')?.select()
}

// 输入法组词中按 Enter/Esc 只用于确认或取消候选词，
// 此时 v-model 还没收到组词内容，直接提交会拿到空值并关掉输入框
const isComposingEvent = (event: KeyboardEvent): boolean =>
  event.isComposing || event.keyCode === 229

const onInlineEnter = (event: KeyboardEvent, commit: () => unknown): void => {
  if (isComposingEvent(event)) return
  event.preventDefault()
  void commit()
}

const onInlineEscape = (event: KeyboardEvent, cancel: () => void): void => {
  if (isComposingEvent(event)) return
  event.stopPropagation()
  cancel()
}

// 读取 PDF 元数据里的标题，并更新“仍在使用文件名”的论文
const autoTitlePaper = async (paper: Paper): Promise<Paper> => {
  if (!window.api || paper.titleSource !== 'file') return paper
  try {
    const data = await window.api.readPaper(paper.path)
    const title = await readPdfTitle(data)
    if (!title || title === paper.title) return paper
    const state = await window.api.renamePaper(paper.id, title, 'metadata')
    applyState(state)
    return state.papers.find((item) => item.id === paper.id) ?? paper
  } catch (error) {
    console.warn(`解析论文标题失败: ${paper.id}`, error)
    return paper
  }
}

// 只替换列表中已有的论文；论文在解析期间被移除时不把它加回来
const applyPaper = (updated: Paper): void => {
  const index = papers.value.findIndex((item) => item.id === updated.id)
  if (index !== -1) papers.value[index] = updated
  if (metadataPaper.value?.id === updated.id) metadataPaper.value = updated
  if (tagsPaper.value?.id === updated.id) tagsPaper.value = updated
  emit('updatePaper', updated)
}

const analyzePaper = async (paper: Paper): Promise<void> => {
  const api = window.api
  if (!api?.analyzePaper || isAnalyzing(paper.id)) return
  // 手动点击解析但没有可用配置时，直接打开设置页让用户补全
  if (!settingsStore.isAiConfigured) {
    emit('requestAiSettings')
    return
  }

  setAnalysis(paper.id, { status: 'running' })
  try {
    applyPaper(await api.analyzePaper(paper.id))
    clearAnalysis(paper.id)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    setAnalysis(paper.id, { status: 'error', message })
    console.warn(`解析论文信息失败: ${paper.id}`, error)
  }
}

// 导入后自动解析；没有配置 AI 时静默跳过，不发起任何外发请求
const maybeAutoAnalyze = async (paper: Paper): Promise<void> => {
  if (!settingsStore.autoAnalyze || !settingsStore.isAiConfigured || paper.metadata) return
  await analyzePaper(paper)
}

// 启动时补齐旧论文库中仍以文件名命名的标题
const backfillTitles = async (): Promise<void> => {
  const pending = papers.value.filter((paper) => paper.titleSource === 'file')
  for (const paper of pending) {
    await autoTitlePaper(paper)
  }
}

onMounted(async () => {
  if (!window.api) {
    console.error('window.api is not available')
    loaded.value = true
    return
  }
  try {
    applyState(await window.api.listPapers())
  } catch (error) {
    console.error('加载论文库失败:', error)
  } finally {
    loaded.value = true
  }
  void backfillTitles()
})

// 导入论文
const importPaper = async (spaceId: string | null = null): Promise<void> => {
  if (!window.api) {
    console.error('window.api is not available')
    return
  }
  try {
    const paper = await window.api.importPaper(spaceId)
    if (!paper) return
    // 重复导入同一篇论文时主进程会返回已有记录（可能已被移动到目标空间），这里同步更新
    const index = papers.value.findIndex((item) => item.id === paper.id)
    if (index === -1) {
      papers.value.push(paper)
    } else {
      papers.value[index] = paper
    }
    // 默认名称先取文件名，随后用 PDF 元数据 / AI 解析出的标题替换
    const titled = await autoTitlePaper(paper)
    applyPaper(titled)
    void maybeAutoAnalyze(titled)
  } catch (error) {
    console.error('导入论文失败:', error)
  }
}

// 展开态单击会收起论文库，第二次点击落点会变，双击改名因此收不到 dblclick；
// 先等过双击窗口再打开论文，双击时由 startRenamePaper 取消。
const selectDelay = 300
let selectTimer: ReturnType<typeof setTimeout> | null = null

const cancelPendingSelect = (): void => {
  if (selectTimer) {
    clearTimeout(selectTimer)
    selectTimer = null
  }
}

onUnmounted(cancelPendingSelect)

// 选择论文
const selectPaper = (paper: Paper): void => {
  if (!props.expanded) {
    emit('selectPaper', paper)
    return
  }
  cancelPendingSelect()
  selectTimer = setTimeout(() => {
    selectTimer = null
    emit('selectPaper', paper)
  }, selectDelay)
}

// ---------- 空间管理 ----------

const startCreateSpace = (): void => {
  creatingSpace.value = true
  newSpaceName.value = ''
  void focusInlineInput()
}

const confirmCreateSpace = async (): Promise<void> => {
  if (!creatingSpace.value) return
  const name = newSpaceName.value.trim()
  creatingSpace.value = false
  newSpaceName.value = ''
  if (!name || !window.api) return
  try {
    applyState(await window.api.createSpace(name))
  } catch (error) {
    console.error('新建空间失败:', error)
  }
}

const cancelCreateSpace = (): void => {
  creatingSpace.value = false
  newSpaceName.value = ''
}

const startRenameSpace = (space: Space): void => {
  renamingSpaceId.value = space.id
  spaceNameDraft.value = space.name
  void focusInlineInput()
}

const confirmRenameSpace = async (): Promise<void> => {
  const id = renamingSpaceId.value
  if (!id) return
  const name = spaceNameDraft.value.trim()
  const current = spaces.value.find((space) => space.id === id)
  renamingSpaceId.value = null
  spaceNameDraft.value = ''
  if (!name || !current || name === current.name || !window.api) return
  try {
    applyState(await window.api.renameSpace(id, name))
  } catch (error) {
    console.error('重命名空间失败:', error)
  }
}

const cancelRenameSpace = (): void => {
  renamingSpaceId.value = null
  spaceNameDraft.value = ''
}

const deleteSpace = async (space: Space): Promise<void> => {
  if (!window.api) return
  try {
    // 空间里的论文会退回“未分类”，不会删除论文本身
    applyState(await window.api.deleteSpace(space.id))
  } catch (error) {
    console.error('删除空间失败:', error)
  }
}

// ---------- 论文管理 ----------

const favoriteLabel = (paper: Paper): string =>
  paper.favorite
    ? t('library.unfavorite', { title: paper.title })
    : t('library.favorite', { title: paper.title })

const toggleFavorite = async (paper: Paper): Promise<void> => {
  const api = window.api
  if (!api?.setPaperFavorite) return
  try {
    applyState(await api.setPaperFavorite(paper.id, paper.favorite !== true))
  } catch (error) {
    console.error('更新收藏状态失败:', error)
  }
}

const startRenamePaper = (paper: Paper): void => {
  cancelPendingSelect()
  renamingPaperId.value = paper.id
  paperTitleDraft.value = paper.title
  void focusInlineInput()
}

const confirmRenamePaper = async (): Promise<void> => {
  const id = renamingPaperId.value
  if (!id) return
  const title = paperTitleDraft.value.trim()
  const current = papers.value.find((paper) => paper.id === id)
  renamingPaperId.value = null
  paperTitleDraft.value = ''
  if (!title || !current || title === current.title || !window.api) return
  try {
    applyState(await window.api.renamePaper(id, title, 'user'))
  } catch (error) {
    console.error('重命名论文失败:', error)
  }
}

const cancelRenamePaper = (): void => {
  renamingPaperId.value = null
  paperTitleDraft.value = ''
}

const movePaper = async (paper: Paper, spaceId: string | null): Promise<void> => {
  if (!window.api || paper.spaceId === spaceId) return
  try {
    applyState(await window.api.movePaper(paper.id, spaceId))
  } catch (error) {
    console.error('移动论文失败:', error)
  }
}

// ---------- 拖拽移动论文 ----------

const draggingPaperId = ref<string | null>(null)
// 当前拖拽悬停的分组，用于高亮可放置区域
const dragOverGroupKey = ref<string | null>(null)

const draggingPaper = computed(
  () => papers.value.find((paper) => paper.id === draggingPaperId.value) ?? null
)

const onPaperDragStart = (event: DragEvent, paper: Paper): void => {
  if (!event.dataTransfer) return
  draggingPaperId.value = paper.id
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData('text/plain', paper.id)
}

const onDragEnd = (): void => {
  draggingPaperId.value = null
  dragOverGroupKey.value = null
}

const groupSpaceId = (group: PaperGroup): string | null => group.space?.id ?? null

const onGroupDragOver = (event: DragEvent, group: PaperGroup): void => {
  const paper = draggingPaper.value
  if (!paper) return
  // 论文已经在目标分组里，不显示可放置状态
  if (paper.spaceId === groupSpaceId(group)) {
    dragOverGroupKey.value = null
    return
  }
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
  dragOverGroupKey.value = group.key
}

const onGroupDragLeave = (event: DragEvent, group: PaperGroup): void => {
  if (dragOverGroupKey.value !== group.key) return
  // 在分组内部的元素之间移动时不取消高亮
  const related = event.relatedTarget as Node | null
  if (related && (event.currentTarget as HTMLElement).contains(related)) return
  dragOverGroupKey.value = null
}

const onGroupDrop = async (event: DragEvent, group: PaperGroup): Promise<void> => {
  event.preventDefault()
  const id = event.dataTransfer?.getData('text/plain') || draggingPaperId.value
  dragOverGroupKey.value = null
  draggingPaperId.value = null
  if (!id) return
  const paper = papers.value.find((item) => item.id === id)
  if (!paper) return
  await movePaper(paper, groupSpaceId(group))
}

const removePaper = async (paper: Paper): Promise<void> => {
  if (!window.api) return
  try {
    applyState(await window.api.removePaper(paper.id))
  } catch (error) {
    console.error('移除论文失败:', error)
  }
}
</script>
