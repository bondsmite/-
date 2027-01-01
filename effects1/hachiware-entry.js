/* Hachiware: original supplied illustration and audio; engine owns the deadline. */
(()=>{
  'use strict';
  const imageSrc='./effects4/hachiware-entry.webp',audioSrc='./effects4/hachiware-entry.m4a',audioLength=1538;
  let scene=null,seen=null;
  function stop(){
    const s=scene;if(!s)return;scene=null;
    if(s.timer!=null)clearTimeout(s.timer);
    if(s.audio){try{s.audio.pause();s.audio.currentTime=0;}catch{}}
    s.layer.remove();
  }
  function sync(e){
    if(!e||e.endsAt<=Date.now()||seen===e.id)return;
    stop();seen=e.id;
    const duration=e.duration||2000,offset=Math.max(0,duration-(e.endsAt-Date.now()));
    const layer=document.createElement('div');layer.id='hachiwareEntryScene';layer.className='hachiware-entry';
    layer.dataset.eventId=e.id;layer.setAttribute('role','status');layer.setAttribute('aria-label','ハチワレ登場演出：試合停止中');
    const image=document.createElement('img');image.className='hachiware-entry-image';image.alt='ハチワレ';image.src=imageSrc;layer.appendChild(image);
    document.body.appendChild(layer);
    const s={id:e.id,layer,audio:null,timer:null};scene=s;
    if(offset<audioLength){
      try{
        const a=new Audio(audioSrc);s.audio=a;a.preload='auto';a.volume=1;
        if(a.dataset)a.dataset.channel='voice';
        window.DAISHUGO_AUDIO?.buffer(a);
        if(offset>0){try{a.currentTime=offset/1000;}catch{}}
        a.play()?.catch(()=>{});
      }catch(err){console.warn('Hachiware audio:',err);}
    }
    // Remove the local visual even if the online transaction is delayed;
    // the authoritative engine will release the input lock exactly once.
    const finish=()=>{if(scene!==s)return;const remaining=e.endsAt-Date.now();if(remaining>0){s.timer=setTimeout(finish,remaining);return;}stop();};
    s.timer=setTimeout(finish,Math.max(0,e.endsAt-Date.now()));
  }
  window.syncHachiwareVisual=sync;window.stopHachiwareVisual=stop;
})();
