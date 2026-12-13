import { readdirSync, statSync } from 'node:fs'
import { URL } from 'node:url'

const dir = new URL('../public/guides/', import.meta.url)
for (const name of readdirSync(dir)) {
  if (/\.(jpe?g|png)$/i.test(name)) throw new Error(`Convert ${name} to WebP before shipping`)
  if (/\.webp$/i.test(name) && statSync(new URL(name, dir)).size > 80 * 1024) throw new Error(`${name} exceeds 80 KiB`)
}