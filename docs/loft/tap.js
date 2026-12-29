// After a swipe Chromium may deliver a full touch sequence but suppress
// the next compatibility click. Only own stationary, single-finger taps.
export function tapActions(container, selector) {
  let tap
  container.addEventListener('touchstart', (ev) => {
    const button = ev.target.closest(selector)
    tap = button && !button.disabled && ev.touches.length === 1
      ? { button, finger: ev.touches[0], at: ev.timeStamp } : null
  }, { passive: true })
  function moved(finger) {
    return !finger || finger.identifier !== tap.finger.identifier ||
      Math.hypot(finger.clientX - tap.finger.clientX, finger.clientY - tap.finger.clientY) > 10
  }
  container.addEventListener('touchmove', (ev) => {
    if (tap && (ev.touches.length !== 1 || moved(ev.touches[0]))) tap = null
  }, { passive: true })
  container.addEventListener('touchcancel', () => { tap = null }, { passive: true })
  container.addEventListener('touchend', (ev) => {
    const button = tap && !ev.touches.length && !moved(ev.changedTouches[0]) && tap.button
    const short = tap && ev.timeStamp - tap.at < 550
    tap = null
    if (!button || !ev.cancelable || ev.defaultPrevented || !container.contains(button)) return
    ev.preventDefault()
    if (short) button.click()
  }, { passive: false })
}
