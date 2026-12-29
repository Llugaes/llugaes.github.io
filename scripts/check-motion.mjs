// Run against the ordinary homepage first. A recording with the OS preference
// suppressed would miss a room that can never be started on the user's device.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const home = new URL(process.argv[2] || 'http://127.0.0.1:8000/')
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })

async function sample(page, playing) {
  const button = page.getByRole('button', { name: playing ? '暂停背景动画' : '开启动画', exact: true })
  await button.waitFor({ state: 'visible' })
  if (playing) {
    await page.waitForFunction(() => {
      const film = document.querySelector('.television-glass[data-ready] video')
      return film?.muted && !film.paused && film.videoWidth && film.readyState >= 2
    })
  }
  const changes = await page.evaluate(async () => {
    const read = () => {
      const film = document.querySelector('#tv-video')
      return {
        bay: document.querySelector('canvas[data-detail=bay]').toDataURL(),
        grip: document.querySelector('#grip').getAttribute('transform'),
        frames: film.getVideoPlaybackQuality().totalVideoFrames,
        seconds: film.currentTime,
      }
    }
    const a = read()
    await new Promise((resolve) => setTimeout(resolve, 900))
    const b = read()
    return {
      bay: a.bay !== b.bay,
      grip: a.grip !== b.grip,
      video: b.seconds > a.seconds && b.frames > a.frames,
      frames: b.frames - a.frames,
    }
  })
  console.log(playing ? '播放' : '静止', changes)
  for (const key of ['bay', 'grip', 'video']) assert.equal(changes[key], playing, key)
  if (!playing) {
    assert.equal(changes.frames, 0)
    assert.ok(await page.locator('#tv-video').evaluate((v) => v.paused))
  }
  return button
}

async function check(reducedMotion, width, height) {
  const page = await browser.newPage({ reducedMotion, viewport: { width, height } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  try {
    await page.goto(home.href, { waitUntil: 'domcontentloaded' })
    const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
    console.log(home.href, reducedMotion ?? '跟随系统', width, height, { reduced })
    if (reducedMotion !== null) assert.equal(reduced, reducedMotion === 'reduce')
    if (reduced) {
      const start = await sample(page, false)
      assert.ok(await page.locator('#tv-video').evaluate((v) => !v.src))
      await start.click()
    }
    const pause = await sample(page, true)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await sample(page, true)
    await pause.click()
    await sample(page, false)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await sample(page, false)
    await page.goto(new URL('?motion=on', home).href, { waitUntil: 'domcontentloaded' })
    await sample(page, true)
    assert.equal(page.url(), home.href)
    assert.deepEqual(errors, [])
  } finally {
    await page.close()
  }
}

try {
  await check(null, 1440, 900)
  await check('reduce', 320, 464)
  await check('no-preference', 1280, 720)
} finally {
  await browser.close()
}
