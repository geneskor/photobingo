import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'

const workerSource = new URL('./service-worker.js', import.meta.url)

export function offlineWorker(): Plugin {
  let config: ResolvedConfig

  return {
    name: 'photobingo-offline',
    apply: 'build',
    enforce: 'post',
    configResolved(resolved) {
      config = resolved
    },
    generateBundle(_options, bundle) {
      const template = readFileSync(workerSource, 'utf8')
      const hash = createHash('sha256').update(template)
      const files = new Set(['index.html'])

      for (const [fileName, output] of Object.entries(bundle).sort(([a], [b]) => a.localeCompare(b))) {
        hash.update(fileName).update(output.type === 'asset' ? output.source : output.code)
        files.add(fileName)
      }
      if (config.publicDir) {
        for (const fileName of readdirSync(config.publicDir, { recursive: true, withFileTypes: true })
          .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
          .map((entry) => join(entry.parentPath, entry.name).slice(config.publicDir.length + 1).replaceAll('\\', '/'))
          .sort()) {
          hash.update(fileName).update(readFileSync(join(config.publicDir, fileName)))
          files.add(fileName)
        }
      }

      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template
          .replace('BUILD_VERSION', hash.digest('hex').slice(0, 16))
          .replace('PRECACHE_FILES', JSON.stringify([...files])),
      })
    },
  }
}
