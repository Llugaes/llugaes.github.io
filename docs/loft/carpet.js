// The lid pivots about the spine in the illustration. The first two columns
// of the frame are the painted edges of the box; the third is its normal.
export function fitCase(view, area, portrait) {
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
  const [x, y, u, v, s, t] = portrait ? [187, 1227, 106, -5, 63, 94] : [825, 653, 121, -3, 65, 106]
  const w = 120,
    h = 159
  const [a, b, c, d] = [u / w, v / w, s / h, t / h]
  const S = area.scale
  const basis = new DOMMatrix([a, b, c, d, x, y])
  Object.assign(model.style, {
    left: area.x + S * x + 'px',
    top: area.y + S * y + 'px',
    transform:
      'matrix3d(' +
      [a * S, b * S, -0.55 * S, 0, c * S, d * S, 0.72 * S, 0, 0.315 * S, -0.81 * S, 0.6 * S, 0, 0, 0, 0, 1] +
      ')',
  })
  model.querySelectorAll('b').forEach((ink, i) => {
    const source = i ? night : day
    ink.style.cssText = 'width:' + (portrait ? 1122 : 1983) + 'px;height:' + (portrait ? 1402 : 793) + 'px'
    ink.style.transform = basis.inverse().toString()
    ink.style.backgroundImage = 'url(' + JSON.stringify(source.currentSrc || source.src) + ')'
  })
}
