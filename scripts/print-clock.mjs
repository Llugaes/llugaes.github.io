// Give decoders without a frame API more time between adjacent pictures.
// Only the two timescale fields change. No transcoding or added samples.
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { byStation } from '../docs/loft/programs.js?v=15'
import { printScale } from '../docs/loft/stills.js?v=35'

export function printClock(original) {
  const bytes=Buffer.from(original)
  const changed=[]
  function visit(first,last) {
    let at=first
    while (at<last) {
      if (last-at<8) throw Error('truncated MP4 header')
      const size=bytes.readUInt32BE(at), type=bytes.toString('ascii',at+4,at+8)
      if (size<8 || at+size>last) throw Error('invalid MP4 box')
      if (['moov','trak','mdia'].includes(type)) visit(at+8,at+size)
      if (type==='mvhd' || type==='mdhd') {
        if (size<28 || bytes[at+8]!==0) throw Error('unsupported clock header')
        const offset=at+20
        const scale=bytes.readUInt32BE(offset)
        if (!scale || scale%printScale) throw Error('incompatible clock scale')
        bytes.writeUInt32BE(scale/printScale,offset)
        changed.push(type)
      }
      at+=size
    }
  }
  visit(0,bytes.length)
  if (changed.join()!=='mvhd,mdhd') throw Error('expected one video track')
  return bytes
}

export const directory=new URL('../docs/loft/replays/',import.meta.url)
export const sources=[...byStation.values()].flatMap(film=>{
  const match=film.src?.match(/^\.\/loft\/replays\/([a-z]+\.mp4)$/)
  return match ? [match[1]] : []
})
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  await mkdir(new URL('print/',directory),{recursive:true})
  for (const name of sources) {
    const bytes=printClock(await readFile(new URL(name,directory)))
    const target=new URL('print/'+name,directory)
    const prev=await readFile(target).catch(error=>{
      if (error.code!=='ENOENT') throw error
    })
    if (prev?.equals(bytes)) continue
    if (prev) throw Error('取帧文件与新素材不一致。请核对原片和取帧文件，移走旧的取帧文件后重新生成。文件为 '+target.pathname)
    await writeFile(target,bytes,{flag:'wx'})
    console.log(name,bytes.length)
  }
}
