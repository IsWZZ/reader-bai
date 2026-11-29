/** 每篇论文最多保存的标签数 */
export const MAX_PAPER_TAGS = 20

/** 单个标签的最大长度 */
export const MAX_TAG_LENGTH = 30

/**
 * 清洗标签：去空白、去重（不区分大小写）、限制长度和数量。
 * 主进程持久化和渲染进程编辑共用同一份规则。
 */
export const normalizeTags = (raw: unknown): string[] => {
  if (!Array.isArray(raw)) return []
  const tags: string[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    if (typeof item !== 'string') continue
    const tag = item.trim().slice(0, MAX_TAG_LENGTH)
    if (!tag) continue
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    tags.push(tag)
    if (tags.length >= MAX_PAPER_TAGS) break
  }
  return tags
}
