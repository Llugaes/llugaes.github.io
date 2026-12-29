// The six spines are ordered references to real boxes. A visitor may
// exchange two, or bring a new game from the full library into one slot.
export function unpack(text) {
  if (typeof text !== 'string' || text.length > 665) return null
  const row = text.split('.')
  return row.length === 6 && new Set(row).size === 6 &&
    row.every(id => /^(?:steam|psn|switch)-[a-z0-9-]{1,100}$/.test(id)) ? row : null
}
export function seat(row, id, index) {
  if (!Number.isInteger(index) || index < 0 || index >= row.length || row[index] === id) return row
  const at = row.indexOf(id)
  const next = [...row]
  if (at >= 0) next[at] = row[index]
  next[index] = id
  return next
}
export function placeAt(rect, x) {
  return Math.min(5, Math.max(0, Math.floor(6 * (x - rect.left) / Math.max(1,rect.width))))
}
export function resolveRow(requested, saved, original, lookup) {
  return [requested, saved].find(row => row?.every(id => lookup(id))) || original
}
