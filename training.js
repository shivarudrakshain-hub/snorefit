'use strict';
const $=id=>document.getElementById(id);
const poses=[
 ['Pranamasana','Prayer pose','Exhale gently','Stand tall, feet together or comfortably apart. Bring palms together at chest level.',0],
 ['Hasta Uttanasana','Raised arms','Inhale gently','Reach your arms up within a comfortable range. Avoid deep backbending.',1],
 ['Uttanasana','Forward bend','Exhale gently','Hinge at the hips with soft knees. Use support and keep your head higher if needed.',2],
 ['Ashwa Sanchalanasana','Low lunge','Inhale gently','Step {leg} leg back, lower its knee gently, and support your hands on blocks or the mat.',3],
 ['Dandasana','Plank','Breathe normally','Step the other foot back. Keep your body aligned, or lower your knees for support. Never hold your breath.',4],
 ['Ashtanga Namaskara','Eight-point salute','Exhale gently','Lower knees, chest and chin only within your comfortable range. Keep breathing.',5],
 ['Bhujangasana','Cobra pose','Inhale gently','Lift your chest gently, elbows soft, hips supported. Keep your neck neutral.',6],
 ['Adho Mukha Svanasana','Downward-facing dog','Exhale gently','Lift hips up and back, keeping knees soft. Use a raised support if advised.',7],
 ['Ashwa Sanchalanasana','Low lunge','Inhale gently','Bring the {leg} foot forward between your hands. Lower the opposite knee for support.',8],
 ['Uttanasana','Forward bend','Exhale gently','Step the other foot forward, keeping knees soft. Use support as needed.',2],
 ['Hasta Uttanasana','Raised arms','Inhale gently','Rise slowly with a long spine and reach arms upward. Do not rush.',1],
 ['Pranamasana','Prayer pose','Exhale gently','Return palms to the chest. Relax your shoulders and breathe naturally.',0]
];
const stages=[
 ['Stage 1','Lower-rib breathing','Rest your hands on your lap. Notice your abdomen and lower ribs moving gently.','Place both hands at your waist. Keep your back upright and let the lower ribs and abdomen expand comfortably.'],
 ['Stage 2','Middle-rib breathing','Keep your hands on your lap. Notice the movement of the rib cage without tensing your shoulders.','Bring your hands to chest level, elbows comfortably out. Notice the middle rib cage expanding without forcing it.'],
 ['Stage 3','Upper-chest breathing','Rest your arms. Notice subtle upper-chest movement without lifting your shoulders.','Bring the hands toward the upper back, elbows pointing upward, as taught by your instructor. Do not force the shoulders or neck.']
];
// Original instructional diagrams: head, shoulder, pelvis, near elbow/wrist,
// far elbow/wrist, near/far knees and ankles. Coordinates in a 360 × 250 scene.
const P=[
 [[171,43],[174,76],[180,132],[148,110],[157,78],[194,110],[160,78],[173,173],[179,221],[187,173],[191,221]],
 [[186,48],[181,78],[170,132],[174,44],[166,12],[196,45],[205,12],[173,173],[178,221],[163,173],[165,221]],
 [[132,159],[135,134],[181,96],[130,178],[125,220],[145,177],[145,220],[177,158],[178,221],[190,156],[191,221]],
 [[124,125],[132,151],[187,187],[134,184],[126,221],[114,184],[111,221],[126,185],[145,221],[243,220],[302,221]],
 [[75,143],[107,150],[196,176],[105,185],[104,221],[120,183],[120,221],[245,193],[296,216],[235,195],[286,219]],
 [[72,202],[103,206],[183,181],[131,185],[109,220],[142,185],[125,221],[242,220],[297,215],[237,219],[285,215]],
 [[93,129],[111,156],[180,214],[113,187],[100,221],[132,185],[118,221],[238,218],[295,221],[231,215],[281,221]],
 [[107,173],[132,150],[191,91],[107,181],[81,221],[120,185],[96,221],[239,148],[278,221],[226,153],[263,221]],
 [[124,125],[132,151],[187,187],[134,184],[126,221],[114,184],[111,221],[243,220],[302,221],[126,185],[145,221]]
];
const cfg={};let mode='surya',elapsed=0,started=null,lastCue='',complete=false,skipped=false,approved=false,wake=null,audio=null,anim=null,visualIndex=-1,from=null,to=null,transitionAt=0,currentPose=null,starting=false,sessionStarted=false;
const fmt=s=>{const n=Math.max(0,Math.ceil(s));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
function readSettings(){
 cfg.speed=Number($('speed').value);cfg.rounds=Number($('rounds').value);cfg.first=$('firstLeg').value;
 cfg.trained=mode==='breathing'&&$('breathMode').value==='ujjayi';
 cfg.medDuration=Number($('sohumDuration').value)*60;cfg.medNatural=$('sohumPace').value==='natural';
 [cfg.medIn,cfg.medOut]=cfg.medNatural?[4,4]:$('sohumPace').value.split(',').map(Number);
 cfg.counts=$('breaths').value==='custom'?['count1','count2','count3'].map(id=>Math.max(1,Math.min(10,Math.round(Number($(id).value)||1)))):Array(3).fill(Number($('breaths').value));
 cfg.rest=Number($('rest').value);
 [cfg.inhale,cfg.exhale]=$('pace').value.split(',').map(Number);
 cfg.phases=cfg.trained?[{id:'in',name:'Inhale',duration:4},{id:'holdIn',name:'Hold in',duration:4},{id:'out',name:'Exhale',duration:6},{id:'holdOut',name:'Hold out',duration:2}]:[{id:'in',name:'Inhale',duration:cfg.inhale},{id:'out',name:'Exhale',duration:cfg.exhale}];
 cfg.cycle=cfg.phases.reduce((a,p)=>a+p.duration,0);
 cfg.stageLengths=cfg.counts.map(n=>n*cfg.cycle+cfg.rest);
 cfg.offsets=[0,cfg.stageLengths[0],cfg.stageLengths[0]+cfg.stageLengths[1]];
}
function unit(i=0){return mode==='surya'?cfg.speed:mode==='sohum'?cfg.medDuration:cfg.stageLengths[i]}
function count(){return mode==='surya'?12*cfg.rounds:mode==='sohum'?1:3}
function offset(i){return mode==='surya'?i*cfg.speed:mode==='sohum'?0:cfg.offsets[i]}
function total(){return mode==='surya'?count()*cfg.speed:mode==='sohum'?cfg.medDuration:cfg.stageLengths.reduce((a,b)=>a+b,0)}
function time(){return Math.min(total(),elapsed+(started===null?0:(performance.now()-started)/1000))}
function slot(t){return mode==='surya'?Math.max(0,Math.min(count()-1,Math.floor(t/cfg.speed))):mode==='sohum'?0:t>=cfg.offsets[2]?2:t>=cfg.offsets[1]?1:0}
function breathState(t){
 if(mode==='sohum'){
  const cycle=cfg.medIn+cfg.medOut,breath=Math.floor(t/cycle),local=t%cycle,inhale=local<cfg.medIn,phaseT=inhale?local:local-cfg.medIn,duration=inhale?cfg.medIn:cfg.medOut,x=phaseT/duration,eased=x*x*(3-2*x);
  if(cfg.medNatural)return {stage:0,n:0,breath:0,phase:'natural',cue:'So Hum · your natural rhythm',left:Math.max(0,total()-t),expand:.2,flow:0,phaseT:0};
  return {stage:0,n:Math.ceil(total()/cycle),breath,phase:inhale?'in':'out',cue:inhale?'Inhale · So':'Exhale · Hum',left:Math.min(duration-phaseT,Math.max(0,total()-t)),expand:inhale?eased:1-eased,flow:inhale?1:-1,phaseT};
 }
 const stage=slot(t),local=Math.max(0,t-offset(stage)),n=cfg.counts[stage],active=n*cfg.cycle,rest=local>=active;
 if(rest)return {stage,n,breath:n,phase:'rest',cue:'Rest — breathe naturally',left:Math.max(0,unit(stage)-local),expand:.2,flow:0,phaseT:0};
 const breath=Math.floor(local/cfg.cycle);let within=local%cfg.cycle;
 for(const ph of cfg.phases){
  if(within<ph.duration){
   const x=within/ph.duration, eased=x*x*(3-2*x);
   return {stage,n,breath,phase:ph.id,cue:ph.id==='in'?'Inhale gently':ph.id==='out'?'Exhale gently':ph.id==='holdIn'?'Hold after inhale':'Hold after exhale',left:ph.duration-within,expand:ph.id==='in'?eased:ph.id==='out'?1-eased:ph.id==='holdIn'?1:0,flow:ph.id==='in'?1:ph.id==='out'?-1:0,phaseT:within};
  }within-=ph.duration;
 }
}
function updateBreathSettings(){
 $('gentlePaceLabel').hidden=cfg.trained;$('customCounts').hidden=$('breaths').value!=='custom';$('holdWarning').hidden=!cfg.trained;
 $('breathModeNote').textContent=cfg.trained?'Documented Ujjayi sequence: inhale 4, hold 4, exhale 6, hold 2. Counts are timed as seconds. Three stages with rest.':'Relaxed, smooth nasal breathing without deliberate breath retention. Use a comfortable pace.';
 const track=$('phaseTrack');track.replaceChildren();
 const phases=mode==='sohum'?(cfg.medNatural?[{id:'natural',name:'So Hum',duration:null}]:[{id:'in',name:'So · Inhale',duration:cfg.medIn},{id:'out',name:'Hum · Exhale',duration:cfg.medOut}]):cfg.phases;
 phases.forEach(p=>{const span=document.createElement('span');span.dataset.phase=p.id;span.className=p.id.startsWith('hold')?'hold':p.id==='out'?'out':'';const strong=document.createElement('strong');strong.textContent=p.duration===null?'Your own pace':p.duration+'s';span.append(p.name,strong);track.append(span)});
 if(mode==='sohum')$('subtitle').textContent='Mantra meditation · comfortable breathing';
 if(mode==='breathing')$('subtitle').textContent=cfg.trained?'Three hand positions · four-phase Ujjayi':'Three stages · continuous breathing';
}
function legFor(round){return round%2===0?cfg.first:cfg.first==='Right'?'Left':'Right'}
function position(t){const i=slot(t);return mode==='surya'?i%12:i}
function uiHistory(){
 let data=[];try{data=JSON.parse(localStorage.getItem('snorefit-training-history')||'[]');if(!Array.isArray(data))data=[]}catch{}
 const h=$('history');h.replaceChildren();
 if(!data.length){h.textContent='No completed yoga or breathing sessions yet.';return}
 data.slice(-10).reverse().forEach(x=>{const d=document.createElement('div');d.textContent=x;h.append(d)})
}
function log(){
 if(skipped)return;
 try{let h=JSON.parse(localStorage.getItem('snorefit-training-history')||'[]');if(!Array.isArray(h))h=[];
 h.push(new Date().toLocaleString()+' · '+(mode==='surya'?'Surya Namaskar · '+cfg.rounds+' sequence(s)':mode==='sohum'?'So Hum meditation · '+cfg.medDuration/60+' min':(cfg.trained?'Three-stage Ujjayi':'Three-stage breathing')+' · '+cfg.counts.join('/')+' breaths'));
 localStorage.setItem('snorefit-training-history',JSON.stringify(h.slice(-100)));uiHistory()}catch{}
}
function say(msg){
 if($('voice').checked&&'speechSynthesis'in window){speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(msg);utterance.rate=.95;speechSynthesis.speak(utterance)}
 if($('beep').checked&&audio){try{const osc=audio.createOscillator(),gain=audio.createGain();osc.frequency.value=520;gain.gain.value=.04;osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+.12)}catch{}}
}
function stopSound(){window.speechSynthesis?.cancel()}
function release(){const w=wake;wake=null;w?.release().catch(()=>{})}
async function requestWake(){try{const w=await navigator.wakeLock.request('screen');if(started!==null)wake=w;else w.release()}catch{}}
function stop(){elapsed=time();started=null;release();stopSound()}
function reset(){started=null;sessionStarted=false;elapsed=0;complete=false;skipped=false;lastCue='';visualIndex=-1;release();stopSound();render()}
function toggleControls(){const locked=started!==null||(sessionStarted&&!complete);['speed','rounds','firstLeg','breaths','pace','breathMode','rest','count1','count2','count3','sohumDuration','sohumPace'].forEach(x=>$(x).disabled=locked)}
function setMode(m){
 if(!['surya','breathing','sohum'].includes(m))m='surya';
 if(m===mode&&($('sequence').children.length||m==='sohum'))return;
 stop();mode=m;approved=false;readSettings();
 $('suryaTab').setAttribute('aria-pressed',String(m==='surya'));$('breathTab').setAttribute('aria-pressed',String(m==='breathing'));$('sohumTab').setAttribute('aria-pressed',String(m==='sohum'));
 const yoga=m==='surya',med=m==='sohum';$('title').textContent=yoga?'Surya Namaskar':med?'So Hum meditation':'Three-stage pranayama';$('subtitle').textContent=yoga?'12 poses · guided motion':'Three stages · continuous breathing';
 $('yogaSettings').hidden=!yoga;$('breathSettings').hidden=yoga||med;$('breathModePicker').hidden=yoga||med;$('sohumSettings').hidden=!med;$('mantraDisplay').hidden=!med;$('sohumGuide').hidden=!med;$('sequenceSection').hidden=med;$('figure').hidden=!yoga;$('breathingVisual').hidden=yoga;
 $('visualTag').textContent=yoga?'POSTURE DEMO':med?'SO HUM · MEDITATION':'BREATHING GUIDE';
 $('sequenceTitle').textContent=yoga?'Pose sequence':'Three stages';
 $('safetyText').textContent=yoga?'If you have high blood pressure, heart problems or other relevant conditions, get medical clearance for this sequence, especially forward folds, downward dog and demanding poses. Do not hold your breath or force a stretch.':med?'Breathe softly and comfortably. Let the mantra follow your own breath, rather than trying to match an uncomfortable timer. Do not hold or force your breath. Stop if dizzy or uncomfortable.':'The four-phase guide follows a published description of three-stage Ujjayi and is for adults already trained in the practice. Avoid retention if you have high blood pressure, heart or lung disease, are pregnant or recovering from illness/surgery. Use the gentle mode instead. Never force your breath; stop immediately if uncomfortable.';
 $('source').hidden=!yoga;
 $('breathSources').hidden=yoga||med;$('practiceDetails').hidden=yoga||med;$('practiceDetails').textContent='For Ujjayi, sit upright comfortably (Vajrasana if appropriate or a supported chair). Breathe through the nose with a subtle, soft throat sound only if taught; do not tighten or strain. After each stage, lower hands to your lap, palms up, and breathe normally. This independent practice timer is not a substitute for qualified instruction.';
 updateBreathSettings();buildList();reset();
}
function buildList(){
 const list=$('sequence');list.replaceChildren();if(mode==='sohum')return;
 (mode==='surya'?poses:stages).forEach((p,i)=>{
  const btn=document.createElement('button');btn.type='button';btn.dataset.index=i;
  const num=document.createElement('span');num.className='seqNum';num.textContent=i+1;
  const txt=document.createElement('strong');txt.textContent=mode==='surya'?p[0]:p[1];
  const small=document.createElement('small');small.textContent=mode==='surya'?p[2].replace(' gently',''):p[0];
  btn.append(num,txt,small);btn.onclick=()=>jump(mode==='surya'?Math.floor(slot(time())/12)*12+i:i);list.append(btn)
 })
}
function jump(i){
 if(i<0||i>=count())return;
 const running=started!==null; if(running||elapsed>0)skipped=true;
 elapsed=offset(i);complete=false;started=running?performance.now():null;lastCue='';stopSound();render()
}
function finish(){
 started=null;elapsed=total();complete=true;release();stopSound();log();
 if($('voice').checked&&'speechSynthesis'in window){const u=new SpeechSynthesisUtterance('Session complete. Relax and breathe normally.');speechSynthesis.speak(u)}
}
function render(){
 let t=time();if(t>=total()&&started!==null){finish();t=total()}
 const i=slot(t),p=position(t),local=complete?unit(i):t-offset(i),yoga=mode==='surya',med=mode==='sohum';
 $('progress').value=t/total();$('position').textContent=yoga?'Pose '+(p+1)+' of 12':med?'Meditation':'Stage '+(p+1)+' of 3';
 let cue,seconds,phase=0;
 if(yoga){
  const round=Math.floor(i/12),d=poses[p],leg=legFor(round);
  $('round').textContent='Sequence '+(round+1)+' / '+cfg.rounds;
  $('poseName').textContent=d[0];$('englishName').textContent=d[1];$('instruction').textContent=d[3].replace('{leg}',leg.toLowerCase());
  cue=d[2];seconds=Math.ceil(unit()-local);
  $('counter').textContent=complete?'All sequences finished':p===3||p===8?leg+' leg '+(p===3?'back':'forward'):'Sequences done: '+Math.floor(i/12)+' / '+cfg.rounds;
  $('figure').setAttribute('aria-label',d[0]+' — '+d[1]+' illustration');
  if(visualIndex!==p){visualIndex=p;from=currentPose||P[d[4]];to=P[d[4]];transitionAt=performance.now();if(matchMedia('(prefers-reduced-motion: reduce)').matches)from=to;}
 }else if(med){
  const state=breathState(t),natural=state.phase==='natural',inhale=state.phase==='in';
  cue=state.cue;seconds=Math.ceil(state.left);
  $('round').textContent=cfg.medDuration/60+' minute practice';
  $('poseName').textContent='So Hum (Soham)';$('englishName').textContent='सोऽहम् · I am that';
  $('instruction').textContent='Sit comfortably. Silently think “So” as you inhale, and “Hum” as you exhale. Let the breath flow naturally.';
  $('counter').textContent=complete?'Meditation complete':natural?'Follow your own breath':state.breath+' breathing cycles completed';
  $('breathStatus').textContent=complete?'Done':started===null?(t?'Paused':'Ready'):natural?'Your own rhythm':inhale?'Inhale':'Exhale';
  $('breathMotionText').textContent=natural?'Breathe naturally':inhale?'Lungs expand · diaphragm lowers':'Lungs relax · diaphragm rises';
  $('mantraWord').textContent=complete?'SO HUM':natural?'SO HUM':inhale?'SO':'HUM';
  $('mantraPrompt').textContent=complete?'Rest in stillness':natural?'So in · Hum out':inhale?'Inhale · silently repeat':'Exhale · silently repeat';
  [...$('phaseTrack').children].forEach(el=>el.classList.toggle('active',state.phase===el.dataset.phase&&!complete));
 }else{
  const b=stages[p],state=breathState(t),resting=state.phase==='rest';
  cue=state.cue;seconds=Math.ceil(state.left);phase=state.phaseT;
  $('round').textContent=resting?'Rest after stage '+(p+1):'Breath '+(state.breath+1)+' / '+state.n;
  $('poseName').textContent=resting?'Rest & recover':b[1];
  $('englishName').textContent=b[0]+' · '+(cfg.trained?'Ujjayi':'Gentle awareness');
  $('instruction').textContent=resting?'Return your hands to your lap, palms up. Relax and breathe naturally. Move to the next hand position only when comfortable.':b[cfg.trained?3:2];
  $('counter').textContent=complete?'All three stages finished':'Breaths done: '+state.breath+' / '+state.n;
  $('breathStatus').textContent=complete?'Done':started===null?(t?'Paused':'Ready'):state.phase==='rest'?'Rest':state.phase==='holdIn'||state.phase==='holdOut'?'Hold':state.phase==='in'?'Inhale':'Exhale';
  $('breathMotionText').textContent=complete||resting?'Breathe normally':state.phase==='in'?'Lungs expand · diaphragm lowers':state.phase==='out'?'Lungs relax · diaphragm rises':state.phase==='holdIn'?'Airflow pauses · lungs expanded':'Airflow pauses · lungs relaxed';
  [...$('phaseTrack').children].forEach(el=>el.classList.toggle('active',state.phase===el.dataset.phase&&!resting&&!complete));
 }
 $('cue').textContent=complete?'Session complete':cue;$('cue').classList.toggle('exhale',cue.startsWith('Exhale'));$('cue').classList.toggle('hold',cue.startsWith('Hold'));$('cue').classList.toggle('rest',cue.startsWith('Rest'));
 $('clock').classList.toggle('wideClock',med&&cfg.medNatural);$('clock').replaceChildren(document.createTextNode(complete?'✓':med&&cfg.medNatural?fmt(seconds):String(Math.max(1,seconds))));if(!complete&&!(med&&cfg.medNatural)){const span=document.createElement('span');span.textContent='s';$('clock').append(span)}
 $('remaining').textContent=complete?'Finished':fmt(total()-t)+' remaining';
 $('start').textContent=complete?'Start again':started!==null?'Pause':t>0?'Resume training':'Start training';
 $('next').hidden=med;$('previous').hidden=med;$('next').disabled=complete||i>=count()-1;$('previous').disabled=i===0;
 $('complete').hidden=!complete;$('complete').textContent=skipped?'Session ended. Skipped poses or stages were not logged.':'Session complete. Take a moment to relax.';
 [...$('sequence').children].forEach((el,j)=>{el.classList.toggle('active',j===p);if(j===p)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current')});
 toggleControls();
 const bs=yoga?null:breathState(t);
 const key=yoga?i+':'+cue:i+':'+bs.breath+':'+bs.phase;
 if(started!==null&&!complete&&key!==lastCue){if(med){say(cfg.medNatural?'Breathe naturally. Silently repeat So as you breathe in, Hum as you breathe out.':bs.phase==='in'?'So':'Hum');lastCue=key;return}const lead=yoga?(p===3||p===8?legFor(Math.floor(i/12))+' leg '+(p===3?'back':'forward')+'. ':poses[p][1]+'. '):key.split(':')[0]!==lastCue.split(':')[0]?stages[p][1]+'. ':'';say(lead+cue);lastCue=key}
}
async function begin(){
 if(starting||started!==null)return;starting=true;
 if(complete)reset();
 // Previewing later steps does not count as a full workout.
 if(elapsed>0&&!lastCue)skipped=true;
 try{if($('beep').checked){audio=audio||new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{})}}catch{}
 started=performance.now();sessionStarted=true;lastCue='';starting=false;render();requestWake();
}
function requestStart(){
 if(started!==null){stop();render();return}
 if(approved){begin();return}
 $('clearanceText').textContent=mode==='surya'?'This sequence includes bending, plank, and downward dog. If you have high blood pressure, heart disease or another relevant health condition, practice only after medical clearance and with modifications as recommended. If your blood pressure is uncontrolled, do not perform the full sequence. Continue breathing; never hold your breath.':cfg.trained?'This four-phase sequence includes breath retention after both inhaling and exhaling. Only use it if you are an adult trained in this technique and have no contraindications. Do not use it if you have high blood pressure, heart or lung disease, are pregnant, or are recovering from illness/surgery. Use gentle mode instead. Stop immediately and breathe normally if you feel dizzy, short of breath or uncomfortable.':mode==='sohum'?'Sit comfortably and breathe naturally. Silently repeat the mantra in your own mind; do not hold or force the breath. Switch to own natural rhythm if the visual guide feels uncomfortable.':'Breathe gently with no deliberate holds or force. Ask your healthcare provider about breathing exercises if you have a medical condition.';
 $('confirmText').textContent=mode==='breathing'&&cfg.trained?'I am an adult trained in this practice, without contraindications, and will stop if uncomfortable.':'I understand and am ready to practice within my limits.';
 $('confirm').checked=false;$('accept').disabled=true;$('clearance').showModal()
}
$('confirm').onchange=()=>{$('accept').disabled=!$('confirm').checked};$('cancel').onclick=()=>$('clearance').close();
$('accept').onclick=()=>{if(!$('confirm').checked)return;approved=true;$('clearance').close();begin()};
$('start').onclick=requestStart;$('reset').onclick=reset;
$('previous').onclick=()=>jump(slot(time())-1);$('next').onclick=()=>jump(slot(time())+1);
$('suryaTab').onclick=()=>{location.hash='surya';setMode('surya')};$('breathTab').onclick=()=>{location.hash='breathing';setMode('breathing')};$('sohumTab').onclick=()=>{location.hash='sohum';setMode('sohum')};
window.addEventListener('hashchange',()=>setMode(location.hash.slice(1)));
['speed','rounds','firstLeg','breaths','pace','breathMode','rest','count1','count2','count3','sohumDuration','sohumPace'].forEach(x=>$(x).onchange=()=>{approved=false;readSettings();updateBreathSettings();reset()});
$('voice').onchange=()=>{if(!$('voice').checked)stopSound()};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&started!==null){stop();render()}});
window.addEventListener('pagehide',()=>{stop();cancelAnimationFrame(anim)});
window.addEventListener('pageshow',e=>{if(e.persisted){cancelAnimationFrame(anim);anim=requestAnimationFrame(draw);render();}});
const canvas=$('figure'),ctx=canvas.getContext('2d');ctx.scale(2,2);
function line(points,width,color){
 ctx.beginPath();ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=color;ctx.moveTo(...points[0]);points.slice(1).forEach(x=>ctx.lineTo(...x));ctx.stroke();
}
function dot(x,y,r,color){ctx.beginPath();ctx.fillStyle=color;ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
function figure(a){
 ctx.clearRect(0,0,360,250);
 // Warm sun and ground line are guide context, not photographic imagery.
 dot(290,52,25,'#f5dfb5');ctx.fillStyle='#e0ede5';ctx.beginPath();ctx.ellipse(180,224,145,8,0,0,Math.PI*2);ctx.fill();
 line([[35,226],[325,226]],4,'#8ebfb1');
 const [head,sh,hip,e,w,e2,w2,k,ank,k2,ank2]=a,skin='#d9a789',dark='#b98266',shirt='#378f83',pants='#28595d',far='#547c7d';
 const feet=(ankle,col)=>line([ankle,[ankle[0]-12,Math.min(223,ankle[1]+2)]],8,col);
 line([hip,k2,ank2],15,far);feet(ank2,dark);line([sh,e2,w2],11,dark);dot(...w2,5,dark);
 line([hip,k,ank],18,pants);feet(ank,skin);
 line([sh,hip],29,shirt);dot(...hip,12,pants);
 line([sh,e,w],13,skin);dot(...w,6,skin);
 line([sh,head],12,skin);dot(...head,17,skin);ctx.fillStyle='#344e4f';ctx.beginPath();ctx.arc(head[0]+3,head[1]-3,15,Math.PI*.94,Math.PI*2.2);ctx.lineTo(head[0]+14,head[1]+5);ctx.fill();
 dot(head[0]-11,head[1]+1,1.3,'#334a4b');
}
function drawBreathing(now){
 const state=breathState(time()), stage=state.stage, rest=state.phase==='rest'||complete, gentle=!cfg.trained,med=mode==='sohum';
 // All lungs expand together; highlighted bands indicate awareness, not isolated ventilation.
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const amount=rest?.17+.07*Math.sin(time()*Math.PI/2):state.expand;
 const e=complete?0:amount;
 const sx=1+(stage===0?.055:stage===1?.09:.065)*e, sy=1+.065*e;
 $('torsoMotion').setAttribute('transform','translate(175 160) scale('+sx+' '+(1+.018*e)+') translate(-175 -160)');
 $('lungMotion').setAttribute('transform','translate(175 145) scale('+(1+.105*e)+' '+sy+') translate(-175 -145)');
 $('diaphragm').setAttribute('d','M123 '+(201+3*e)+' Q175 '+(178+19*e)+' 227 '+(201+3*e));
 $('focusBand').setAttribute('y',[153,126,92][stage]);$('focusBand').setAttribute('height',[43,30,35][stage]);$('focusBand').setAttribute('opacity',med?0:rest?.25:.82);$('stageFocusLabels').setAttribute('opacity',med?0:1);
 $('focusLine').setAttribute('d','M229 '+[181,144,109][stage]+'H263L272 '+[174,137,102][stage]);$('focusLabel').setAttribute('y',[174,137,102][stage]);$('focusLabel').textContent=['Lower ribs','Middle ribs','Upper chest'][stage];
 const arms=rest||gentle?'armsLap':['armsWaist','armsChest','armsUpper'][stage];
 ['armsLap','armsWaist','armsChest','armsUpper'].forEach(id=>{if(id===arms)$(id).removeAttribute('hidden');else $(id).setAttribute('hidden','')});
 const flow=started!==null&&!rest&&!complete?state.flow:0;
 $('flow').setAttribute('opacity',flow?'1':'0');$('airDots').setAttribute('opacity',flow&&!reduced?'1':'0');
 $('airArrow').setAttribute('d',flow===-1?'M180 68Q215 88 245 55':'M245 55Q215 88 180 68');
 $('airTip').setAttribute('d',flow===-1?'M234 57l11-2-3 11':'M190 63l-10 5 10 6');
 $('expansionMarks').setAttribute('opacity',(.3+.5*e).toFixed(2));
 [...$('airDots').children].forEach((c,i)=>{
  const a=((state.phaseT*.65+i*.26)%1),u=flow===-1?a:1-a,q=1-u;
  c.setAttribute('cx',q*q*180+2*q*u*215+u*u*245);c.setAttribute('cy',q*q*68+2*q*u*88+u*u*55);
 });
}
function draw(now){
 if(mode==='surya'&&to){
  let f=Math.min(1,(now-transitionAt)/850);f=f*f*(3-2*f);
  currentPose=to.map((v,i)=>v.map((n,j)=>from[i][j]+(n-from[i][j])*f));figure(currentPose);
 }else if(mode==='breathing'||mode==='sohum')drawBreathing(now);
 anim=requestAnimationFrame(draw)
}
readSettings();setMode(location.hash.slice(1));uiHistory();render();anim=requestAnimationFrame(draw);
setInterval(render,100);
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
