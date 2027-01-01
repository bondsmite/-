const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
let now=0,next=0,timers=new Map(),clips=[],pauses=0,body=[];
const mk=tag=>({tag,children:[],dataset:{},appendChild(n){this.children.push(n)},setAttribute(){},remove(){body=body.filter(x=>x!==this)}});
const c={document:{createElement:mk,body:{appendChild(n){body.push(n)}}},Date:{now:()=>now},
 setTimeout:(fn,ms)=>{const id=++next;timers.set(id,{fn,at:now+ms});return id},clearTimeout:id=>timers.delete(id),
 Audio:function(src){this.dataset={};this.play=()=>{clips.push({src,offset:this.currentTime||0});return Promise.resolve()};this.pause=()=>pauses++},console};
c.window=c;vm.createContext(c);vm.runInContext(fs.readFileSync(path.join(__dirname,'../effects1/portrait-entry.js'),'utf8'),c);
function tick(t){now=t;for(const [id,e] of [...timers])if(e.at<=now){timers.delete(id);e.fn()}}
for(const [kind,duration,voice] of [['aerith',6000,'aerith-entry.m4a'],['father',4000,'father-entry.mp3']]){
 const start=now,e={id:kind,kind,duration,endsAt:start+duration};
 c.syncPortraitVisual(e);assert.equal(body.length,1);assert.equal(body[0].children[0].src,'./effects4/'+kind+'-entry.webp');
 assert.equal(clips.at(-1).src,'./effects4/'+voice);const n=clips.length;
 c.syncPortraitVisual(e);assert.equal(clips.length,n);
 tick(start+duration-1);assert.equal(body.length,1);tick(start+duration);assert.equal(body.length,0);
 console.log('PASS',kind,duration+'ms portrait, correct voice, no duplicate, removal at exact deadline');
}
now=15000;c.syncPortraitVisual({id:'rejoin',kind:'aerith',duration:6000,endsAt:18500});
assert.equal(clips.at(-1).offset,2.5);c.stopPortraitVisual();assert.equal(body.length,0);assert.equal(timers.size,0);
now=19500;const count=clips.length;c.syncPortraitVisual({id:'late',kind:'father',duration:4000,endsAt:20000});
assert.equal(clips.length,count);assert.equal(body.length,1);tick(20000);assert.equal(body.length,0);
console.log('PASS reconnect offset, expired voice not replayed, cleanup');

// Arkveld shares the deadline and audio handling but owns a custom animation.
// Every frame is drawn from the authoritative elapsed time (including a rejoin).
let starts=0,stops=0;
c.startArkveldVisual=(layer,event)=>{starts++;assert.equal(layer.className,'portrait-entry arkveld-entry');assert.equal(event.kind,'arkveld');return ()=>stops++;};
now=21000;
const ark={id:'arkveld',kind:'arkveld',duration:6000,endsAt:27000};
c.syncPortraitVisual(ark);assert.equal(body.length,1);assert.equal(starts,1);assert.equal(clips.at(-1).src,'./effects4/arkveld-roar.m4a');
c.syncPortraitVisual(ark);assert.equal(starts,1);
tick(26999);assert.equal(body.length,1);tick(27000);assert.equal(body.length,0);assert.equal(stops,1);
now=30000;c.syncPortraitVisual({id:'arkveld-rejoin',kind:'arkveld',duration:6000,endsAt:32500});assert.equal(clips.at(-1).offset,3.5);c.stopPortraitVisual();assert.equal(stops,2);assert.equal(body.length,0);
console.log('PASS Arkveld six-second animation lifecycle, attached roar, duplicate prevention, reconnect and cleanup');
