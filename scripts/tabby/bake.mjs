// Run with Node 22+ and Playwright installed. The only GPU work happens here.
// A deployed cursor uses ordinary 2D drawImage, including browsers without WebGL.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { clips, viewsFor } from '../../docs/loft/tabby.js'
const { chromium } = createRequire(import.meta.url)('playwright')
const folder = fileURLToPath(new URL('../../', import.meta.url))
const output = join(folder, 'docs/loft/poses')
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: process.platform === 'win32' ? ['--enable-gpu', '--use-angle=d3d11'] : ['--enable-webgl'],
})
try {
  const page = await browser.newPage()
  await page.route('**/*', (r) => {
    const path = new URL(r.request().url()).pathname.slice(1)
    if (!path) return r.fulfill({ body: '<!doctype html><body>', contentType: 'text/html' })
    if (!['docs/loft/studio.mjs', 'docs/loft/tabby.js'].includes(path)) return r.abort()
    return r.fulfill({ path: join(folder, path), contentType: 'application/javascript' })
  })
  await page.goto('https://local.invalid/')
  await page.evaluate(
    async (fragment) => {
      const { studio } = await import('./docs/loft/studio.mjs')
      const size = 176,
        columns = 10,
        rows = 5
      const render = studio(fragment, size * 2, columns, rows)
      const c = document.createElement('canvas'),
        ctx = c.getContext('2d', { willReadFrequently: true })
      c.width = size * columns
      window.bake = (key, n, count) => {
        const shots = Array.from({ length: count * n }, (_, i) => [
          key,
          i % n,
          [0, 1, 2, 3, 4, -3, -2, -1][Math.floor(i / n)],
        ])
        c.height = size * Math.ceil(shots.length / columns)
        ctx.imageSmoothingQuality = 'high'
        for (let i = 0; i < shots.length; i += columns * rows) {
          const image = render(shots.slice(i, i + columns * rows))
          ctx.drawImage(image, 0, (i / columns) * size, size * columns, size * rows)
        }
        // Reject clipped ears and cropped tails, even on the back-facing frames.
        const { data } = ctx.getImageData(0, 0, c.width, c.height)
        for (let i = 0; i < shots.length; i++) {
          let visible = 0,
            edge = 0
          for (let x = 0; x < size; x++)
            for (let y = 0; y < size; y++) {
              const a =
                data[4 * (size * (i % columns) + x + c.width * (size * Math.floor(i / columns) + y)) + 3]
              if (a > 40) {
                visible++
                if (x < 2 || x >= size - 2 || y < 2 || y >= size - 2) edge++
              }
            }
          if (edge > 0 || visible < size * size * 0.021)
            throw Error('Bad image ' + shots[i] + ' (' + visible + ' pixels, ' + edge + ' on edge)')
        }
        return c.toDataURL('image/webp', 0.915).split(',')[1]
      }
    },
    await readFile(new URL('../../docs/loft/sculpt.frag', import.meta.url), 'utf8')
  )
  for (const [key, [, , frames]] of Object.entries(clips)) {
    if (key === 'load') continue
    if (process.argv.length > 2 && !process.argv.slice(2).includes(key)) continue
    const bytes = Buffer.from(
      await page.evaluate(([k, n, count]) => window.bake(k, n, count), [key, frames, viewsFor(key)]),
      'base64'
    )
    if (bytes.toString('ascii', 8, 12) !== 'WEBP') throw Error('WEBP encoding unavailable')
    await writeFile(join(output, key + '.webp'), bytes)
    console.log(key, frames * viewsFor(key), bytes.length)
  }
} finally {
  await browser.close()
}
