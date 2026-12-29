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
  // One decision for the entire room. An old "on" (also written by the
  // cabinet) is not permission to ignore a newly enabled OS preference.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const keys = ['loft-light', 'loft-motion', 'loft-motion-reduced']
  // A visitor can step into a shared evening without changing the light
  // setting of their other pages or enabling motion or sound for them.
  const bay = new URL(location.href).searchParams.get('bay')
  let visit = /^(day|night)(-rain)?$/.test(bay) ? bay : ''
  if (visit.endsWith('-rain')) root.setAttribute('data-rain', '')
  const memory = new Map()
  function read(key) {
    if (memory.has(key)) return memory.get(key)
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  }
  function save(key, value) {
    try {
      localStorage.setItem(key, value)
      memory.delete(key)
    } catch {
      memory.set(key, value)
    }
  }
  function restore() {
    const dark = visit ? visit.startsWith('night') : read('loft-light') === 'off'
    const paused = read('loft-motion') === 'off'
    const followSystem = reduced.matches && read('loft-motion-reduced') !== 'on'
    const playing = !paused && !followSystem
    const light = dark ? 'off' : 'on'
    const motion = playing ? 'on' : 'off'
    if (root.dataset.light !== light) root.dataset.light = light
    if (root.dataset.motion !== motion) root.dataset.motion = motion
    root.toggleAttribute('data-motion-opt-in', reduced.matches && playing)
    for (const button of document.querySelectorAll('[data-switch-light], [data-lamp]')) {
      const label = dark ? '开灯，切换至浅色' : '关灯，切换至深色'
      button.title = label
      button.setAttribute('aria-label', label)
    }
    for (const button of document.querySelectorAll('[data-pause-scene]')) {
      const label = playing ? '暂停背景动画' : '开启动画'
      button.setAttribute('aria-label', label)
      if (playing) {
        button.title = label
        button.removeAttribute('aria-description')
      } else {
        const reason = followSystem && !paused ? '系统已减弱动态。' : ''
        button.title = reason + '让窗外、蛋白和电视一起动起来'
        button.setAttribute('aria-description', button.title)
      }
    }
  }
  function chooseMotion(play) {
    if (!play || reduced.matches) save('loft-motion-reduced', play ? 'on' : 'off')
    save('loft-motion', play ? 'on' : 'off')
  }
  // Consume a deliberate "play" link once. Reload/back must respect a
  // subsequent pause and keep any deep link, e.g. the poster or calendar.
  const url = new URL(location.href)
  if (url.searchParams.get('motion') === 'on' && window === window.top) {
    chooseMotion(true)
    url.searchParams.delete('motion')
    try {
      history.replaceState(history.state, '', url.href)
    } catch {}
  }
  restore()
  // A postcard changes this visit's view, leaving the receiver's saved
  // lamp and reduced-motion settings independent.
  window.addEventListener('loft:post-weather',e=>{
    if (!['day','night','rain'].includes(e.detail)) return
    visit = e.detail==='rain' ? (root.dataset.light==='off'?'night-rain':'day-rain') : e.detail
    restore()
  })
  reduced.addEventListener('change', restore)
  window.addEventListener('pageshow', restore)
  window.addEventListener('storage', (event) => {
    if (event.key === null || keys.includes(event.key)) restore()
  })
  document.addEventListener('DOMContentLoaded', restore)
  document.addEventListener('click', (event) => {
    const button = event.target.closest?.('[data-switch-light], [data-lamp], [data-pause-scene]')
    if (!button) return
    if (button.hasAttribute('data-pause-scene')) chooseMotion(root.dataset.motion === 'off')
    else {
      visit = ''
      save('loft-light', root.dataset.light === 'off' ? 'on' : 'off')
    }
    restore()
  })
})()
