import type { IpcRenderer } from 'electron'

/** 书库能力暴露给渲染进程的桥接方法 */
export interface LibraryApi {
  importPaper: (spaceId?: string | null) => Promise<PaperInfo | null>
  chooseDirectory: () => Promise<string | null>
  listPapers: () => Promise<LibraryState>
  createSpace: (name: string) => Promise<LibraryState>
  renameSpace: (id: string, name: string) => Promise<LibraryState>
  deleteSpace: (id: string) => Promise<LibraryState>
  renamePaper: (id: string, title: string, source: 'metadata' | 'user') => Promise<LibraryState>
  movePaper: (id: string, spaceId: string | null) => Promise<LibraryState>
  setPaperFavorite: (id: string, favorite: boolean) => Promise<LibraryState>
  setPaperTags: (id: string, tags: string[]) => Promise<PaperInfo>
  removePaper: (id: string) => Promise<LibraryState>
  analyzePaper: (id: string, options?: { useWeb?: boolean }) => Promise<PaperInfo>
  updatePaperMetadata: (id: string, metadata: PaperMetadataInput) => Promise<PaperInfo>
  readPaper: (filePath: string) => Promise<Uint8Array>
  listAnnotations: (filePath: string) => Promise<PaperAnnotation[]>
  addAnnotation: (filePath: string, annotation: PaperAnnotation) => Promise<PaperAnnotation>
  removeAnnotations: (filePath: string, ids: string[]) => Promise<string[]>
}

/** 书库能力的窄桥接方法；返回类型由 index.d.ts 的全局声明提供 */
export const createLibraryApi = (ipcRenderer: IpcRenderer): LibraryApi => ({
  importPaper: (spaceId = null) => ipcRenderer.invoke('dialog:importPaper', spaceId),
  chooseDirectory: () => ipcRenderer.invoke('dialog:chooseDirectory'),
  listPapers: () => ipcRenderer.invoke('library:list'),
  createSpace: (name) => ipcRenderer.invoke('library:createSpace', name),
  renameSpace: (id, name) => ipcRenderer.invoke('library:renameSpace', id, name),
  deleteSpace: (id) => ipcRenderer.invoke('library:deleteSpace', id),
  renamePaper: (id, title, source) => ipcRenderer.invoke('library:renamePaper', id, title, source),
  movePaper: (id, spaceId) => ipcRenderer.invoke('library:movePaper', id, spaceId),
  setPaperFavorite: (id, favorite) => ipcRenderer.invoke('library:setFavorite', id, favorite),
  setPaperTags: (id, tags) => ipcRenderer.invoke('library:setPaperTags', id, tags),
  removePaper: (id) => ipcRenderer.invoke('library:removePaper', id),
  analyzePaper: (id, options) => ipcRenderer.invoke('library:analyzePaper', id, options),
  updatePaperMetadata: (id, metadata) =>
    ipcRenderer.invoke('library:updatePaperMetadata', id, metadata),
  readPaper: (filePath) => ipcRenderer.invoke('paper:read', filePath),
  listAnnotations: (filePath) => ipcRenderer.invoke('annotations:list', filePath),
  addAnnotation: (filePath, annotation) =>
    ipcRenderer.invoke('annotations:add', filePath, annotation),
  removeAnnotations: (filePath, ids) => ipcRenderer.invoke('annotations:remove', filePath, ids)
})
