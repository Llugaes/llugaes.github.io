const TAU=Math.PI*2
export function startAtmosphere(root,{quiet}={}){
  const canvas=root.querySelector('.legacy-atmosphere')
  if(!canvas)return {stop(){}}
  const ctx=canvas.getContext('2d')
  let raf=0,last=0,light=0,goal=0
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  function resize(){const r=root.getBoundingClientRect();const d=Math.min(2,devicePixelRatio||1);canvas.width=Math.max(1,Math.round(r.width*d));canvas.height=Math.max(1,Math.round(r.height*d));canvas.style.width=r.width+'px';canvas.style.height=r.height+'px'}
  function draw(now){
    raf=0
    const r=root.getBoundingClientRect()
    goal=document.documentElement.dataset.light==='off'?1:0
    light+=(goal-light)*(1-Math.exp(-Math.min(80,now-last||16)/1000*2.1))
    last=now
    const sx=canvas.width/r.width,sy=canvas.height/r.height
    ctx.setTransform(sx,0,0,sy,0,0);ctx.clearRect(0,0,r.width,r.height)
    if(!quiet?.()&&!reduced.matches){
      const t=now/1000,w=r.width,h=r.height,drift=Math.sin(t*.07)*w*.012
      const wash=ctx.createRadialGradient(w*.51+drift,h*.47,0,w*.51+drift,h*.47,w*.46)
      wash.addColorStop(0,light?'rgba(91,120,255,.035)':'rgba(255,205,115,.065)');wash.addColorStop(1,'rgba(0,0,0,0)')
      ctx.fillStyle=wash;ctx.fillRect(0,0,w,h)
      if(light>.01){
        ctx.globalAlpha=.08+.18*light
        ctx.fillStyle='#0b174d'
        ctx.fillRect(0,0,w,h)
        ctx.globalCompositeOperation='screen'
        ctx.globalAlpha=.2+.12*light
        const nightGlow=ctx.createRadialGradient(w*.7,h*.42,0,w*.7,h*.42,w*.33)
        nightGlow.addColorStop(0,'#6f86ff');nightGlow.addColorStop(1,'rgba(47,63,148,0)')
        ctx.fillStyle=nightGlow;ctx.fillRect(0,0,w,h)
        ctx.globalAlpha=.55
        for(let i=0;i<18;i++){
          const x=(i*97+t*(3+i%4))%w,y=88+(i*53)%Math.max(180,h*.34),pulse=.35+.65*(.5+.5*Math.sin(t*(1.4+i*.09)+i))
          ctx.fillStyle=`rgba(255,246,190,${.3*pulse})`;ctx.beginPath();ctx.arc(x,y,1.1+(i%3)*.45,0,TAU);ctx.fill()
        }
        ctx.globalCompositeOperation='source-over'
        ctx.globalAlpha=.28+.12*Math.sin(t*1.7)
        for(const [x,y,radius] of [[1218,300,52],[1240,474,42],[1170,704,44]]){
          const gx=x*w/1536,gy=y*h/956,gr=radius*w/1536
          const glow=ctx.createRadialGradient(gx,gy,0,gx,gy,gr)
          glow.addColorStop(0,'rgba(255,210,126,.7)');glow.addColorStop(1,'rgba(255,190,100,0)')
          ctx.fillStyle=glow;ctx.beginPath();ctx.arc(gx,gy,gr,0,TAU);ctx.fill()
        }
      } else {
        ctx.globalCompositeOperation='screen'
        ctx.globalAlpha=.12+.04*Math.sin(t*.7)
        const sun=ctx.createRadialGradient(w*.43,h*.27,0,w*.43,h*.27,w*.4)
        sun.addColorStop(0,'#ffe8a8');sun.addColorStop(1,'rgba(255,209,130,0)')
        ctx.fillStyle=sun;ctx.fillRect(0,0,w,h)
        ctx.globalCompositeOperation='source-over'
      }
      ctx.save();const scale=w/1536,ox=(w-1536*scale)/2,oy=(h-956*scale)/2;ctx.translate(ox,oy);ctx.scale(scale,scale)
      const skyX=430,skyY=285,skyW=500,skyH=360;ctx.save();ctx.beginPath();ctx.rect(skyX,skyY,skyW,skyH);ctx.clip()
      const dusk=light;ctx.globalAlpha=.15+.38*dusk
      for(let i=0;i<7;i++){const x=skyX+((i*137+t*(8+i*.7))%(skyW+180))-90,y=skyY+55+((i*47)%170)+Math.sin(t*.13+i)*5;ctx.fillStyle=dusk?'rgba(187,202,255,.42)':'rgba(255,255,255,.28)';ctx.beginPath();ctx.ellipse(x,y,90+i*7,16+i*2,0,0,TAU);ctx.fill()}
      if(dusk){ctx.globalAlpha=.35+.45*dusk;ctx.fillStyle='#fff5bd';for(let i=0;i<26;i++){const x=skyX+((i*71+t*(4+i%3))%skyW),y=skyY+205+((i*29)%145);ctx.fillRect(x,y,2+i%3,1.2)}ctx.globalAlpha=.8;ctx.fillStyle='#fff5c0';ctx.beginPath();ctx.arc(skyX+120+Math.sin(t*.11)*10,skyY+80,18,0,TAU);ctx.fill()}
      ctx.globalAlpha=.22+.18*dusk;ctx.strokeStyle=dusk?'#b7c9ff':'#ffe6a2';ctx.lineWidth=3
      for(let i=0;i<5;i++){const y=skyY+258+i*11+Math.sin(t*.8+i)*2;ctx.beginPath();ctx.moveTo(skyX+90,y);ctx.quadraticCurveTo(skyX+240,y-7,skyX+420,y+Math.sin(t+i)*4);ctx.stroke()}ctx.restore()
      ctx.globalAlpha=.65;ctx.strokeStyle=dusk?'#91b8ff':'#ffd17a';ctx.lineWidth=2;const train=((t*34)%330)-80;ctx.beginPath();ctx.moveTo(468+train,664);ctx.lineTo(570+train,664);ctx.stroke();ctx.globalAlpha=.1+.08*Math.sin(t*1.5);ctx.fillStyle=dusk?'#8eb5ff':'#ffd881';ctx.fillRect(460,676,470,4);ctx.restore()
    }
    raf=requestAnimationFrame(draw)
  }
  const ro=new ResizeObserver(resize);ro.observe(root);resize();raf=requestAnimationFrame(draw)
  return {stop(){ro.disconnect();if(raf)cancelAnimationFrame(raf)}}
}
