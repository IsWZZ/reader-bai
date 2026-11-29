import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

const coreDir = resolve('src/core')
const capabilitiesDir = resolve('src/capabilities')
const rendererDir = resolve('src/core/renderer')

export default defineConfig({
  main: {
    resolve: {
      alias: {
        '@core': coreDir,
        '@capabilities': capabilitiesDir
      }
    },
    build: {
      rollupOptions: {
        input: {
          index: resolve('src/core/main/index.ts'),
          // 翻译宿主是独立 utilityProcess，必须单独产出入口
          'translation-host': resolve('src/capabilities/translation/main/host-process.ts')
        }
      }
    }
  }, //主进程
  preload: {
    resolve: {
      alias: {
        '@core': coreDir,
        '@capabilities': capabilitiesDir
      }
    },
    build: {
      rollupOptions: {
        input: {
          index: resolve('src/core/preload/index.ts')
        }
      }
    }
  }, //预加载
  //渲染进程
  renderer: {
    root: rendererDir,
    build: {
      rolldownOptions: {
        // electron-vite 默认查找 src/renderer/index.html，迁移到 core 后必须显式指定
        input: resolve('src/core/renderer/index.html')
      }
    },
    resolve: {
      alias: {
        '@core': coreDir,
        '@capabilities': capabilitiesDir,
        '@renderer': rendererDir,
        '@': rendererDir
      }
    },
    plugins: [vue(), tailwindcss()]
  }
})
