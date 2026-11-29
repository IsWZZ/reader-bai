import { isAbsolute, relative, sep } from 'path'

/** 判断文件是否已经位于目标目录内（同目录或子目录） */
export const isInsideDirectory = (directory: string, filePath: string): boolean => {
  const relativePath = relative(directory, filePath)
  return (
    relativePath !== '' &&
    relativePath !== '..' &&
    !relativePath.startsWith(`..${sep}`) &&
    !isAbsolute(relativePath)
  )
}
