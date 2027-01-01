/* Grimnir: original wind-blade animation, using the two supplied voice clips. */
(()=>{
  'use strict';
  let scene=null,seen=null;
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
  const tau=Math.PI*2;
  const noise=n=>{const x=Math.sin(n*127.1+71.7)*43758.5453123;return x-Math.floor(x);};
  const clips={ring:'./effects4/grimnir-1.m4a',storm:'./effects4/grimnir-2.m4a'};
  const lengths={ring:2617,storm:7657};
  function stop(){
    const s=scene;if(!s)return;scene=null;
    if(s.frame!=null)cancelAnimationFrame(s.frame);
    if(s.audio){try{s.audio.pause();s.audio.currentTime=0;}catch{}}
    s.layer.remove();
  }
  function relative(el,layer){
    if(!el)return null;
    const r=el.getBoundingClientRect(),l=layer.getBoundingClientRect();
    if(!r.width||!r.height)return null;
    return matchMedia('(pointer:coarse) and (orientation:portrait)').matches?
      {x:r.top-l.top,y:l.right-r.right,w:r.height,h:r.width}:
      {x:r.left-l.left,y:r.top-l.top,w:r.width,h:r.height};
  }
  function bounds(b,w,h){
    const x=clamp(b.x,0,w),y=clamp(b.y,0,h);
    return {x,y,w:Math.max(1,clamp(b.x+b.w,0,w)-x),h:Math.max(1,clamp(b.y+b.h,0,h)-y)};
  }
  // A tapered, sharply defined crescent: one leading blade per battlefield sweep.
  // The soft blue-green wake and glowing white edge are drawn separately.
  function crescent(ctx,x,y,rx,ry,rot,alpha){
    ctx.save();ctx.translate(x,y);ctx.rotate(rot);ctx.scale(rx,ry);
    ctx.globalAlpha=alpha;
    const g=ctx.createLinearGradient(-.9,0,1,0);
    g.addColorStop(0,'rgba(63,210,228,0)');
    g.addColorStop(.30,'rgba(79,222,243,.24)');
    g.addColorStop(.63,'rgba(128,249,247,.82)');
    g.addColorStop(.85,'rgba(224,255,250,.96)');
    g.addColorStop(1,'#ffffff');
    ctx.fillStyle=g;
    ctx.beginPath();ctx.moveTo(-.85,-1);
    ctx.bezierCurveTo(.50,-.77,1,-.38,1,0);
    ctx.bezierCurveTo(1,.38,.50,.77,-.85,1);
    ctx.bezierCurveTo(.04,.54,.59,.19,.57,0);
    ctx.bezierCurveTo(.59,-.19,.04,-.54,-.85,-1);ctx.closePath();ctx.fill();
    // A narrow blade rim without screen-wide flashing.
    ctx.strokeStyle='rgba(228,255,255,.83)';ctx.lineWidth=.022;
    ctx.beginPath();ctx.moveTo(-.62,-.93);
    ctx.bezierCurveTo(.53,-.74,1,-.38,1,0);
    ctx.bezierCurveTo(1,.38,.53,.74,-.62,.93);ctx.stroke();ctx.restore();
  }
  function orbit(ctx,c,t,fade,reduced){
    const cx=c.x+c.w*.5,cy=c.y+c.h*.5;
    const rx=Math.max(38,c.w*.77),ry=Math.max(40,c.h*.64);
    ctx.save();ctx.translate(cx,cy);
    // Thin tilted paths leave a wind wake hugging the played card.
    for(let i=0;i<3;i++){
      ctx.save();ctx.rotate(-.48+i*.45);
      ctx.globalAlpha=fade*(.22+i*.085);ctx.strokeStyle=i===1?'#e0ffff':'#61d9ee';ctx.lineWidth=1.6;
      const a=t*.003+i*2.1;
      ctx.beginPath();ctx.ellipse(0,0,rx+i*7,ry*.60+i*4,0,a,a+2.15);ctx.stroke();ctx.restore();
    }
    for(let i=0;i<(reduced?2:3);i++){
      const a=t*.0035+i*tau/(reduced?2:3);
      const x=Math.cos(a)*rx,y=Math.sin(a)*ry;
      crescent(ctx,x,y,Math.max(16,c.w*.30),Math.max(18,c.h*.29),a+Math.PI*.5,fade*.91);
    }
    for(let i=0;i<(reduced?10:23);i++){
      const a=t*.0026+noise(i+3)*tau, r=.74+noise(i+31)*.55;
      ctx.globalAlpha=fade*(.3+noise(i+70)*.35);ctx.strokeStyle='#b6fffb';ctx.lineWidth=1+noise(i+121);
      const x=Math.cos(a)*rx*r,y=Math.sin(a)*ry*r;
      ctx.beginPath();ctx.moveTo(x-Math.sin(a)*7,y+Math.cos(a)*7);ctx.lineTo(x,y);ctx.stroke();
    }
    ctx.restore();
  }
  // Divide a fixed 8s cut-in into N disjoint slots. Exactly N sweeps, all start
  // off the left edge, traverse the full field and exit off the right edge.
  function sweepAt(t,count,duration){
    if(!count)return null;
    const start=550,end=duration-350,slot=(end-start)/count;
    const index=Math.floor((t-start)/slot);
    if(index<0||index>=count)return null;
    const width=Math.min(1600,slot*.88);
    const progress=(t-(start+index*slot+(slot-width)*.5))/width;
    return progress>=0&&progress<1?{index:index+1,progress}:null;
  }
  function storm(ctx,b,q,t,fade,reduced){
    const p=q.progress, travel=b.w*1.52;
    const x=b.x-b.w*.26+travel*p,cy=b.y+b.h*.5;
    const amp=fade*smooth(p/.09)*smooth((1-p)/.09);
    // The air bends across the entire field behind the single moving crescent.
    ctx.save();ctx.beginPath();ctx.rect(b.x,b.y,b.w,b.h);ctx.clip();
    const wake=ctx.createLinearGradient(x-b.w*.45,0,x+b.w*.12,0);
    wake.addColorStop(0,'rgba(62,163,184,0)');wake.addColorStop(.62,'rgba(70,219,240,'+(amp*.22)+')');wake.addColorStop(.86,'rgba(196,255,255,'+(amp*.44)+')');wake.addColorStop(1,'rgba(136,242,255,0)');
    ctx.fillStyle=wake;ctx.fillRect(b.x,b.y,b.w,b.h);
    for(let i=0;i<(reduced?15:38);i++){
      const k=noise(i+q.index*131),yy=b.y+b.h*noise(i+400),speed=.3+noise(i+70)*.7;
      const xx=x-b.w*(.05+k*.52)+Math.sin(i+t*.007)*b.w*.016;
      const length=b.w*(.07+.26*speed);
      const trail=ctx.createLinearGradient(xx-length,0,xx,0);
      trail.addColorStop(0,'rgba(114,220,255,0)');trail.addColorStop(1,i%5===0?'rgba(233,255,255,.92)':'rgba(107,230,243,.68)');
      ctx.strokeStyle=trail;ctx.globalAlpha=amp*(.5+.35*noise(i+111));ctx.lineWidth=1+2.3*speed;
      ctx.beginPath();ctx.moveTo(xx-length,yy+Math.sin(i)*b.h*.035);
      ctx.quadraticCurveTo(xx-length*.45,yy+Math.sin(t*.008+i)*b.h*.025,xx,yy);ctx.stroke();
    }
    ctx.globalAlpha=1;
    crescent(ctx,x,cy,Math.max(30,b.w*.17),Math.max(15,b.h*.64),0,amp);
    ctx.restore();
  }
  function sync(e){
    if(!e||e.endsAt<=Date.now()||seen===e.id)return;
    stop();seen=e.id;
    const kind=e.kind==='storm'?'storm':'ring',duration=e.duration||(kind==='storm'?8000:3000);
    const count=kind==='storm'?clamp(Math.floor(Number(e.windCount)||0),0,4):0;
    const layer=document.createElement('div');layer.id='grimnirEntryScene';layer.className='grimnir-entry';
    layer.dataset.eventId=e.id;layer.dataset.kind=kind;layer.dataset.sweepCount=String(count);
    layer.setAttribute('role','status');layer.setAttribute('aria-label','グリームニル登場演出：試合停止中');
    document.body.appendChild(layer);
    const canvas=document.createElement('canvas');canvas.className='grimnir-wind-canvas';canvas.setAttribute('aria-hidden','true');layer.appendChild(canvas);
    const s={id:e.id,layer,canvas,frame:null,audio:null};scene=s;
    const elapsed=()=>clamp(duration-(e.endsAt-Date.now()),0,duration);
    const offset=elapsed();
    if(offset<lengths[kind]){
      try{
        const a=new Audio(clips[kind]);s.audio=a;
        a.preload='auto';a.volume=1;
        if(a.dataset)a.dataset.channel='voice';
        window.DAISHUGO_AUDIO?.buffer(a);
        if(offset>0){try{a.currentTime=offset/1000;}catch{}}
        a.play()?.catch(()=>{});
      }catch(err){console.warn('Grimnir audio:',err);}
    }
    const ctx=canvas.getContext('2d'),reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
    let oldW=0,oldH=0;
    function frame(){
      if(scene!==s)return;
      const t=elapsed(),w=layer.clientWidth||innerWidth,h=layer.clientHeight||innerHeight;
      if(t>=duration){stop();return;}
      const fade=smooth(t/260)*smooth((duration-t)/300);
      const field=document.getElementById('field');
      const card=Array.from(field?.querySelectorAll('.card[data-id]')||[]).find(n=>n.dataset.id===e.cardId);
      const b=bounds(relative(field,layer)||{x:w*.07,y:h*.26,w:w*.86,h:h*.47},w,h);
      const c=relative(card,layer)||{x:b.x+b.w*.12,y:b.y+b.h*.2,w:Math.min(110,b.w*.16),h:Math.min(150,b.h*.6)};
      const q=kind==='storm'?sweepAt(t,count,duration):null;
      layer.dataset.sweepIndex=String(q?.index||0);
      if(ctx){
        if(w!==oldW||h!==oldH){
          oldW=w;oldH=h;const scale=Math.min(devicePixelRatio||1,1.65);
          canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale);ctx.setTransform(scale,0,0,scale,0,0);
        }
        ctx.clearRect(0,0,w,h);
        if(kind==='ring')orbit(ctx,c,t,fade,reduced);
        else{
          // A muted air haze while waiting for the next cut; no extra blade crossing.
          ctx.fillStyle='rgba(1,25,36,'+(fade*.10)+')';ctx.fillRect(b.x,b.y,b.w,b.h);
          if(q)storm(ctx,b,q,t,fade,reduced);
          else if(t<700||count===0)orbit(ctx,c,t,fade*.6,reduced);
        }
      }
      s.frame=requestAnimationFrame(frame);
    }
    frame();
  }
  window.syncGrimnirVisual=sync;window.stopGrimnirVisual=stop;
})();
