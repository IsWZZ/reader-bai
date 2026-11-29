import type { AiRequester } from '@core/main/ai/request'
import type { SettingsStore } from '@core/main/settings/settings-store'
import type { UserDataPaths } from '@core/main/settings/base-dir'
import { createPaperAnalyzer, type PaperAnalyzer } from './analysis'
import { createAnnotationStore } from './annotations'
import { registerAnnotationsIpc } from './annotations-ipc'
import { lookupCrossref } from './crossref'
import { registerLibraryIpc } from './ipc'
import { readPdfIntroText } from './pdf-text'
import { createLibraryStore } from './store'

export interface LibraryCapabilityOptions {
  paths: Pick<UserDataPaths, 'libraryFile' | 'annotationsFile'>
  settings: SettingsStore
  requester: Pick<AiRequester, 'chat' | 'resolveProfile'>
}

export interface UninstallData {
  libraryDirectory: string
  paperPaths: string[]
}

export interface LibraryCapability {
  /** 启动时注册书库和标注的 IPC */
  registerIpc: () => void
  /** 卸载前交给平台清理的论文副本和目录 */
  getUninstallData: () => Promise<UninstallData>
}

/**
 * 必选能力：书库、阅读相关数据和标注。
 * 它依赖平台注入的设置和 AI 请求器，不直接持有 Key，也不写其他能力的数据。
 */
export const createLibraryCapability = (options: LibraryCapabilityOptions): LibraryCapability => {
  const { paths, settings, requester } = options
  const library = createLibraryStore(paths.libraryFile)
  const annotations = createAnnotationStore(paths.annotationsFile)

  // 导入后的元数据解析：读取前几页交给 AI，再用 Crossref 校验补全
  const analyzer: PaperAnalyzer = createPaperAnalyzer({
    requester,
    readIntroText: async (filePath) => (await readPdfIntroText(filePath)).text,
    lookup: (input) => lookupCrossref(input)
  })

  return {
    registerIpc: () => {
      registerLibraryIpc(library, annotations, settings, analyzer)
      registerAnnotationsIpc(annotations, library)
    },
    getUninstallData: async () => {
      const { papers } = await library.read()
      return {
        libraryDirectory: await settings.libraryDirectory(),
        paperPaths: papers.map((paper) => paper.path)
      }
    }
  }
}
