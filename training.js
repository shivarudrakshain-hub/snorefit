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
const standardRhythmicPlan=[];
for(let round=1;round<=3;round++){
 standardRhythmicPlan.push({name:'Slow',n:20,bpm:20,round},{name:'Medium',n:40,bpm:40,round},{name:'Fast / very fast',n:40,bpm:60,round});
}
standardRhythmicPlan.push({name:'Recovery',rest:60,round:3},{name:'Slow recovery breaths',n:5,bpm:10,round:3},{name:'Quiet meditation',rest:120,round:3});
let standardTotal=0;for(const step of standardRhythmicPlan){step.start=standardTotal;step.duration=step.rest??step.n*60/step.bpm;standardTotal+=step.duration}
// Approximate cue peaks from the supplied 26.56-second recording, aligned to the
// first audible cue. These are chant timings, not measured breathing timings.
const previewGroups=[
 {name:'Slow',bpm:25,pairs:[[.79,2.15],[3.29,4.37],[5.60,6.76],[7.93,8.93],[10.30,11.40],[12.60,13.61]]},
 {name:'Medium',bpm:33,pairs:[[14.73,15.63],[16.53,17.36],[18.41,19.32],[20.20,21.03]]},
 {name:'Very fast',bpm:64,pairs:[[22.00,22.23],[22.91,23.15],[23.85,24.13],[24.80,25.00]]}
];
const firstCue=previewGroups[0].pairs[0][0],previewEnd=26.56-firstCue;
const previewPlan=previewGroups.map((g,i)=>({...g,n:g.pairs.length,round:1,start:g.pairs[0][0]-firstCue,duration:(previewGroups[i+1]?.pairs[0][0]??25.4)-g.pairs[0][0]}));
previewPlan.push({name:'Quiet rest',start:25.4-firstCue,duration:26.56-25.4,rest:26.56-25.4,round:1});
let rhythmPreview=false,rhythmicPlan=standardRhythmicPlan,rhythmicTotal=standardTotal;
function isMeditation(){return mode==='sohum'||mode==='rhythmic'}
function rhythmSlot(t){return rhythmicPlan.reduce((n,step,i)=>t>=step.start?i:n,0)}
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
function unit(i=0){return mode==='surya'?cfg.speed:mode==='sohum'?cfg.medDuration:mode==='rhythmic'?rhythmicPlan[i].duration:cfg.stageLengths[i]}
function count(){return mode==='surya'?12*cfg.rounds:mode==='sohum'?1:mode==='rhythmic'?rhythmicPlan.length:3}
function offset(i){return mode==='surya'?i*cfg.speed:mode==='sohum'?0:mode==='rhythmic'?rhythmicPlan[i].start:cfg.offsets[i]}
function total(){return mode==='surya'?count()*cfg.speed:mode==='sohum'?cfg.medDuration:mode==='rhythmic'?rhythmicTotal:cfg.stageLengths.reduce((a,b)=>a+b,0)}
function time(){return Math.min(total(),elapsed+(started===null?0:(performance.now()-started)/1000))}
function slot(t){return mode==='surya'?Math.max(0,Math.min(count()-1,Math.floor(t/cfg.speed))):mode==='sohum'?0:mode==='rhythmic'?rhythmSlot(t):t>=cfg.offsets[2]?2:t>=cfg.offsets[1]?1:0}
function breathState(t){
 if(mode==='rhythmic'){
  const stage=rhythmSlot(t),step=rhythmicPlan[stage],local=t-step.start,left=Math.max(0,step.duration-local);
  if(step.rest)return {stage:0,rhythmStage:stage,step,n:0,breath:0,phase:'rest',cue:'Rest — breathe naturally',left,expand:.2,flow:0,phaseT:0};
  if(rhythmPreview){
   const real=t+firstCue,breath=step.pairs.reduce((n,p,i)=>real>=p[0]?i:n,0),pair=step.pairs[breath];
   const inhale=real<pair[1],phaseStart=inhale?pair[0]:pair[1],phaseEnd=inhale?pair[1]:(step.pairs[breath+1]?.[0]??(step.start+step.duration+firstCue)),phaseT=Math.max(0,real-phaseStart);
   const x=Math.min(1,phaseT/Math.max(.01,phaseEnd-phaseStart)),eased=x*x*(3-2*x);
   return {stage:0,rhythmStage:stage,step,n:step.n,breath,phase:inhale?'in':'out',cue:inhale?'So · observe':'Hum · observe',left,expand:(inhale?eased:1-eased)*(step.bpm>=40?.55:1),flow:0,phaseT};
  }
  const cycle=60/step.bpm,half=cycle/2,breath=Math.min(step.n,Math.floor(local/cycle)),within=local%cycle,inhale=within<half,phaseT=inhale?within:within-half,x=phaseT/half,eased=x*x*(3-2*x);
  return {stage:0,rhythmStage:stage,step,n:step.n,breath,phase:inhale?'in':'out',cue:inhale?'Inhale · So':'Exhale · Hum',left,expand:(inhale?eased:1-eased)*(step.bpm>=40?.55:1),flow:inhale?1:-1,phaseT};
 }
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
 const phases=mode==='rhythmic'?[{id:'in',name:rhythmPreview?'So':'So · Inhale',duration:null},{id:'out',name:rhythmPreview?'Hum':'Hum · Exhale',duration:null}]:mode==='sohum'?(cfg.medNatural?[{id:'natural',name:'So Hum',duration:null}]:[{id:'in',name:'So · Inhale',duration:cfg.medIn},{id:'out',name:'Hum · Exhale',duration:cfg.medOut}]):cfg.phases;
 phases.forEach(p=>{const span=document.createElement('span');span.dataset.phase=p.id;span.className=p.id.startsWith('hold')?'hold':p.id==='out'?'out':'';const strong=document.createElement('strong');strong.textContent=p.duration===null?(mode==='rhythmic'?'Rhythmic': 'Your own pace'):p.duration+'s';span.append(p.name,strong);track.append(span)});
 if(mode==='rhythmic')$('subtitle').textContent=rhythmPreview?'Recording rhythm preview · observe, breathe normally':'Slow · medium · fast · recovery';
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
 if(skipped||mode==='rhythmic'&&rhythmPreview)return;
 try{let h=JSON.parse(localStorage.getItem('snorefit-training-history')||'[]');if(!Array.isArray(h))h=[];
 h.push(new Date().toLocaleString()+' · '+(mode==='surya'?'Surya Namaskar · '+cfg.rounds+' sequence(s)':mode==='rhythmic'?'Rhythmic So Hum · 3 rounds':mode==='sohum'?'So Hum meditation · '+cfg.medDuration/60+' min':(cfg.trained?'Three-stage Ujjayi':'Three-stage breathing')+' · '+cfg.counts.join('/')+' breaths'));
 localStorage.setItem('snorefit-training-history',JSON.stringify(h.slice(-100)));uiHistory()}catch{}
}
function speak(msg){
 if($('voice').checked&&'speechSynthesis'in window){speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(msg);utterance.rate=.95;speechSynthesis.speak(utterance)}
}
function tone(freq=520){
 if($('beep').checked&&audio){try{const osc=audio.createOscillator(),gain=audio.createGain();osc.frequency.value=freq;gain.gain.value=.04;osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+.09)}catch{}}
}
function say(msg){speak(msg);tone()}
function stopSound(){window.speechSynthesis?.cancel()}
function release(){const w=wake;wake=null;w?.release().catch(()=>{})}
async function requestWake(){try{const w=await navigator.wakeLock.request('screen');if(started!==null)wake=w;else w.release()}catch{}}
function stop(){elapsed=time();started=null;release();stopSound()}
function reset(){started=null;sessionStarted=false;elapsed=0;complete=false;skipped=false;lastCue='';visualIndex=-1;release();stopSound();render()}
function toggleControls(){const locked=started!==null||(sessionStarted&&!complete);['speed','rounds','firstLeg','breaths','pace','breathMode','rest','count1','count2','count3','sohumDuration','sohumPace'].forEach(x=>$(x).disabled=locked)}
function updateMeditationVisual(){const devotional=isMeditation()&&$('meditationVisual').value==='shiva';$('devotionalVisual').hidden=!devotional;$('bodyFrame').hidden=devotional;$('stageVisual').classList.toggle('devotionalStage',devotional)}
function setMode(m){
 const preview=m==='rhythmic-preview';if(preview)m='rhythmic';
 if(!['surya','breathing','sohum','rhythmic'].includes(m))m='surya';
 if(m===mode&&preview===rhythmPreview&&($('sequence').children.length||m==='sohum'||m==='rhythmic'))return;
 stop();mode=m;rhythmPreview=preview;rhythmicPlan=preview?previewPlan:standardRhythmicPlan;rhythmicTotal=preview?previewEnd:standardTotal;approved=false;readSettings();
 $('suryaTab').setAttribute('aria-pressed',String(m==='surya'));$('breathTab').setAttribute('aria-pressed',String(m==='breathing'));$('sohumTab').setAttribute('aria-pressed',String(m==='sohum'||m==='rhythmic'));
 const yoga=m==='surya',rhythm=m==='rhythmic',med=m==='sohum'||rhythm;$('title').textContent=yoga?'Surya Namaskar':rhythm?(preview?'So Hum rhythm preview':'Rhythmic So Hum'):med?'So Hum meditation':'Three-stage pranayama';$('subtitle').textContent=yoga?'12 poses · guided motion':'Three stages · continuous breathing';
 $('yogaSettings').hidden=!yoga;$('breathSettings').hidden=yoga||med;$('breathModePicker').hidden=yoga||med;$('sohumSettings').hidden=!med||rhythm;$('rhythmicSettings').hidden=!rhythm||preview;$('previewSettings').hidden=!preview;$('sohumModePicker').hidden=!med;$('sohumMode').value=preview?'rhythmic-preview':rhythm?'rhythmic':'sohum';$('sohumModeNote').textContent=preview?'A short chanting rhythm demonstration. Observe the cues and breathe normally.':rhythm?'Advanced practice for trained adults. Three changing speeds followed by recovery.':'A relaxed mantra practice with comfortable breathing.';$('mantraDisplay').hidden=!med;$('sohumGuide').hidden=!med||rhythm;$('rhythmicGuide').hidden=!rhythm||preview;$('sequenceSection').hidden=med;$('figure').hidden=!yoga;$('breathingVisual').hidden=yoga;
 updateMeditationVisual();
 $('visualTag').textContent=yoga?'POSTURE DEMO':rhythm?(preview?'SO HUM · RHYTHM PREVIEW':'SO HUM · RHYTHMIC'):med?'SO HUM · MEDITATION':'BREATHING GUIDE';
 $('sequenceTitle').textContent=yoga?'Pose sequence':'Three stages';
 $('safetyText').textContent=yoga?'If you have high blood pressure, heart problems or other relevant conditions, get medical clearance for this sequence, especially forward folds, downward dog and demanding poses. Do not hold your breath or force a stretch.':preview?'This is a chant timing demonstration, not a breathing exercise. Breathe normally and do not try to match the rapid cues.':rhythm?'This is an advanced rapid-breathing routine for adults previously instructed by a qualified teacher. Do not use it if pregnant, recovering from surgery, or if you have heart, blood pressure, respiratory, seizure or serious mental health conditions without professional clearance. Never practice while driving, standing or in water. Stop and breathe normally if dizzy, faint, tingling, uncomfortable or breathless.':med?'Breathe softly and comfortably. Let the mantra follow your own breath, rather than trying to match an uncomfortable timer. Do not hold or force your breath. Stop if dizzy or uncomfortable.':'The four-phase guide follows a published description of three-stage Ujjayi and is for adults already trained in the practice. Avoid retention if you have high blood pressure, heart or lung disease, are pregnant or recovering from illness/surgery. Use the gentle mode instead. Never force your breath; stop immediately if uncomfortable.';
 $('source').hidden=!yoga;
 $('breathSources').hidden=yoga||med;$('practiceDetails').hidden=yoga||med;$('practiceDetails').textContent='For Ujjayi, sit upright comfortably (Vajrasana if appropriate or a supported chair). Breathe through the nose with a subtle, soft throat sound only if taught; do not tighten or strain. After each stage, lower hands to your lap, palms up, and breathe normally. This independent practice timer is not a substitute for qualified instruction.';
 updateBreathSettings();buildList();reset();
}
function buildList(){
 const list=$('sequence');list.replaceChildren();if(isMeditation())return;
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
 const i=slot(t),p=position(t),local=complete?unit(i):t-offset(i),yoga=mode==='surya',rhythm=mode==='rhythmic',med=isMeditation();
 $('progress').value=t/total();$('position').textContent=yoga?'Pose '+(p+1)+' of 12':rhythm?(rhythmPreview?'Chant rhythm preview':'Rhythmic session'):med?'Meditation':'Stage '+(p+1)+' of 3';
 let cue,seconds,phase=0;
 if(yoga){
  const round=Math.floor(i/12),d=poses[p],leg=legFor(round);
  $('round').textContent='Sequence '+(round+1)+' / '+cfg.rounds;
  $('poseName').textContent=d[0];$('englishName').textContent=d[1];$('instruction').textContent=d[3].replace('{leg}',leg.toLowerCase());
  cue=d[2];seconds=Math.ceil(unit()-local);
  $('counter').textContent=complete?'All sequences finished':p===3||p===8?leg+' leg '+(p===3?'back':'forward'):'Sequences done: '+Math.floor(i/12)+' / '+cfg.rounds;
  $('figure').setAttribute('aria-label',d[0]+' — '+d[1]+' illustration');
  if(visualIndex!==p){visualIndex=p;from=currentPose||P[d[4]];to=P[d[4]];transitionAt=performance.now();if(matchMedia('(prefers-reduced-motion: reduce)').matches)from=to;}
 }else if(rhythm){
  const state=breathState(t),step=state.step,resting=state.phase==='rest',inhale=state.phase==='in';
  cue=state.cue;seconds=Math.ceil(state.left);
  $('round').textContent=rhythmPreview?(resting?'Quiet rest':'Speed '+(state.rhythmStage+1)+' / 3'):state.rhythmStage<9?'Round '+step.round+' / 3':'Recovery';
  $('poseName').textContent=step.name;$('englishName').textContent=resting?'Relax and breathe naturally':step.bpm+(rhythmPreview?' chant cycles/min · approximate':' breaths/min · reference pace');
  $('instruction').textContent=rhythmPreview?'Observe the chant timing. Keep breathing at your own normal pace; do not copy the rapid pattern.':resting?'Relax, let your breath return to its normal rhythm, and take a quiet moment.':'Follow your instructor-taught rhythm; never force or strain to match the guide.';
  $('counter').textContent=complete?'Session finished':resting?'Resting':state.breath+' / '+step.n+(rhythmPreview?' chant cycles':' breaths');
  $('breathStatus').textContent=complete?'Done':started===null?(t?'Paused':'Ready'):resting?'Rest':rhythmPreview?(inhale?'So':'Hum'):inhale?'Inhale':'Exhale';
  $('breathMotionText').textContent=rhythmPreview?'Illustration only · breathe normally':resting?'Natural breathing':inhale?'Lungs expand':'Lungs relax';
  $('mantraWord').textContent=complete||resting?'SO HUM':inhale?'SO':'HUM';
  $('mantraPrompt').textContent=complete?'Rest in stillness':resting?'Natural breathing':rhythmPreview?'Chant cue · observe':inhale?'Inhale':'Exhale';
  [...$('phaseTrack').children].forEach(el=>el.classList.toggle('active',state.phase===el.dataset.phase&&!complete));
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
 $('clock').classList.toggle('wideClock',(rhythm||med&&cfg.medNatural));$('clock').replaceChildren(document.createTextNode(complete?'✓':(rhythm||med&&cfg.medNatural)?fmt(seconds):String(Math.max(1,seconds))));if(!complete&&!((rhythm||med&&cfg.medNatural))){const span=document.createElement('span');span.textContent='s';$('clock').append(span)}
 $('remaining').textContent=complete?'Finished':fmt(total()-t)+' remaining';
 $('start').textContent=complete?'Start again':started!==null?'Pause':t>0?'Resume training':'Start training';
 $('next').hidden=med;$('previous').hidden=med;$('stopNow').hidden=!rhythm||(!sessionStarted&&started===null)||complete;$('next').disabled=complete||i>=count()-1;$('previous').disabled=i===0;
 $('complete').hidden=!complete;$('complete').textContent=skipped?'Session ended. Skipped poses or stages were not logged.':'Session complete. Take a moment to relax.';
 [...$('sequence').children].forEach((el,j)=>{el.classList.toggle('active',j===p);if(j===p)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current')});
 toggleControls();
 const bs=yoga?null:breathState(t);
 const key=yoga?i+':'+cue:i+':'+bs.breath+':'+bs.phase;
 if(started!==null&&!complete&&key!==lastCue){if(rhythm){if(rhythmPreview){if(bs.phase!=='rest'){if(bs.step.bpm<40)speak(bs.phase==='in'?'So':'Hum');tone(bs.phase==='in'?650:420)}else stopSound();lastCue=key;return}if(key.split(':')[0]!==lastCue.split(':')[0])speak(bs.step.name+(bs.phase==='rest'?'. Breathe naturally.':'. So on the inhale, Hum on the exhale.'));if(bs.phase!=='rest')tone(bs.phase==='in'?650:420);lastCue=key;return}if(med){say(cfg.medNatural?'Breathe naturally. Silently repeat So as you breathe in, Hum as you breathe out.':bs.phase==='in'?'So':'Hum');lastCue=key;return}const lead=yoga?(p===3||p===8?legFor(Math.floor(i/12))+' leg '+(p===3?'back':'forward')+'. ':poses[p][1]+'. '):key.split(':')[0]!==lastCue.split(':')[0]?stages[p][1]+'. ':'';say(lead+cue);lastCue=key}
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
 if(approved||mode==='rhythmic'&&rhythmPreview){begin();return}
 $('clearanceText').textContent=mode==='surya'?'This sequence includes bending, plank, and downward dog. If you have high blood pressure, heart disease or another relevant health condition, practice only after medical clearance and with modifications as recommended. If your blood pressure is uncontrolled, do not perform the full sequence. Continue breathing; never hold your breath.':cfg.trained?'This four-phase sequence includes breath retention after both inhaling and exhaling. Only use it if you are an adult trained in this technique and have no contraindications. Do not use it if you have high blood pressure, heart or lung disease, are pregnant, or are recovering from illness/surgery. Use gentle mode instead. Stop immediately and breathe normally if you feel dizzy, short of breath or uncomfortable.':mode==='rhythmic'?'This advanced routine includes very rapid breathing. Only adults previously trained by a qualified instructor should use it, with appropriate medical clearance and no contraindications. Avoid rapid breathwork during pregnancy, recovery from surgery, or with heart, blood pressure, respiratory, neurological or serious mental health concerns unless specifically cleared. Sit safely. Stop immediately and return to normal breathing if uncomfortable. This is a reference timer, not instruction in the official technique.':mode==='sohum'?'Sit comfortably and breathe naturally. Silently repeat the mantra in your own mind; do not hold or force the breath. Switch to own natural rhythm if the visual guide feels uncomfortable.':'Breathe gently with no deliberate holds or force. Ask your healthcare provider about breathing exercises if you have a medical condition.';
 $('confirmText').textContent=mode==='rhythmic'?'I am an adult already trained in this practice, have appropriate clearance, and will stop if uncomfortable.':mode==='breathing'&&cfg.trained?'I am an adult trained in this practice, without contraindications, and will stop if uncomfortable.':'I understand and am ready to practice within my limits.';
 $('confirm').checked=false;$('accept').disabled=true;$('clearance').showModal()
}
$('confirm').onchange=()=>{$('accept').disabled=!$('confirm').checked};$('cancel').onclick=()=>$('clearance').close();
$('accept').onclick=()=>{if(!$('confirm').checked)return;approved=true;$('clearance').close();begin()};
$('start').onclick=requestStart;$('reset').onclick=reset;$('stopNow').onclick=()=>{approved=false;reset()};
$('previous').onclick=()=>jump(slot(time())-1);$('next').onclick=()=>jump(slot(time())+1);
$('suryaTab').onclick=()=>{location.hash='surya';setMode('surya')};$('breathTab').onclick=()=>{location.hash='breathing';setMode('breathing')};$('sohumTab').onclick=()=>{location.hash='sohum';setMode('sohum')};$('sohumMode').onchange=()=>{const m=$('sohumMode').value;location.hash=m;setMode(m)};$('meditationVisual').onchange=updateMeditationVisual;
function modeFromHash(){const h=location.hash.slice(1);if(h==='rhythmic-preview')setMode(h);else if(h==='sohum-shiva'){$('meditationVisual').value='shiva';setMode('sohum');updateMeditationVisual()}else setMode(h)}
window.addEventListener('hashchange',modeFromHash);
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
 const state=breathState(time()), stage=state.stage, rest=state.phase==='rest'||complete, gentle=!cfg.trained,med=isMeditation();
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
 }else if(mode==='breathing'||isMeditation())drawBreathing(now);
 anim=requestAnimationFrame(draw)
}
readSettings();modeFromHash();uiHistory();render();anim=requestAnimationFrame(draw);
setInterval(render,100);
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
