// Render the offline fallback with exactly the same 3D joints and curves.
import { writeFile, mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { clips, viewsFor } from '../../docs/loft/tabby.js'
import { firstFrames, firstColumns, firstSize } from '../../docs/loft/arrival.js'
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
    if (!['docs/loft/coat.js', 'docs/loft/tabby.js'].includes(path)) return r.abort()
    return r.fulfill({ path: join(folder, path), contentType: 'application/javascript' })
  })
  await page.goto('https://local.invalid/')
  await page.evaluate(
    async ([firstSize, firstColumns]) => {
      const { model } = await import('./docs/loft/coat.js')
      const { rig } = await import('./docs/loft/tabby.js?v=15')
      const tmp = document.createElement('canvas')
      const paint = tmp.getContext('2d')
      const c = document.createElement('canvas'),
        ctx = c.getContext('2d', { willReadFrequently: true })
      window.bake = (key, n, count, first) => {
        const size = first ? firstSize : 176,
          columns = first ? firstColumns : 10
        tmp.width = tmp.height = size * 2
        const shots =
          first ||
          Array.from({ length: count * n }, (_, i) => [
            key === 'roll-loop' ? 'roll' : key,
            i % n,
            [0, 1, 2, 3, 4, -3, -2, -1][Math.floor(i / n)],
            key === 'roll-loop' ? { windup: 1, remaining: 1 } : undefined,
          ])
        c.width = size * columns
        c.height = size * Math.ceil(shots.length / columns)
        ctx.imageSmoothingQuality = 'high'
        for (const [index, args] of shots.entries()) {
          paint.setTransform(1, 0, 0, 1, 0, 0)
          paint.clearRect(0, 0, tmp.width, tmp.height)
          paint.setTransform(tmp.width, 0, 0, tmp.height, 0, 0)
          model(paint, rig(...args))
          ctx.drawImage(tmp, (index % columns) * size, Math.floor(index / columns) * size, size, size)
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
        return c.toDataURL('image/webp', first ? 0.844 : 0.915).split(',')[1]
      }
    },
    [firstSize, firstColumns]
  )
  if (
    process.argv.length === 2 ||
    process.argv.includes('first') ||
    firstFrames.some(([name]) => process.argv.slice(2).includes(name))
  ) {
    const bytes = Buffer.from(
      await page.evaluate((list) => window.bake('first', 0, 0, list), firstFrames),
      'base64'
    )
    await writeFile(join(output, 'first.webp'), bytes)
    console.log('first', firstFrames.length, bytes.length)
  }
  for (const [key, [, , frames]] of Object.entries({ ...clips, 'roll-loop': clips.roll })) {
    if (key === 'load') continue
    if (
      process.argv.length > 2 &&
      !process.argv.slice(2).includes(key) &&
      !(key === 'roll-loop' && process.argv.includes('roll'))
    )
      continue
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
