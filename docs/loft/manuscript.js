import { JOURNAL_BASE, escapeHTML as e, gameLink } from '../content.js'

// Only the book's own assets can be embedded. Other markup stays text.
function illustration(path, alt) {
  if (!/^\/?media\/reviews\/(?:[\w-]+\/)*[\w.-]+\.(?:webp|png|jpe?g)$/i.test(path) || path.includes('..'))
    return e(alt)
  const url = new URL(path.replace(/^\//, ''), JOURNAL_BASE)
  const height = path.endsWith('review-late-spoiler-collage.webp') ? 1353 : path.endsWith('-collage.webp') ? 752 : 900
  return '<a class="plate" href="' + e(url) + '" target="_blank" rel="noopener noreferrer"><img loading="lazy" ' +
    'width="1600" height="' + height + '" alt="' + e(alt) + '" src="' + e(url) + '"></a>'
}
function paragraphs(raw) {
  return raw.trim().split(/\n{2,}/).map((s) => {
    const picture = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(s)
    if (picture) return illustration(picture[2], picture[1])
    const text = e(s)
      .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
      .replace(/~~([^~\n]+)~~/g, '<s>$1</s>')
    if (/^#{1,5} /.test(text)) return '<h4>' + text.replace(/^#+ /, '') + '</h4>'
    return '<p>' + text.replaceAll('\n', '<br>') + '</p>'
  }).join('')
}
const spoiler = (heading, text) => '<details class="spoiler"><summary>' + e(heading) + '</summary>' + text + '</details>'
export function manuscript(game) {
  const review = game.review
  const raw = (review?.text || game.excerpt || '').replace(/\r/g, '')
  if (review?.format !== 'markdown') return raw.split(/(\[spoiler\][\s\S]*?\[\/spoiler\])/gi).map((part,i) => {
    const text = e(i % 2 ? part.slice(9,-10) : part).replaceAll('\n','<br>')
    return i % 2 ? spoiler('下文有剧透，展开阅读', text) : '<p>' + text + '</p>'
  }).join('')
  return raw.split(/(?=^##\s+)/m).map((section) => {
    const heading = /^##\s+([^\n]+)/.exec(section)
    return heading?.[1].includes('剧透')
      ? spoiler(heading[1], paragraphs(section.slice(heading[0].length)))
      : paragraphs(section)
  }).join('')
}
export function originalArticle(game) {
  const r = game.review
  if (!r) return gameLink(game.id)
  return gameLink(game.id) + '&read=' + r.index + (r.id ? '&post=' + encodeURIComponent(r.id) : '')
}
