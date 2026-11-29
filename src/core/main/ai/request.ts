// 单次 AI 请求的执行边界，供翻译宿主和论文元数据解析复用。
// Key 只在这里解密；渲染进程和翻译宿主都拿不到明文。
// 这里刻意不依赖 electron，方便直接做单元测试。

import { normalizeChatMessages, streamChat, type StreamChatResult } from './openai'
import { streamAnthropic } from './anthropic'
import {
  AI_BASE_URL_ERROR,
  isAllowedAiBaseUrl,
  type StoredAiProfile,
  type StoredSettings
} from '../settings/settings'
import type { SettingsStore } from '../settings/settings-store'

const MAX_REQUEST_ID_LENGTH = 100
const MAX_PROFILE_ID_LENGTH = 100

export interface AiChatRequest {
  requestId: string
  messages: unknown
  /**
   * 指定使用哪一条配置；省略时由平台使用设置里当前启用的配置。
   * 只有界面让用户在多条配置里切换时才传。
   */
  profileId?: string
  /** 调用方自己的取消源（如翻译宿主会话、论文解析超时） */
  signal?: AbortSignal
  onDelta: (delta: string) => void
}

/** 给能力做预检用：只返回非敏感字段，不含 Key */
export interface ResolvedAiProfile {
  id: string
  provider: StoredAiProfile['provider']
  model: string
}

export interface AiRequester {
  chat: (request: AiChatRequest) => Promise<StreamChatResult>
  /** 解析设置里当前可用的配置；能力用它确认是否已经配置 AI */
  resolveProfile: () => Promise<ResolvedAiProfile>
  abort: (requestId: string) => void
}

export const createAiRequester = (settings: SettingsStore): AiRequester => {
  // 进行中的请求，按 requestId 索引，供外部中止
  const requests = new Map<string, AbortController>()

  /**
   * 当前配置仍启用时使用它，否则退回第一条启用的配置；
   * 全部禁用时按“没有配置”或“都已禁用”给出可读错误。
   */
  const selectProfile = (stored: StoredSettings): StoredAiProfile => {
    const { profiles, activeId } = stored.ai
    const active = profiles.find((item) => item.id === activeId)
    if (active?.enabled) return active
    const enabled = profiles.find((item) => item.enabled)
    if (enabled) return enabled
    if (profiles.length === 0) throw new Error('请先在设置中配置 AI 服务')
    throw new Error('所选 AI 配置已禁用，请启用或选择其他配置')
  }

  /** 校验配置并取出解密后的 Key；调用方（能力）永远拿不到 Key */
  const prepareProfile = (profile: StoredAiProfile): string => {
    if (!profile.baseUrl || !profile.model) {
      throw new Error('请先补全所选 AI 服务的 Base URL、API Key 和模型')
    }
    const apiKey = settings.decodeApiKey(profile)
    if (!apiKey) {
      if (profile.apiKeyEncrypted) throw new Error('API Key 解密失败，请重新填写')
      throw new Error('请先补全所选 AI 服务的 Base URL、API Key 和模型')
    }
    if (!isAllowedAiBaseUrl(profile.baseUrl)) throw new Error(AI_BASE_URL_ERROR)
    return apiKey
  }

  const resolveProfile = async (): Promise<ResolvedAiProfile> => {
    const profile = selectProfile(await settings.read())
    prepareProfile(profile)
    return {
      id: profile.id,
      provider: profile.provider,
      model: profile.model
    }
  }

  const chat = async (request: AiChatRequest): Promise<StreamChatResult> => {
    if (
      typeof request.requestId !== 'string' ||
      !request.requestId ||
      request.requestId.length > MAX_REQUEST_ID_LENGTH
    ) {
      throw new Error('请求标识不正确')
    }
    // profileId 可选：省略时由平台选择；显式传入时必须是非空字符串
    if (
      request.profileId !== undefined &&
      (typeof request.profileId !== 'string' ||
        !request.profileId ||
        request.profileId.length > MAX_PROFILE_ID_LENGTH)
    ) {
      throw new Error('请先在设置中选择 AI 服务')
    }
    if (requests.has(request.requestId)) throw new Error('请求标识重复')

    const normalized = normalizeChatMessages(request.messages)

    // 先占位再读取设置：读取期间同名请求会被拒绝，abort 也能提前生效
    const controller = new AbortController()
    let detach = (): void => undefined
    requests.set(request.requestId, controller)

    try {
      const stored = await settings.read()
      // 没指定 profileId 时使用设置里当前启用的配置；指定时仍校验存在性和启用状态
      const profile = request.profileId
        ? (() => {
            const found = stored.ai.profiles.find((item) => item.id === request.profileId)
            if (!found) throw new Error('所选 AI 配置不存在，请重新选择')
            if (!found.enabled) {
              // 禁用状态由主进程强制执行，不能靠渲染进程隐藏选项来绕过
              throw new Error('所选 AI 配置已禁用，请启用或选择其他配置')
            }
            return found
          })()
        : selectProfile(stored)

      // Key 解密和 Base URL 校验都集中在 prepareProfile
      const apiKey = prepareProfile(profile)

      const abort = (): void => controller.abort()
      request.signal?.addEventListener('abort', abort, { once: true })
      detach = () => {
        request.signal?.removeEventListener('abort', abort)
      }
      if (request.signal?.aborted) controller.abort()

      // 协议差异只在网关层处理，调用方（翻译宿主和论文解析）拿到的仍是同一结果结构
      const stream = profile.provider === 'anthropic' ? streamAnthropic : streamChat
      return await stream({
        baseUrl: profile.baseUrl,
        apiKey,
        model: profile.model,
        messages: normalized,
        signal: controller.signal,
        onDelta: request.onDelta
      })
    } finally {
      detach()
      requests.delete(request.requestId)
    }
  }

  const abort = (requestId: string): void => {
    requests.get(requestId)?.abort()
  }

  return { chat, resolveProfile, abort }
}
