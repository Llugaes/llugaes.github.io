import { fetchLiveJournal, loadFallbackJournal } from '../content.js'
import { playerHTML, postsHTML, nowURL, checkActivity } from './feed.mjs?v=14'

const $ = (selector) => document.querySelector(selector)
let storage
try {
  storage = localStorage
} catch {}
const cachedImages = (selector) =>
  Object.fromEntries(
    [...document.querySelectorAll(selector)].flatMap((card) => {
      const img = card.querySelector('img')
      return img ? [[card.dataset.key, img.getAttribute('src')]] : []
    })
  )
const staticGames = cachedImages('.now-game')
const staticCovers = cachedImages('.post')
const controller = new AbortController()
const timeout = setTimeout(() => controller.abort(), 6500)
const online = fetch(nowURL, { cache: 'no-cache', credentials: 'omit', signal: controller.signal })
  .then((response) => {
    if (!response.ok) throw Error('activity')
    return response.json()
  })
  .then(checkActivity)
  .catch(() => null)
  .finally(() => clearTimeout(timeout))

function guardImage(img) {
  if (img.naturalWidth && img.naturalWidth / img.naturalHeight < 1.45 && img.closest('.now-art')) {
    img.parentElement.classList.add('square')
    const backdrop = img.cloneNode(false)
    backdrop.className = 'backdrop'
    img.before(backdrop)
  }
}
function decorate(node) {
  for (const image of node.querySelectorAll('img')) {
    const failed = () => {
      const backup = staticGames[image.closest('.now-game')?.dataset.key]
      if (backup && image.getAttribute('src') !== backup) {
        image.addEventListener('error', failed, { once: true })
        image.src = backup
        return
      }
      image.hidden = true
      image.parentElement.classList.add('no-art')
    }
    image.addEventListener('error', failed, { once: true })
    if (image.complete && image.naturalWidth) guardImage(image)
    else {
      image.addEventListener('load', () => guardImage(image), { once: true })
      if (image.complete) {
        image.removeEventListener('error', failed)
        failed()
      }
    }
  }
}
let games = []
let library = null
let loading = true
export const loadingLibrary = () => loading
export function journalForGame() {
  return library
}
let activity = null
let source = 'embedded'
function drawLive() {
  if (!activity || $('#now').contains(document.activeElement)) return
  $('#now').innerHTML = playerHTML(activity, games)
  decorate($('#now'))
  $('#now').dataset.source = 'profile'
}
function render(snapshot) {
  if (source === 'live') return
  games = snapshot.games
  library = snapshot
  source = snapshot.mode
  window.dispatchEvent(new Event('loft:library'))
  if (!$('#entries').contains(document.activeElement) && games.some((g) => g.authoredDate)) {
    $('#entries').innerHTML = postsHTML(games, staticCovers)
    decorate($('#entries'))
    $('#entries').dataset.source = source
  }
  drawLive()
}
decorate($('#now'))
decorate($('#entries'))
online.then((now) => {
  if (!now) return
  const existing = $('#now time')?.dateTime
  if (existing && existing > now.day) return
  activity = now
  drawLive()
})
const controllerSnapshot = new AbortController()
const snapshotTimeout = setTimeout(() => controllerSnapshot.abort(), 5600)
Promise.allSettled([
  loadFallbackJournal((url) => fetch(url, { signal: controllerSnapshot.signal }), storage)
    .then(render)
    .finally(() => clearTimeout(snapshotTimeout)),
  fetchLiveJournal(fetch, storage).then(render).catch(() => {
    $('#feed-note').hidden = false
    $('#feed-note').textContent = '暂时连不上游戏柜，显示上次保存的记录。'
  }),
]).then(() => {
  loading = false
  if (source !== 'live') window.dispatchEvent(new Event('loft:library'))
})

const reel = $('.reel'),
  slides = [...reel.children]
if (slides.length > 1) {
  let index = 0
  const show = (offset) => {
    index = (index + offset + slides.length) % slides.length
    slides.forEach((slide, n) => {
      slide.hidden = index !== n
    })
    if (offset && document.documentElement.dataset.motion === 'on') {
      const picture = slides[index].querySelector('a')
      picture
        .getAnimations()
        .filter((animation) => animation.id === 'turn-print')
        .forEach((animation) => animation.cancel())
      picture.animate(
        [
          {
            transform:
              'perspective(980px) rotateY(' +
              -23 * offset +
              'deg) translateX(' +
              offset * 7 +
              '%) translateZ(-48px)',
            opacity: 0.36,
          },
          {
            transform: 'perspective(980px) rotateY(' + 2 * offset + 'deg) translateZ(6px)',
            opacity: 1,
            offset: 0.72,
          },
          { transform: 'perspective(980px) rotateY(0deg)' },
        ],
        { id: 'turn-print', duration: 550, easing: 'cubic-bezier(.21,.74,.17,1)' }
      )
    }
    $('#frame-counter').textContent =
      `${String(index + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`
  }
  $('.film-nav').hidden = false
  document
    .querySelectorAll('[data-step]')
    .forEach((btn) => btn.addEventListener('click', () => show(Number(btn.dataset.step))))
  $('#frames').addEventListener('keydown', (e) => {
    if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return
    e.preventDefault()
    show(e.key === 'ArrowRight' ? 1 : -1)
    if (reel.contains(e.target)) slides[index].querySelector('a')?.focus({ preventScroll: true })
  })
  let start
  reel.addEventListener(
    'touchstart',
    (e) => {
      start = e.touches.length === 1 && e.touches[0]
    },
    { passive: true }
  )
  reel.addEventListener(
    'touchend',
    (e) => {
      if (!start || e.touches.length || window.visualViewport?.scale > 1) return
      const p = e.changedTouches[0],
        dx = p.clientX - start.clientX
      if (Math.abs(dx) > 44 && Math.abs(dx) > 1.5 * Math.abs(p.clientY - start.clientY)) show(dx > 0 ? -1 : 1)
      start = null
    },
    { passive: true }
  )
  show(0)
}
let toastTimer
for (const btn of document.querySelectorAll('[data-copy]')) {
  btn.hidden = false
  btn.addEventListener('click', async () => {
    const value = btn.dataset.copy
    try {
      await navigator.clipboard.writeText(value)
      $('#copied').textContent = `已复制「${value}」，去微信搜索即可`
    } catch {
      const range = document.createRange()
      range.selectNodeContents(btn.parentElement.querySelector('h3'))
      const selection = getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      $('#copied').textContent = '已选中名称，请复制后在微信里搜索'
    }
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => {
      $('#copied').textContent = ''
    }, 3700)
  })
}
