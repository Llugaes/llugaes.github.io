;(() => {
  const root = document.documentElement
  // Listen before the SVG is parsed. A single missing layer should never
  // leave a disembodied head or hands floating above the chair.
  document.addEventListener(
    'error',
    (event) => {
      const scene = event.target.closest?.('svg.lounger')
      if (!scene || event.target.localName !== 'image') return
      if (scene.hasAttribute('data-damaged')) {
        if (event.target.id === 'cat-still') scene.style.visibility = 'hidden'
        return
      }
      scene.setAttribute('data-damaged', '')
      const image = document.createElementNS(scene.namespaceURI, 'image')
      Object.entries({
        id: 'cat-still',
        x: -40,
        y: -60,
        width: 1280,
        height: 1400,
        href: './loft/bay/lounger-still.webp',
      }).forEach(([key, value]) => image.setAttribute(key, value))
      scene.append(image)
    },
    true
  )
  const keys = ['loft-light', 'loft-motion']
  const stored = new Set()
  function apply(key, value) {
    const name = key === 'loft-light' ? 'light' : 'motion'
    const next = value === 'off' ? 'off' : 'on'
    if (root.dataset[name] !== next) root.dataset[name] = next
    const selector = name === 'light' ? '[data-switch-light], [data-lamp]' : '[data-pause-scene]'
    for (const button of document.querySelectorAll(selector)) {
      const label =
        name === 'motion'
          ? next === 'off'
            ? '播放背景动画'
            : '暂停背景动画'
          : next === 'off'
            ? '开灯，切换至浅色'
            : '关灯，切换至深色'
      button.setAttribute('title', label)
      button.setAttribute('aria-label', label)
    }
  }
  function restore() {
    for (const key of keys) {
      let value = root.dataset[key === 'loft-light' ? 'light' : 'motion']
      try {
        if (!stored.has(key)) value = localStorage.getItem(key)
      } catch {}
      apply(key, value)
    }
  }
  restore()
  window.addEventListener('pageshow', restore)
  window.addEventListener('storage', (event) => {
    if (event.key === null) restore()
    else if (keys.includes(event.key)) apply(event.key, event.newValue)
  })
  document.addEventListener('DOMContentLoaded', restore)
  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-switch-light], [data-lamp], [data-pause-scene]')
    if (!button) return
    const name = button.hasAttribute('data-pause-scene') ? 'motion' : 'light'
    const key = 'loft-' + name,
      value = root.dataset[name] === 'off' ? 'on' : 'off'
    apply(key, value)
    try {
      localStorage.setItem(key, value)
      stored.delete(key)
    } catch {
      stored.add(key)
    }
  })
})()
