import { escapeHTML as e } from '../content.js'
import { art, number } from './collection.js?v=15'
import { byStation, filmLabel } from './programs.js?v=15'
import { lineup, takeNext, station } from './furniture.js?v=20'
import { continuousPlayback } from './trailer.js?v=19'
import { cue } from './sound.js?v=20'

export function updateStackButton(parent) {
  const ids = lineup.ids
  const button = parent.querySelector('[data-enqueue]')
  const link = parent.querySelector('[data-list-link]')
  if (button) {
    const index = ids.indexOf(button.dataset.enqueue)
    const selected = index >= 0
    button.setAttribute('aria-pressed', String(selected))
    button.textContent = selected ? '已排 ' + (index + 1) : '接着放'
    button.title = selected ? '从片单移出' : '加到地毯的游戏堆里'
    button.setAttribute('aria-label', selected ? '已排第 ' + (index + 1) + '，点此移出片单' : '接着放')
  }
  if (link) {
    link.hidden = !ids.length
    link.textContent = '片单 ' + ids.length
  }
}

export function bindStackButton(parent) {
  const update = () => updateStackButton(parent)
  const toggle = (ev) => {
    const button = ev.target.closest('[data-enqueue]')
    if (!button) return
    const id = button.dataset.enqueue
    if (lineup.remove(id)) cue('key', .22)
    else if (lineup.add(id)) cue('plastic', .27)
  }
  parent.addEventListener('click', toggle)
  lineup.addEventListener('change', update)
  return () => {
    parent.removeEventListener('click', toggle)
    lineup.removeEventListener('change', update)
  }
}

// Preserve native horizontal scrolling everywhere on touch except the
// numbered tab. During a drag only the preview moves, never the play order.
function arrangeCases(row) {
  let drag, ignored, frame
  function reset() {
    if (!drag) return
    cancelAnimationFrame(frame)
    const { items, button, pointer, moved } = drag
    drag = null
    if (moved) {
      ignored = button
      row.removeAttribute('data-arranging')
      for (const el of items) {
        el.style.removeProperty('translate')
        el.removeAttribute('data-raised')
      }
    }
    if (button.hasPointerCapture(pointer)) button.releasePointerCapture(pointer)
  }
  function slide() {
    const { items, from, pitch, x, start, scroll } = drag
    const bounds = row.getBoundingClientRect()
    const edge = x < bounds.left + 26 ? -1 : x > bounds.right - 26 ? 1 : 0
    const old = row.scrollLeft
    if (edge) row.scrollLeft += 9 * edge
    const distance = x - start + row.scrollLeft - scroll
    const to = Math.max(0, Math.min(items.length - 1, from + Math.round(distance / pitch)))
    if (to !== drag.to) {
      for (const [i, el] of items.entries()) {
        if (i !== from) el.style.translate = (from < i && i <= to ? -pitch : to <= i && i < from ? pitch : 0) + 'px 0'
      }
      cue('key', .14, 0, 0, 1.08)
    }
    drag.to = to
    items[from].style.translate = distance + 'px -4px'
    if (row.scrollLeft !== old) frame = requestAnimationFrame(slide)
  }
  row.onpointerdown = (ev) => {
    if (drag || !ev.isPrimary || ev.button || ev.ctrlKey || ev.metaKey) return
    ignored = null
    const button = ev.target.closest('.put-in')
    const items = [...row.children]
    if (!button || items.length < 2 || (ev.pointerType === 'touch' && !ev.target.closest('i'))) return
    const from = items.indexOf(button.closest('li'))
    drag = { button, items, from, to: from, start: ev.clientX, scroll: row.scrollLeft, pointer: ev.pointerId,
      pitch: items[1].offsetLeft - items[0].offsetLeft }
    button.setPointerCapture(ev.pointerId)
  }
  row.onpointermove = (ev) => {
    if (drag?.pointer !== ev.pointerId) return
    if (!drag.moved) {
      if (Math.abs(ev.clientX - drag.start) < 7) return
      drag.moved = true
      row.setAttribute('data-arranging','')
      drag.items[drag.from].setAttribute('data-raised','')
      cue('plastic', .21)
    }
    drag.x = ev.clientX
    cancelAnimationFrame(frame)
    slide()
  }
  row.onpointerup = (ev) => {
    if (drag?.pointer !== ev.pointerId) return
    const { moved, from, to, items } = drag
    const rect = row.getBoundingClientRect()
    reset()
    if (moved && ev.clientY >= rect.top && ev.clientY <= rect.bottom) {
      lineup.move(items[from].dataset.station, to)
      cue('slide', .2)
    }
  }
  row.onpointercancel = row.onlostpointercapture = (ev) => {
    if (drag?.pointer === ev.pointerId) reset()
  }
  const cancel = (ev) => {
    if (drag && ev.key === 'Escape') {
      ev.preventDefault()
      reset()
    }
  }
  window.addEventListener('keydown', cancel)
  window.addEventListener('blur', reset)
  row.addEventListener('click', (ev) => {
    if (ev.detail && ignored?.contains(ev.target)) {
      ev.preventDefault()
      ev.stopImmediatePropagation()
      ignored = null
    }
  }, true)
  return { reset, dispose() {
    reset()
    window.removeEventListener('keydown', cancel)
    window.removeEventListener('blur', reset)
  } }
}

// Leave the recent activity and its own navigation in place below the stack.
// Each operation is also a plain button, so touch and keyboard need no drag.
export function showLineup(desk, ui) {
  const tray = document.createElement('section')
  tray.className = 'on-the-rug'
  tray.setAttribute('aria-label', '地毯上的片单')
  tray.innerHTML = '<header><h3>接着放 <small aria-live="polite"></small></h3>' +
    '<button type="button" data-hold></button><a href="#shelf">再挑一盒 ↗</a></header>' +
    '<ol></ol>'
  const count = tray.querySelector('small')
  const hold = tray.querySelector('[data-hold]')
  const row = tray.querySelector('ol')
  const gesture = arrangeCases(row)
  function draw() {
    gesture.reset()
    if (!lineup.first) {
      if (tray.contains(document.activeElement)) desk.querySelector('.profile-links a')?.focus()
      tray.remove()
      return
    }
    if (!tray.isConnected) desk.prepend(tray)
    const ids = lineup.ids
    const focused = row.contains(document.activeElement) ? document.activeElement : null
    const focusId = focused?.closest('li')?.dataset.station
    const oldIndex = focused ? [...row.children].indexOf(focused.closest('li')) : -1
    const oldOffsets = new Map([...row.children].map((el) => [el.dataset.station, el.offsetLeft]))
    const manual = !continuousPlayback() || station() < 0
    count.textContent = ids.length + ' 盒' + (manual ? '　·　点封面放映' : lineup.paused ? '　·　已暂停' : '')
    hold.hidden = manual
    hold.textContent = lineup.paused ? '继续接播' : '暂停接播'
    row.innerHTML = ids.map((id, i) => {
      const film = byStation.get(id)
      const title = e(film.title)
      return '<li data-station="' + id + '"><button type="button" class="put-in" aria-label="现在放《' +
        title + '》' + e(filmLabel(film)) + '" title="现在放《' + title + '》">' +
        '<img alt="" loading="lazy" draggable="false" src="' + e(art(film.gameId)) + '">' +
        '<i title="拖动序号调整顺序">' + number(i + 1) + '</i><span>' + e(filmLabel(film)) + '</span><b>' + title + '</b></button>' +
        '<div><button type="button" data-first ' + (i ? '' : 'disabled ') + 'aria-label="把《' + title +
        '》排到最前">' + (i ? '移到最前' : '下一盒') + '</button>' +
        '<button type="button" data-remove aria-label="移出《' + title + '》">移出</button></div></li>'
    }).join('')
    if (focused) {
      const newIndex = ids.includes(focusId) ? ids.indexOf(focusId) : Math.min(ids.length - 1, oldIndex)
      const selector = focused.matches('[data-remove]') ? '[data-remove]' : '.put-in'
      row.children[newIndex].querySelector(selector).focus({ preventScroll: true })
      row.children[newIndex].scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
    if (ui.motion()) for (const el of row.children) {
      const previous = oldOffsets.get(el.dataset.station)
      if (previous == null || previous === el.offsetLeft) continue
      // Leave the action row under the finger when two boxes are removed
      // in quick succession. Only the jacket slides into its new slot.
      el.querySelector('.put-in').animate([{ translate: previous - el.offsetLeft + 'px 0', rotate:'-3deg' },
        { translate: '0 0', rotate:'0deg' }], { duration: 370, easing: 'cubic-bezier(.18,.8,.27,1)' })
    }
  }
  function move(id, to) {
    if (lineup.move(id, to)) cue('slide', .22)
  }
  hold.onclick = () => {
    lineup.hold(!lineup.paused)
    cue('key', .2)
  }
  // On a touch screen the first tap after a scroll or a reorder can deliver
  // both touch events but no compatibility click. Only take over a stationary
  // single-finger tap on a row action. Swipes still belong to the scroller.
  let tap
  row.addEventListener('touchstart', (ev) => {
    const button = ev.target.closest('[data-remove],[data-first]')
    tap = button && !button.disabled && ev.touches.length === 1
      ? { button, finger: ev.touches[0] } : null
  }, { passive: true })
  function moved(finger) {
    return !finger || finger.identifier !== tap.finger.identifier ||
      Math.hypot(finger.clientX - tap.finger.clientX, finger.clientY - tap.finger.clientY) > 10
  }
  row.addEventListener('touchmove', (ev) => {
    if (tap && (ev.touches.length !== 1 || moved(ev.touches[0]))) tap = null
  }, { passive: true })
  row.addEventListener('touchcancel', () => { tap = null }, { passive: true })
  row.addEventListener('touchend', (ev) => {
    const button = tap && !ev.touches.length && !moved(ev.changedTouches[0]) && tap.button
    tap = null
    if (!button || !ev.cancelable || !row.contains(button)) return
    ev.preventDefault()
    button.click()
  }, { passive: false })
  row.onclick = (ev) => {
    const item = ev.target.closest('li')
    const button = ev.target.closest('button')
    if (!button || !item) return
    const id = item.dataset.station
    if (button.hasAttribute('data-remove')) {
      if (lineup.remove(id)) cue('key', .22)
    } else if (button.hasAttribute('data-first')) move(id, 0)
    else if (navigator.connection?.saveData) {
      // Data Saver blocks all background video, even an intentional insert.
      // The foreground TV belongs to the visitor who just chose this box.
      ui.open('#tv=' + id)
      takeNext(id, true)
    } else if (takeNext(id, true)) {
      ui.close()
      document.querySelector('.panorama').dispatchEvent(new CustomEvent('loft:cartridge', { detail: { insert: true } }))
    }
  }
  row.onkeydown = (ev) => {
    if (!ev.target.matches('.put-in') || ev.altKey || ev.ctrlKey || ev.metaKey ||
        !['ArrowLeft','ArrowRight'].includes(ev.key)) return
    ev.preventDefault()
    const id = ev.target.closest('li').dataset.station
    move(id, lineup.ids.indexOf(id) + (ev.key === 'ArrowLeft' ? -1 : 1))
  }
  draw()
  lineup.addEventListener('change', draw)
  return () => {
    gesture.dispose()
    lineup.removeEventListener('change', draw)
  }
}
