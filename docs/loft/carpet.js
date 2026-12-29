import { surfaceMatrix } from './compositions.js?v=15'

// Map closed lids onto the actual trapezoid. The third column describes
// the height of the opening lid, which pivots along the left edge.
export function fitCase(view, area, plan) {
  const [day, night] = view.querySelectorAll('picture img')
  let model = view.querySelector('.rug-model')
  if (!model) {
    model = document.createElement('div')
    model.className = 'rug-model'
    model.setAttribute('aria-hidden', 'true')
    model.innerHTML =
      '<div class="tray"><i></i></div><div class="jacket"><div class="paper"><b></b><b></b></div></div>'
    view.append(model)
  }
  const [[x, y]] = plan.jacket
  const w = 120,
    h = 159
  const S = area.scale
  const basis = new DOMMatrix(surfaceMatrix(plan.jacket, w, h))
  const lid = surfaceMatrix(plan.jacket.map(([a, b]) => [(a - x) * S, (b - y) * S]), w, h)
  lid[8] = .29 * S
  lid[9] = -.81 * S
  lid[10] = .6 * S
  Object.assign(model.style, {
    left: area.x + S * x + 'px',
    top: area.y + S * y + 'px',
    transform: 'matrix3d(' + lid + ')',
  })
  model.querySelectorAll('b').forEach((ink, i) => {
    const source = i ? night : day
    ink.style.cssText = 'width:' + plan.w + 'px;height:' + plan.h + 'px'
    ink.style.transform = basis.inverse().toString()
    ink.style.backgroundImage = 'url(' + JSON.stringify(source.currentSrc || source.src) + ')'
  })
}
