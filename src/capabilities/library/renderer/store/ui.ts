import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Paper } from '@renderer/types'

export interface MetadataRequest {
  paper: Paper
  editing: boolean
}

/**
 * 书库能力内部、跨视图的 UI 状态。
 * 论文信息面板的「编辑」通过它唤起左侧书库组件里的详情弹窗，
 * 不再需要外壳持有 LibraryPanel ref。
 */
export const useLibraryUiStore = defineStore('library-ui', () => {
  const metadataRequest = ref<MetadataRequest | null>(null)
  // 用户手动关闭论文信息后，切换论文不再自动打开
  const paperInfoDismissed = ref(false)

  const requestMetadata = (paper: Paper, editing = false): void => {
    metadataRequest.value = { paper, editing }
  }

  const consumeMetadataRequest = (): MetadataRequest | null => {
    const request = metadataRequest.value
    metadataRequest.value = null
    return request
  }

  const reset = (): void => {
    metadataRequest.value = null
    paperInfoDismissed.value = false
  }

  return { metadataRequest, paperInfoDismissed, requestMetadata, consumeMetadataRequest, reset }
})
