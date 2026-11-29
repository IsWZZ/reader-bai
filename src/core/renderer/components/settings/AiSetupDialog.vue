<template>
  <Dialog :open="open" @update:open="onOpenChange">
    <DialogContent
      hide-close
      class="max-h-[85vh] w-full overflow-y-auto sm:max-w-xl"
      @escape-key-down.prevent
      @interact-outside.prevent
    >
      <DialogHeader class="text-center">
        <DialogTitle>{{ t('aiSetup.title') }}</DialogTitle>
        <DialogDescription>{{ t('aiSetup.description') }}</DialogDescription>
      </DialogHeader>

      <p
        class="text-muted-foreground -mt-2 flex flex-wrap items-center justify-center gap-1 text-center text-xs"
      >
        {{ t('aiSetup.deepseekHint') }}
        <TooltipProvider :delay-duration="200">
          <Tooltip>
            <TooltipTrigger as-child>
              <a
                :href="DEEPSEEK_PLATFORM_URL"
                target="_blank"
                rel="noreferrer"
                :aria-label="t('aiSetup.deepseekLink')"
                class="text-primary inline-flex items-center rounded-sm p-1 transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
              >
                <DeepSeekIcon class="h-4 w-auto" />
              </a>
            </TooltipTrigger>
            <TooltipContent>DeepSeek</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </p>

      <AiProfilesSection hide-header />
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@renderer/components/ui/dialog'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from '@renderer/components/ui/tooltip'
import { useSettingsStore } from '@renderer/store/settings'
import { t } from '@renderer/lib/i18n'
import DeepSeekIcon from '@renderer/components/icons/DeepSeekIcon.vue'
import AiProfilesSection from './AiProfilesSection.vue'

const DEEPSEEK_PLATFORM_URL = 'https://platform.deepseek.com/usage'

const settingsStore = useSettingsStore()

/**
 * 只在启动时检查一次：没有可用的 AI 配置就一直挡住界面，直到保存成功。
 * 运行中删除配置不会重新弹出，交给各能力自己的“先配置”降级逻辑。
 */
const open = ref(Boolean(window.api) && settingsStore.loaded && !settingsStore.isAiConfigured)

watch(
  () => settingsStore.isAiConfigured,
  (configured) => {
    if (configured) open.value = false
  }
)

// 关闭按钮已隐藏；Esc、点击遮罩等关闭来源在这里统一拒绝
const onOpenChange = (value: boolean): void => {
  if (value) open.value = true
}
</script>
