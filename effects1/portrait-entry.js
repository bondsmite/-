/* Aerith and Father: supplied illustrations and audio; engine owns the deadline. */
(()=>{
  'use strict';
  const scenes=Object.freeze({
    aerith:{name:'エアリス',imageSrc:'./effects4/aerith-entry.webp',audioSrc:'./effects4/aerith-entry.m4a',audioLength:5576,duration:6000},
    father:{name:'お父様',imageSrc:'./effects4/father-entry.webp',audioSrc:'./effects4/father-entry.mp3',audioLength:3056,duration:4000},
    arkveld:{name:'アルシュベルド',audioSrc:'./effects4/arkveld-roar.m4a',audioLength:5864,duration:6000}
  });
  let scene=null,seen=null;
  function stop(){
    const s=scene;if(!s)return;scene=null;
    if(s.timer!=null)clearTimeout(s.timer);
    s.stopAnimation?.();
    if(s.audio){try{s.audio.pause();s.audio.currentTime=0;}catch{}}
    s.layer.remove();
  }
  function sync(e){
    if(!e||e.endsAt<=Date.now()||seen===e.id)return;
    const cfg=scenes[e.kind];if(!cfg)return;
    stop();seen=e.id;
    const {name,imageSrc,audioSrc,audioLength}=cfg;
    const duration=e.duration||cfg.duration,offset=Math.max(0,duration-(e.endsAt-Date.now()));
    const layer=document.createElement('div');layer.id='portraitEntryScene';layer.className='portrait-entry';
    layer.dataset.eventId=e.id;layer.setAttribute('role','status');layer.setAttribute('aria-label',name+'登場演出：試合停止中');
    if(imageSrc){const image=document.createElement('img');image.className='portrait-entry-image';image.alt=name;image.src=imageSrc;layer.appendChild(image);}
    else layer.className+=' arkveld-entry';
    document.body.appendChild(layer);
    const s={id:e.id,layer,audio:null,timer:null};scene=s;
    if(e.kind==='arkveld'){try{s.stopAnimation=window.startArkveldVisual?.(layer,e);}catch(err){console.warn('Arkveld visual:',err);}}
    if(offset<audioLength){
      try{
        const a=new Audio(audioSrc);s.audio=a;a.preload='auto';a.volume=1;
        if(a.dataset)a.dataset.channel='voice';
        window.DAISHUGO_AUDIO?.buffer(a);
        if(offset>0){try{a.currentTime=offset/1000;}catch{}}
        a.play()?.catch(()=>{});
      }catch(err){console.warn('Portrait audio:',err);}
    }
    // Remove the local visual even if the online transaction is delayed;
    // the authoritative engine will release the input lock exactly once.
    const finish=()=>{if(scene!==s)return;const remaining=e.endsAt-Date.now();if(remaining>0){s.timer=setTimeout(finish,remaining);return;}stop();};
    s.timer=setTimeout(finish,Math.max(0,e.endsAt-Date.now()));
  }
  window.syncPortraitVisual=sync;window.stopPortraitVisual=stop;
})();
