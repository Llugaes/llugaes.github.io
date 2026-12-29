import { byStation } from './programs.js?v=15'

// The shelf and the television refer to the same box. A recording and its
// trailer are different screenings, even when both live in that one box.
export class Lineup extends EventTarget {
  #ids
  #paused
  constructor(ids = [], paused = false) {
    super()
    this.#ids = Array.isArray(ids) ? [...new Set(ids.filter((id) => byStation.has(id)))] : []
    this.#paused = !!this.#ids.length && paused === true
  }
  get ids() { return this.#ids.slice() }
  get first() { return byStation.get(this.#ids[0]) }
  get paused() { return this.#paused }
  #changed() {
    if (!this.#ids.length) this.#paused = false
    this.dispatchEvent(new Event('change'))
    return true
  }
  add(id) {
    if (!byStation.has(id) || this.#ids.includes(id)) return false
    this.#ids.push(id)
    return this.#changed()
  }
  remove(id) {
    const index = this.#ids.indexOf(id)
    if (index < 0) return false
    this.#ids.splice(index, 1)
    return this.#changed()
  }
  move(id, to) {
    const from = this.#ids.indexOf(id)
    if (from < 0 || from === to || !Number.isInteger(to) || to < 0 || to >= this.#ids.length) return false
    this.#ids.splice(from, 1)
    this.#ids.splice(to, 0, id)
    return this.#changed()
  }
  hold(paused) {
    if (!this.#ids.length || this.#paused === paused) return false
    this.#paused = paused
    return this.#changed()
  }
}
