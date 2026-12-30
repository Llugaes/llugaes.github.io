import { GIFEncoder, quantize, applyPalette } from '../assets/art-study/vendor/gifenc-1.0.3.mjs'

// Keep the paper, stamp and QR the same colour across the whole loop.
// Backpressure lets the compositor reuse a single print-size buffer.
let table, gif, previous
self.onmessage=({data})=>{
  if (data.sample) {
    table=quantize(data.sample,253)
    table.push([16,36,56],[255,248,232])
    gif=GIFEncoder()
    self.postMessage({next:0})
    return
  }
  const {pixels,index,delay,last}=data
  const frame=applyPalette(pixels,table)
  // Leave unchanged pixels on the previous sheet. The first frame is
  // always opaque so every loop starts with a complete, scannable card.
  const delta=previous || frame
  if (previous) {
    for (let i=0;i<frame.length;i++) delta[i]=frame[i]===previous[i]?table.length:frame[i]
  }
  gif.writeFrame(delta,900,630,{
    palette:index===0?[...table,[0,0,0]]:null,delay,repeat:0,dispose:1,
    transparent:index>0,transparentIndex:table.length
  })
  previous=frame
  if (!last) return self.postMessage({next:index+1})
  gif.finish()
  const bytes=gif.bytes()
  self.postMessage({bytes},[bytes.buffer])
  self.close()
}
