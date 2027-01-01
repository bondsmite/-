/* Original paired chain-blade cut-in; no external artwork. The engine owns the deadline. */
(()=>{
  'use strict';
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
  const noise=n=>{const v=Math.sin(n*127.1+71.7)*43758.5453123;return v-Math.floor(v);};
  // The velocity increases through the entire sweep; each blade exits left.
  const progress=(t,i)=>Math.pow(clamp((t-(i?650:180))/(i?4400:4670)),2.65);
  const bladeX=(t,i)=>1.14-1.43*progress(t,i)-Math.max(0,t-(i?5050:4850))*.00105;
  function tearY(x,i){
    // Two shallow, irregular, converging cut trails.
    return i ? .71-.13*x : .27+.15*x;
  }
  function jag(x,i){
    const k=x*27,j=Math.floor(k),f=k-j;
    return ((noise(j+87*i+77)-.5)*(1-f)+(noise(j+87*i+78)-.5)*f)*.065;
  }
  function drawTear(ctx,w,h,x,i,t,alpha){
    if(x>=1)return;
    const from=clamp(x),right=1.045,points=[];
    for(let k=0;k<=90;k++){
      const u=from+(right-from)*k/90;
      const center=(tearY(u,i)+jag(u,i))*h;
      const gap=h*(.006+.034*smooth((u-from)/.22))*(.70+.65*noise(Math.round(u*64)+119*i));
      points.push([u*w,center,gap]);
    }
    ctx.save();ctx.globalAlpha=alpha;
    ctx.beginPath();points.forEach(([px,y,g],k)=>k?ctx.lineTo(px,y-g):ctx.moveTo(px,y-g));
    [...points].reverse().forEach(([px,y,g])=>ctx.lineTo(px,y+g));ctx.closePath();
    ctx.fillStyle='#08070b';ctx.shadowColor='#c5a9ff';ctx.shadowBlur=Math.min(w,h)*.012;ctx.fill();ctx.shadowBlur=0;
    // Hard, silver inner fracture rims and a subdued violet glow.
    for(const side of [-1,1]){
      ctx.beginPath();points.forEach(([px,y,g],k)=>k?ctx.lineTo(px,y+g*side):ctx.moveTo(px,y+g*side));
      ctx.strokeStyle='rgba(128,90,178,.75)';ctx.lineWidth=Math.max(2,h*.012);ctx.stroke();
      ctx.strokeStyle='#e2dce9';ctx.lineWidth=Math.max(1,h*.003);ctx.stroke();
    }
    // Small shards branch away from the cut rather than obscure the whole board.
    for(let k=0;k<23;k++){
      const u=(k+noise(k+700)) / 23;
      if(u<from||u>1)continue;
      const y=(tearY(u,i)+jag(u,i))*h,side=k%2?1:-1;
      ctx.beginPath();ctx.moveTo(u*w,y+side*h*.025);
      ctx.lineTo((u+.013+noise(k+234)*.017)*w,y+side*h*(.065+.06*noise(k+105)));
      ctx.lineTo((u+.019)*w,y+side*h*.035);ctx.strokeStyle='rgba(204,192,229,.52)';ctx.lineWidth=1.3;ctx.stroke();
    }
    ctx.restore();
  }
  function drawLink(ctx,x,y,scale,angle,flip){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    const rx=scale*.76,ry=scale*(flip?.32:.52);
    ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2);
    ctx.strokeStyle='#171720';ctx.lineWidth=scale*.33;ctx.stroke();
    const g=ctx.createLinearGradient(0,-ry,0,ry);
    g.addColorStop(0,'#f2ecef');g.addColorStop(.32,'#b1acb8');g.addColorStop(.66,'#514a59');g.addColorStop(1,'#a6a1af');
    ctx.strokeStyle=g;ctx.lineWidth=scale*.20;ctx.stroke();
    ctx.restore();
  }
  // An original, geometric wing blade, edged with layered polished metal.
  function drawBlade(ctx,x,y,s,i,t,alpha){
    ctx.save();ctx.translate(x,y);ctx.rotate(i?.16:-.14);ctx.scale(s,s);ctx.globalAlpha=alpha;
    const edge=ctx.createLinearGradient(0,-1,0,1);
    edge.addColorStop(0,'#fff8ef');edge.addColorStop(.31,'#d2cdd5');edge.addColorStop(.57,'#777380');edge.addColorStop(.77,'#332e3d');edge.addColorStop(1,'#b6aebc');
    ctx.beginPath();ctx.moveTo(-1.57,0);ctx.lineTo(-.65,-.43);
    ctx.lineTo(-.31,-.95);ctx.lineTo(.2,-.68);ctx.lineTo(.77,-.83);ctx.lineTo(.47,-.34);
    ctx.lineTo(1.08,-.21);ctx.lineTo(.83,.05);ctx.lineTo(1.09,.35);
    ctx.lineTo(.32,.38);ctx.lineTo(.08,.70);ctx.lineTo(-.50,.52);ctx.closePath();
    ctx.shadowColor='rgba(198,173,255,.85)';ctx.shadowBlur=16;ctx.fillStyle=edge;ctx.fill();ctx.shadowBlur=0;
    ctx.strokeStyle='#f2ecef';ctx.lineWidth=.034;ctx.stroke();
    ctx.beginPath();ctx.moveTo(-1.5,0);ctx.lineTo(-.52,-.13);ctx.lineTo(.47,-.34);ctx.lineTo(.82,.05);ctx.lineTo(-.48,.26);ctx.closePath();
    ctx.fillStyle='#36313e';ctx.fill();
    ctx.beginPath();ctx.moveTo(-1.5,0);ctx.lineTo(-.5,.12);ctx.lineTo(.82,.05);ctx.strokeStyle='#faf6ed';ctx.lineWidth=.045;ctx.stroke();
    // Riveted, layered plates link the long blade to its chain.
    for(let k=0;k<3;k++){
      ctx.beginPath();ctx.moveTo(-.32+k*.33,-.28);ctx.lineTo(-.01+k*.33,.05);ctx.lineTo(-.29+k*.33,.26);
      ctx.strokeStyle='rgba(224,222,235,.65)';ctx.lineWidth=.03;ctx.stroke();
    }
    ctx.beginPath();ctx.arc(.92,.05,.18,0,Math.PI*2);ctx.fillStyle='#171721';ctx.fill();ctx.strokeStyle='#d2c9d4';ctx.lineWidth=.045;ctx.stroke();
    ctx.restore();
  }
  function drawSweep(ctx,w,h,t,i,alpha,reduced){
    const x=bladeX(t,i),y=tearY(x,i),s=Math.min(h*.115,w*.065);
    if(x<-1.08||x>1.18)return;
    const px=x*w,py=y*h;
    const p=progress(t,i),velocity=Math.pow(p,.62);
    ctx.save();ctx.globalAlpha=alpha;
    // Long wind streaks bloom as the chains accelerate.
    const count=reduced?10:25;
    for(let k=0;k<count;k++){
      const dy=(noise(k+71*i+10)-.5)*h*.50;
      const sx=px+s*(.45+noise(k+51)*5.0);
      const len=w*(.018+.22*velocity)*(noise(k+67)*.7+.3);
      const g=ctx.createLinearGradient(sx,0,sx+len,0);
      g.addColorStop(0,'rgba(235,221,255,.72)');g.addColorStop(1,'rgba(235,221,255,0)');
      ctx.strokeStyle=g;ctx.lineWidth=(.8+2*velocity)*Math.max(1,h/520);
      ctx.beginPath();ctx.moveTo(sx,py+dy);ctx.lineTo(sx+len,py+dy+(i?-1:1)*h*.018);ctx.stroke();
    }
    // Interlocking chain links fan out behind each leading wing blade.
    const step=s*.70,links=Math.ceil(Math.min(w*.87,w-px+s*2)/step);
    for(let k=Math.min(links,58);k>=0;k--){
      const xx=px+s*.92+k*step;
      if(xx>w+s||xx<-s)continue;
      const yy=py+s*.06+(i?-1:1)*(k*step*.075)+Math.sin(k*.26-t*.003)*s*.26*(1-velocity*.65);
      drawLink(ctx,xx,yy,s*.54,(i?-1:1)*.09+Math.cos(k*.26-t*.003)*.10,k%2);
    }
    if(!reduced){
      for(let k=0;k<20;k++){
        const seed=k+150*i,dx=s*noise(seed)*4,dy=(noise(seed+33)-.5)*s*1.6;
        ctx.globalAlpha=alpha*(.25+.55*velocity)*noise(seed+90);
        ctx.strokeStyle=k%4===0?'#fff2d1':'#ccb5fb';ctx.lineWidth=1.1+velocity;
        ctx.beginPath();ctx.moveTo(px+dx,py+dy);ctx.lineTo(px+dx+s*(.2+velocity*.65),py+dy+Math.sign(dy)*s*.13);ctx.stroke();
      }
    }
    ctx.restore();
    if(px>-s*1.7)drawBlade(ctx,px,py,s,i,t,alpha);
  }
  function start(layer,e){
    const canvas=document.createElement('canvas');canvas.className='arkveld-entry-canvas';canvas.setAttribute('aria-hidden','true');layer.appendChild(canvas);
    const ctx=canvas.getContext('2d');if(!ctx)return ()=>{};
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let frame=null,active=true;
    function paint(){
      if(!active)return;
      const remaining=e.endsAt-Date.now();
      if(remaining<=0){ctx.clearRect(0,0,canvas.width,canvas.height);return;}
      const t=clamp((e.duration||6000)-remaining,0,6000);
      const w=layer.clientWidth,h=layer.clientHeight;
      if(w>0&&h>0){
        const ratio=Math.min(window.devicePixelRatio||1,1.6,Math.sqrt(1600000/(w*h)));
        const pw=Math.max(1,Math.round(w*ratio)),ph=Math.max(1,Math.round(h*ratio));
        if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
        ctx.setTransform(pw/w,0,0,ph/h,0,0);ctx.clearRect(0,0,w,h);
        const alpha=smooth(t/220)*smooth(remaining/620);
        ctx.fillStyle='rgba(8,7,16,'+(alpha*.36)+')';ctx.fillRect(0,0,w,h);
        for(let i=0;i<2;i++)drawTear(ctx,w,h,bladeX(t,i),i,t,alpha);
        for(let i=0;i<2;i++)drawSweep(ctx,w,h,t,i,alpha,reduced);
      }
      frame=requestAnimationFrame(paint);
    }
    paint();
    return ()=>{active=false;if(frame!==null)cancelAnimationFrame(frame);};
  }
  window.startArkveldVisual=start;
})();
