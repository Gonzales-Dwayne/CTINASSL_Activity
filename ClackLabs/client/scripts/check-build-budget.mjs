import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist/assets')
const files = fs.readdirSync(root).map((name) => path.join(root, name))
const js = files.filter((file) => file.endsWith('.js'))
const oversized = js.map((file) => ({ file, bytes: gzipSync(fs.readFileSync(file)).length })).filter(({ bytes }) => bytes > 160 * 1024)
if (oversized.length) {
  console.error(`Gzipped JavaScript exceeds the 160 KiB budget:\n${oversized.map(({ file, bytes }) => `${path.basename(file)}: ${Math.round(bytes / 1024)} KiB`).join('\n')}`)
  process.exitCode = 1
} else {
  console.log('Production JavaScript is within the 160 KiB gzipped budget.')
}
