/* Fatalis entry. Presentation only: state and exact duration are owned by the shared game engine. */
(()=>{
  'use strict';
  let scene=null,seen=null;
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
  const ROAR='./effects4/fatalis-roar.m4a';
  // Deterministic particles: a late-joining viewer sees the same phase of the firestorm.
  function noise(n){const x=Math.sin(n*127.1+311.7)*43758.5453123;return x-Math.floor(x);}
  function stop(){
    const s=scene;if(!s)return;scene=null;
    if(s.frame!=null)cancelAnimationFrame(s.frame);
    if(s.audio){try{s.audio.pause();s.audio.currentTime=0;}catch{}}
    s.layer.remove();
  }
  function make(parent,tag,cls){const n=document.createElement(tag);n.className=cls;parent.appendChild(n);return n;}
  function coords(el,layer){
    if(!el)return null;
    const r=el.getBoundingClientRect(),l=layer.getBoundingClientRect();
    if(!r.width||!r.height)return null;
    return matchMedia('(pointer:coarse) and (orientation:portrait)').matches?
      {x:r.top-l.top,y:l.right-r.right,w:r.height,h:r.width}:
      {x:r.left-l.left,y:r.top-l.top,w:r.width,h:r.height};
  }
  function radial(ctx,x,y,r,stops){
    const g=ctx.createRadialGradient(x,y,0,x,y,Math.max(1,r));
    for(const [at,col] of stops)g.addColorStop(at,col);
    return g;
  }
  function puff(ctx,x,y,rx,ry,opacity,hue=0){
    if(opacity<=.01||rx<1||ry<1)return;
    ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
    ctx.globalAlpha=opacity;
    ctx.fillStyle=radial(ctx,0,0,1,hue===1?
      [[0,'rgba(255,248,197,1)'],[.19,'rgba(255,193,54,.96)'],[.48,'rgba(255,82,6,.66)'],[.76,'rgba(182,19,0,.31)'],[1,'rgba(90,4,0,0)']]:
      [[0,'rgba(255,168,27,.88)'],[.36,'rgba(255,72,4,.71)'],[.72,'rgba(165,13,0,.3)'],[1,'rgba(66,0,0,0)']]);
    ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  function sync(e){
    if(!e||e.endsAt<=Date.now()||seen===e.id)return;
    stop();seen=e.id;
    const layer=make(document.body,'div','fatalis-entry');
    layer.id='fatalisEntryScene';layer.dataset.eventId=e.id;layer.setAttribute('role','status');layer.setAttribute('aria-label','ミラボレアス登場演出：試合停止中');
    const canvas=make(layer,'canvas','fatalis-fire-canvas');canvas.setAttribute('aria-hidden','true');
    const halo=make(layer,'div','fatalis-halo');halo.setAttribute('aria-hidden','true');
    const title=make(layer,'div','fatalis-title');title.textContent='ミラボレアス';
    const s={id:e.id,layer,canvas,frame:null,audio:null};scene=s;
    const duration=e.duration||5000,roarMS=e.roarDuration||3000;
    const time=()=>clamp(duration-(e.endsAt-Date.now()),0,duration);
    const offset=time();
    if(offset<roarMS){
      try{
        const audio=new Audio(ROAR);s.audio=audio;audio.preload='auto';audio.volume=1;
        if(audio.dataset)audio.dataset.channel='voice';
        window.DAISHUGO_AUDIO?.buffer(audio);
        if(offset>0){try{audio.currentTime=offset/1000;}catch{}}
        audio.play()?.catch(()=>{});
      }catch(err){console.warn('Fatalis roar:',err);}
    }
    const ctx=canvas.getContext('2d');
    const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
    let oldW=0,oldH=0,scale=1;
    function frame(){
      if(scene!==s)return;
      const t=time(),w=layer.clientWidth||innerWidth,h=layer.clientHeight||innerHeight;
      // Retain the actual field position even when render() replaces cards on a remote client.
      const field=document.getElementById('field'),card=Array.from(field?.querySelectorAll('.card[data-id]')||[]).find(n=>n.dataset.id===e.cardId);
      let b=coords(field,layer);
      if(!b)b={x:w*.07,y:h*.27,w:w*.86,h:h*.43};
      const top=clamp(b.y,0,h),left=clamp(b.x,0,w),right=clamp(b.x+b.w,0,w),bottom=clamp(b.y+b.h,0,h);
      b={x:left,y:top,w:Math.max(1,right-left),h:Math.max(1,bottom-top)};
      const a=coords(card,layer),cx=clamp(a?a.x+a.w/2:b.x+b.w*.12,b.x,b.x+b.w),cy=clamp(a?a.y+a.h*.52:b.y+b.h*.50,b.y,b.y+b.h);
      const intro=t<roarMS,after=Math.max(0,t-roarMS),u=clamp(after/(duration-roarMS)),fade=1-smooth((u-.79)/.21);
      layer.dataset.phase=intro?'roar':'fire';
      if(!intro&&s.audio){try{s.audio.pause();}catch{}s.audio=null;}
      Object.assign(halo.style,{left:cx+'px',top:cy+'px',width:Math.max(65,(a?.w||80)*2.2)+'px',height:Math.max(75,(a?.h||80)*2.2)+'px',opacity:String(intro?smooth(t/400)*(.50+.28*Math.sin(t/210)**2)*(1-smooth((t-2650)/350)):0)});
      title.style.opacity=String(intro?smooth(t/350)*(1-smooth((t-2400)/600)):0);
      if(ctx){
        // Cap pixel density for mobile; particle count and draw cost are bounded.
        if(w!==oldW||h!==oldH){oldW=w;oldH=h;scale=Math.min(devicePixelRatio||1,1.65);canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale);ctx.setTransform(scale,0,0,scale,0,0);}
        ctx.clearRect(0,0,w,h);
        if(intro){
          const k=smooth(t/600);
          ctx.fillStyle='rgba(16,2,0,'+(.12+k*.30)+')';ctx.fillRect(0,0,w,h);
          // Sparse rising embers around the card during the roar, not the flame attack.
          for(let i=0;i<24;i++){
            const phase=(t*.00037+noise(i+9))%1;
            const px=cx+(noise(i+80)-.5)*Math.min(b.w*.6,420)*(1+phase*.35),py=cy+65-phase*Math.min(b.h*.8,230);
            ctx.globalAlpha=(1-phase)*k*.52;ctx.fillStyle=i%4===0?'#ffd66b':'#e76c2c';ctx.beginPath();ctx.arc(px,py,1+noise(i+105)*1.9,0,Math.PI*2);ctx.fill();
          }
          ctx.globalAlpha=1;
        }else{
          const rise=smooth(after/330),power=rise*fade;
          // A hot wave floods the rectangular battlefield; keep the hand and HUD distinguishable.
          ctx.fillStyle='rgba(54,4,0,'+(power*.19)+')';ctx.fillRect(0,0,w,h);
          ctx.save();ctx.beginPath();ctx.rect(b.x,b.y,b.w,b.h);ctx.clip();
          const reach=smooth(after/900);
          const wash=ctx.createLinearGradient(b.x,b.y,b.x+b.w,b.y+b.h);
          wash.addColorStop(0,'rgba(116,8,0,'+(power*.75)+')');wash.addColorStop(.48,'rgba(255,55,0,'+(power*.54)+')');wash.addColorStop(1,'rgba(255,137,13,'+(power*.4)+')');
          ctx.fillStyle=wash;ctx.fillRect(b.x,b.y,b.w,b.h);
          // Multi-directional jets radiate from the played card and spread to every edge.
          // Broad soft red layers support brighter, narrow, rolling flame cores.
          ctx.globalCompositeOperation='lighter';
          const n=reduced?54:112;
          for(let i=0;i<n;i++){
            const r=noise(i+19),ph=(after*.00064*(.70+r*.50)+noise(i+300))%1;
            const distance=ph*reach;
            const destX=b.x+noise(i+102)*b.w,destY=b.y+noise(i+207)*b.h;
            const wobble=Math.sin(i*2.1+after*.012)*(reduced?0:b.h*.06)*distance;
            const x=cx+(destX-cx)*distance,y=cy+(destY-cy)*distance+wobble;
            const rr=Math.max(9,Math.min(b.w*.23,(b.w*.045+b.w*.09*ph)*(0.6+r)));
            const ry=Math.max(9,Math.min(b.h*.45,b.h*(.10+.23*ph)*(.75+noise(i+17)*.5)));
            const a2=power*(.32+.46*Math.sin(Math.PI*ph))*(1-.33*ph);
            puff(ctx,x,y,rr,ry,a2,i%3===0?1:0);
          }
          // Sweeping flame front covers the full left-to-right width (and back across it).
          const sweep=clamp(after/1150),front=b.x+b.w*sweep;
          for(let i=0;i<(reduced?10:25);i++){
            const v=(i+.5)/(reduced?10:25),x=front+(noise(i+999)-.5)*b.w*.16,y=b.y+b.h*v;
            puff(ctx,x,y,b.w*.16,b.h*.12,power*.55*(1-smooth((u-.54)/.34)),1);
          }
          // Elongated, curling flame tongues link the source to the expanding hot wave.
          for(let i=0;i<(reduced?12:30);i++){
            const ph=(after*.0008*(.8+noise(i+513)*.4)+noise(i+842))%1;
            const ex=b.x+noise(i+701)*b.w,ey=b.y+noise(i+891)*b.h;
            const dx=ex-cx,dy=ey-cy,dist=Math.hypot(dx,dy)||1;
            const bend=Math.sin(after*.009+i)*b.h*.075*ph;
            const endX=cx+dx*reach*ph,endY=cy+dy*reach*ph+bend;
            const len=Math.min(dist*.29,b.w*.22)*Math.sin(Math.PI*ph)*reach;
            if(len<3)continue;
            const sx=endX-dx/dist*len,sy=endY-dy/dist*len-bend*.25;
            const grad=ctx.createLinearGradient(sx,sy,endX,endY);
            grad.addColorStop(0,'rgba(255,217,98,0)');grad.addColorStop(.38,'rgba(255,209,64,.8)');grad.addColorStop(.78,'rgba(255,115,8,.52)');grad.addColorStop(1,'rgba(255,61,0,0)');
            ctx.globalAlpha=power*.56;ctx.fillStyle=grad;
            const spread=Math.min(22,b.h*.075)*(1-ph*.5),nx=-dy/dist*spread,ny=dx/dist*spread;
            ctx.beginPath();ctx.moveTo(sx,sy);ctx.quadraticCurveTo((sx+endX)/2+nx,(sy+endY)/2+ny,endX,endY);ctx.quadraticCurveTo((sx+endX)/2-nx*.55,(sy+endY)/2-ny*.55,sx,sy);ctx.fill();
          }
          ctx.globalAlpha=1;
          // Small white-hot sparks shoot away from the source with tapered trails.
          ctx.lineCap='round';
          for(let i=0;i<(reduced?30:95);i++){
            const k=(after*.0011*(.65+noise(i+130)) + noise(i+250))%1;
            const ex=b.x+noise(i+401)*b.w,ey=b.y+noise(i+511)*b.h;
            const x=cx+(ex-cx)*k*reach,y=cy+(ey-cy)*k*reach-b.h*.05*Math.sin(k*Math.PI);
            const dx=(ex-cx)*.032,dy=(ey-cy)*.032;
            ctx.globalAlpha=power*(1-k)*.78;ctx.strokeStyle=i%3===0?'#fff2ac':'#ffab37';ctx.lineWidth=1+noise(i+78)*1.5;
            ctx.beginPath();ctx.moveTo(x-dx,y-dy);ctx.lineTo(x,y);ctx.stroke();
          }
          ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.restore();
          // Heat bloom at the field boundary; smooth exposure, no flashing.
          const edge=radial(ctx,b.x+b.w/2,b.y+b.h/2,Math.max(b.w*.60,b.h*.8),[[0,'rgba(255,73,0,'+(power*.12)+')'],[1,'rgba(255,31,0,0)']]);
          ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);
        }
      }
      if(t<duration)s.frame=requestAnimationFrame(frame);
      else stop(); // engine still owns the authoritative unlock
    }
    frame();
  }
  window.syncFatalisVisual=sync;window.stopFatalisVisual=stop;
})();
