import {attachRoomMotion} from '../art-study-room-motion.js?v=9'
import {attachTV} from '../art-study-video.js?v=9'
import {startAtmosphere} from './legacy-atmosphere.js?v=8'
const boot=()=>{
const root=document.documentElement,house=document.querySelector('.legacy-house')
if(!house)return
  const scene=house.querySelector('.legacy-scene')
  const fitScene=()=>{
    const ratio=innerWidth/Math.max(1,innerHeight)
    if(ratio<.82){
      const width=ratio<.56?720:Math.max(560,Math.min(900,956*ratio)),x=ratio<.56?310:320
      scene.setAttribute('viewBox',`${x} 0 ${width} 956`)
    }else scene.setAttribute('viewBox','0 0 1536 956')
  }
  fitScene();addEventListener('resize',fitScene,{passive:true})
  document.body.classList.add('full','enhanced')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),quiet=()=>document.hidden||root.dataset.motion==='off'||reduced.matches
  const atmosphere=startAtmosphere(house,{quiet}),motion=attachRoomMotion(quiet),tv=attachTV(quiet,{autoplay:true})
  const update=()=>{motion?.sync?.();tv?.sync?.()}
  new MutationObserver(update).observe(root,{attributes:true,attributeFilter:['data-light','data-motion']});reduced.addEventListener('change',update);document.addEventListener('visibilitychange',update)
  window.addEventListener('pagehide',()=>{atmosphere.stop();removeEventListener('resize',fitScene)},{once:true})
  window.liveHouseDiagnostics={motion:()=>window.artRoomMotionDiagnostics,tv:()=>window.artTVDiagnostics}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true})
else boot()
