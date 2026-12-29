import { dayLink, dayOf, openingLine } from './dates.js?v=31'

// For this entry the first five prints include save and completion screens.
// Lead with the blue cavern, keeping all the other shots in reach.
const firstPrint = new Map([['steam-1030300','steam-3566322202']])

// Prefer a print taken on the train ticket's date. Otherwise the print
// retains its own caption/date, even if it was taken years later.
export function memento(entry, date, preferred) {
  const photos = entry.game.shots || []
  const today = photos.filter(s=>dayOf(s.date)===date)
  const at = today.findIndex(s=>s.id===firstPrint.get(entry.game.id))
  if (at>0) today.unshift(...today.splice(at,1))
  const prints = [...today,...photos.filter(s=>dayOf(s.date)!==date)]
  const shot = prints.find(s=>s.id===preferred) || prints[0]
  return { lead:openingLine(entry), excerpt:!entry.text, prints, shot }
}

// Dates and article links are exactly those of the tear-off calendar.
// Each authored review is a stop. Photos never create extra train journeys.
export function timetable(pages) {
  const years = [], stops = [], byId = new Map()
  for (const page of [...pages].sort((a,b) => a.date.localeCompare(b.date))) {
    const date = dayOf(page.date)
    if (!date) continue
    const label = date.slice(0,4)
    for (const item of page.items) {
      if (item.shot || byId.has(item.id) || !item.game?.id) continue
      if (years.at(-1)?.label !== label) years.push({label, visits:[]})
      const year = years.at(-1)
      const stop = {
        id:item.id, game:item.game, date, href:item.href, day:dayLink(date,item.id), entry:item,
        year:years.length-1, at:year.visits.length, index:stops.length
      }
      byId.set(stop.id,stop)
      year.visits.push(stop)
      stops.push(stop)
    }
  }
  function move(from, key) {
    if (!stops.length) return null
    if (key==='Home') return stops[0]
    if (key==='End' || !from) return stops.at(-1)
    if (key==='ArrowLeft' || key==='ArrowRight') {
      const next = from.index + (key==='ArrowLeft'?-1:1)
      return stops[(next+stops.length)%stops.length]
    }
    if (key==='ArrowDown' || key==='ArrowUp') {
      const next = from.year + (key==='ArrowUp'?-1:1)
      const group = years[(next+years.length)%years.length].visits
      return group[Math.min(from.at, group.length-1)]
    }
    return from
  }
  return {years, stops, byId, move}
}
export function markAt(x, left, width, total) {
  if (total<2 || width<=0) return 0
  return Math.min(total-1, Math.max(0, Math.round((x-left)/width*(total-1))))
}
export function bridgePosition(mark, total) {
  // Stop short of the abutments. The short vertical layout still needs
  // room for both cars between the hillside and the TV.
  return total<2 ? 0 : (mark/(total-1)-.5)*154
}
