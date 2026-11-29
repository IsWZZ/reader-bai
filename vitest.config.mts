import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

const rendererSrc = fileURLToPath(new URL('./src/core/renderer', import.meta.url))
const coreSrc = fileURLToPath(new URL('./src/core', import.meta.url))
const capabilitiesSrc = fileURLToPath(new URL('./src/capabilities', import.meta.url))

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@renderer': rendererSrc,
      '@core': coreSrc,
      '@capabilities': capabilitiesSrc,
      '@': rendererSrc
    }
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    projects: [
      {
        extends: true,
        test: {
          name: 'core',
          include: ['tests/unit/**/*.test.ts', 'tests/component/**/*.test.ts']
        }
      },
      {
        extends: true,
        test: {
          name: 'capabilities',
          include: ['src/capabilities/**/tests/**/*.test.ts']
        }
      }
    ],
    exclude: [
      'tests/e2e/**',
      'src/capabilities/**/tests/e2e/**',
      'node_modules/**',
      'out/**',
      'dist/**'
    ],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      reportsDirectory: './coverage',
      include: [
        'src/core/renderer/**/*.{ts,vue}',
        'src/core/main/**/*.ts',
        'src/core/preload/**/*.ts',
        'src/capabilities/**/*.{ts,vue}'
      ],
      exclude: [
        'tests/**',
        'src/capabilities/**/tests/**',
        'src/core/renderer/components/ui/**',
        'src/core/renderer/main.ts',
        'src/core/renderer/types.ts',
        'src/core/renderer/env.d.ts'
      ]
    }
  }
})
