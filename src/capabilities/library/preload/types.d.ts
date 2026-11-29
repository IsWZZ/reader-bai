/**
 * 书库能力暴露给渲染进程的数据结构。
 * 这些声明属于能力本身，core 只通过 Api 组合使用，不定义论文领域类型。
 */
declare global {
  interface SpaceInfo {
    id: string
    name: string
    createdAt: number
  }

  type PaperVenueType = 'journal' | 'conference' | 'preprint' | 'book' | 'other'
  type PaperMetadataSource = 'ai' | 'crossref' | 'mixed' | 'manual'
  type PaperMetadataField =
    | 'title'
    | 'authors'
    | 'venue'
    | 'venueType'
    | 'year'
    | 'doi'
    | 'abstract'
    | 'keywords'
    | 'summary'

  /** AI / Crossref 解析或用户手动填写的书目信息 */
  interface PaperMetadata {
    title?: string
    authors: string[]
    venue?: string
    venueType?: PaperVenueType
    year?: number
    doi?: string
    abstract?: string
    keywords: string[]
    /** AI 生成的一段简短概括 */
    summary?: string
    source: PaperMetadataSource
    analyzedAt: number
    /** 用户手动设置过的字段；重新解析时保留用户值 */
    manualFields?: PaperMetadataField[]
  }

  /** 手动编辑论文信息时提交的原始值；主进程负责校验和清洗 */
  interface PaperMetadataInput {
    title?: string
    authors?: string[]
    venue?: string
    venueType?: PaperVenueType | null
    year?: number | string | null
    doi?: string | null
    abstract?: string
    keywords?: string[]
    summary?: string
  }

  interface PaperInfo {
    id: string
    /** 展示名称，用户可重命名 */
    title: string
    /** 论文库中保存的绝对路径（可能是导入时复制出的副本） */
    path: string
    /** 导入时的原始路径，用于重复导入去重 */
    sourcePath?: string
    /** 原始文件名（含扩展名） */
    fileName: string
    /** 所属空间，null 表示未分类 */
    spaceId: string | null
    /** 标题来源：file=文件名，metadata=PDF 元数据或 AI 解析，user=用户重命名 */
    titleSource: 'file' | 'metadata' | 'user'
    createdAt: number
    /** 是否收藏；收藏的论文在所属空间内置顶 */
    favorite?: boolean
    /** 用户为论文添加的标签，用于检索 */
    tags?: string[]
    /** AI / Crossref 解析出的书目信息 */
    metadata?: PaperMetadata
  }

  interface LibraryState {
    spaces: SpaceInfo[]
    papers: PaperInfo[]
  }

  interface AnnotationRect {
    // 相对页面宽高的归一化坐标（0~1）
    x: number
    y: number
    width: number
    height: number
  }

  interface PaperAnnotation {
    id: string
    type: 'highlight' | 'underline'
    color: string
    page: number
    rects: AnnotationRect[]
    text: string
    createdAt: number
  }
}

export {}
