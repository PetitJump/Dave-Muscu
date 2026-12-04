// Génère les icônes de la web app à partir de public/favicon.svg : npm run icons
import { mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const source = await readFile(new URL('../public/favicon.svg', import.meta.url))
const out = new URL('../public/icons/', import.meta.url)
await mkdir(out, { recursive: true })

for (const [name, size] of [
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['apple-touch-icon.png', 180],
]) {
  await sharp(source, { density: 300 }).resize(size, size).png().toFile(fileURLToPath(new URL(name, out)))
}

// Icône masquable : le logo réduit au centre, marge de sécurité sur fond plein.
const inner = await sharp(source, { density: 300 }).resize(400, 400).png().toBuffer()
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#0a0812' } })
  .composite([{ input: inner, gravity: 'center' }])
  .png()
  .toFile(fileURLToPath(new URL('icon-maskable-512.png', out)))
