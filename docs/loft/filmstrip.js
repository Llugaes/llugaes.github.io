import { validId } from './collection.js?v=15'

// Use exactly the same stable order on the wall, in the album and on screen.
export function photographs(catalog) {
  return catalog.flatMap(g => g.shots).sort((a,b) => b.date.localeCompare(a.date))
}

// Only resolve local catalogue IDs, never a filename or URL from a link.
export function slideIndex(photos, id) {
  return validId(id) ? photos.findIndex(p => p.id === id) : -1
}

export function reelAt(photos, index) {
  if (!photos[index]) return []
  const n = photos.length
  return [photos[(index+n-1)%n], photos[index], photos[(index+1)%n]]
}

// Count the detents from where the finger first touched the film, not
// from the latest pointer event. The same path works at any input rate.
export function winding(width, distance, previous) {
  const step = Math.max(34, Math.min(110, width / 4))
  const travel = distance / step
  const count = Math.abs(travel - previous) < .57 ? previous : Math.round(travel)
  return { count, offset: Math.max(-1, Math.min(1, (count - travel) * 1.8)) }
}
