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
 ['Stage 1','Lower-rib awareness','Notice comfortable movement around the lower ribs and abdomen. Rest your hands on your lap or lower ribs.'],
 ['Stage 2','Middle-rib awareness','Notice the movement around the sides of your rib cage. Let your shoulders relax.'],
 ['Stage 3','Upper-chest awareness','Notice subtle movement in your upper chest without lifting the shoulders or forcing a deeper breath.']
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
const cfg={};let mode='surya',elapsed=0,started=null,lastCue='',complete=false,skipped=false,approved=false,wake=null,audio=null,anim=null,visualIndex=-1,from=null,to=null,transitionAt=0,currentPose=null,starting=false;
const fmt=s=>{const n=Math.max(0,Math.ceil(s));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
function readSettings(){
 cfg.speed=Number($('speed').value);cfg.rounds=Number($('rounds').value);cfg.first=$('firstLeg').value;cfg.breaths=Number($('breaths').value);
 [cfg.inhale,cfg.exhale]=$('pace').value.split(',').map(Number);
}
function unit(){return mode==='surya'?cfg.speed:cfg.breaths*(cfg.inhale+cfg.exhale)}
function count(){return mode==='surya'?12*cfg.rounds:3}
function total(){return count()*unit()}
function time(){return Math.min(total(),elapsed+(started===null?0:(performance.now()-started)/1000))}
function slot(t){return Math.max(0,Math.min(count()-1,Math.floor(t/unit())))}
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
 h.push(new Date().toLocaleString()+' · '+(mode==='surya'?'Surya Namaskar · '+cfg.rounds+' sequence(s)':'Three-stage breathing · '+cfg.breaths+' breaths/stage'));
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
function reset(){started=null;elapsed=0;complete=false;skipped=false;lastCue='';visualIndex=-1;release();stopSound();render()}
function toggleControls(){const locked=started!==null||(elapsed>0&&!complete);['speed','rounds','firstLeg','breaths','pace'].forEach(x=>$(x).disabled=locked)}
function setMode(m){
 if(m!=='surya'&&m!=='breathing')m='surya';
 if(m===mode&&$('sequence').children.length)return;
 stop();mode=m;approved=false;readSettings();
 $('suryaTab').setAttribute('aria-pressed',String(m==='surya'));$('breathTab').setAttribute('aria-pressed',String(m==='breathing'));
 const yoga=m==='surya';$('title').textContent=yoga?'Surya Namaskar':'Three-stage pranayama';$('subtitle').textContent=yoga?'12 poses · guided motion':'Gentle breathing companion · no holds';
 $('yogaSettings').hidden=!yoga;$('breathSettings').hidden=yoga;$('figure').hidden=!yoga;$('breathingVisual').hidden=yoga;
 $('visualTag').textContent=yoga?'POSTURE DEMO':'BREATHING GUIDE';
 $('sequenceTitle').textContent=yoga?'Pose sequence':'Three stages';
 $('safetyText').textContent=yoga?'If you have high blood pressure, heart problems or other relevant conditions, get medical clearance for this sequence, especially forward folds, downward dog and demanding poses. Do not hold your breath or force a stretch.':'This is a gentle lower/middle/upper breathing-awareness timer, not the official Art of Living Three-Stage Breathing® protocol. The official Ujjayi hand positions and rhythm are taught in its SKY course. Breathe naturally, without breath retention or forceful inhaling or exhaling.';
 $('source').href=yoga?'https://www.harvardhealth.org/heart-health/yoga-and-high-blood-pressure':'https://www.artofliving.org/us-en/three-stage-breathing';
 $('source').textContent=yoga?'Yoga and blood pressure guidance ↗':'Official Art of Living course information ↗';
 buildList();reset();
}
function buildList(){
 const list=$('sequence');list.replaceChildren();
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
 elapsed=i*unit();complete=false;started=running?performance.now():null;lastCue='';stopSound();render()
}
function finish(){
 started=null;elapsed=total();complete=true;release();stopSound();log();
 if($('voice').checked&&'speechSynthesis'in window){const u=new SpeechSynthesisUtterance('Session complete. Relax and breathe normally.');speechSynthesis.speak(u)}
}
function render(){
 let t=time();if(t>=total()&&started!==null){finish();t=total()}
 const i=slot(t),p=position(t),local=complete?unit():t-i*unit(),yoga=mode==='surya';
 $('progress').value=t/total();$('position').textContent=yoga?'Pose '+(p+1)+' of 12':'Stage '+(p+1)+' of 3';
 let cue,seconds,phase=0;
 if(yoga){
  const round=Math.floor(i/12),d=poses[p],leg=legFor(round);
  $('round').textContent='Sequence '+(round+1)+' / '+cfg.rounds;
  $('poseName').textContent=d[0];$('englishName').textContent=d[1];$('instruction').textContent=d[3].replace('{leg}',leg.toLowerCase());
  cue=d[2];seconds=Math.ceil(unit()-local);
  $('counter').textContent=complete?'All sequences finished':p===3||p===8?leg+' leg '+(p===3?'back':'forward'):'Sequences done: '+Math.floor(i/12)+' / '+cfg.rounds;
  $('figure').setAttribute('aria-label',d[0]+' — '+d[1]+' illustration');
  if(visualIndex!==p){visualIndex=p;from=currentPose||P[d[4]];to=P[d[4]];transitionAt=performance.now();if(matchMedia('(prefers-reduced-motion: reduce)').matches)from=to;}
 }else{
  const b=stages[p],cycle=cfg.inhale+cfg.exhale,breath=Math.min(cfg.breaths-1,Math.floor(local/cycle));
  phase=local%cycle;const inhale=phase<cfg.inhale;cue=inhale?'Inhale gently':'Exhale gently';
  $('round').textContent='Breath '+(complete?cfg.breaths:breath+1)+' / '+cfg.breaths;
  $('poseName').textContent=b[1];$('englishName').textContent=b[0]+' · Gentle awareness';$('instruction').textContent=b[2];
  seconds=Math.ceil(inhale?cfg.inhale-phase:cycle-phase);
  $('counter').textContent=complete?'All three stages finished':'Breaths done: '+(complete?cfg.breaths:Math.floor(local/cycle))+' / '+cfg.breaths;
  const scale=complete?.55:inhale?.55+.43*phase/cfg.inhale:.98-.43*(phase-cfg.inhale)/cfg.exhale;
  $('orb').style.transform='scale('+scale+')';$('orbLabel').textContent=complete?'Done':started!==null?inhale?'Inhale':'Exhale':t?'Paused':'Ready';
  [...document.querySelectorAll('.zones span')].forEach((el,j)=>el.classList.toggle('focus',j===2-p));
 }
 $('cue').textContent=complete?'Session complete':cue;$('cue').classList.toggle('exhale',cue.startsWith('Exhale'));
 $('clock').replaceChildren(document.createTextNode(complete?'✓':String(Math.max(1,seconds))));if(!complete){const span=document.createElement('span');span.textContent='s';$('clock').append(span)}
 $('remaining').textContent=complete?'Finished':fmt(total()-t)+' remaining';
 $('start').textContent=complete?'Start again':started!==null?'Pause':t>0?'Resume training':'Start training';
 $('next').disabled=complete||i>=count()-1;$('previous').disabled=i===0;
 $('complete').hidden=!complete;$('complete').textContent=skipped?'Session ended. Skipped poses or stages were not logged.':'Session complete. Take a moment to relax.';
 [...$('sequence').children].forEach((el,j)=>{el.classList.toggle('active',j===p);if(j===p)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current')});
 toggleControls();
 const key=yoga?i+':'+cue:i+':'+Math.floor(local/(cfg.inhale+cfg.exhale))+':'+cue;
 if(started!==null&&!complete&&key!==lastCue){const lead=yoga?(p===3||p===8?legFor(Math.floor(i/12))+' leg '+(p===3?'back':'forward')+'. ':poses[p][1]+'. '):key.split(':')[0]!==lastCue.split(':')[0]?stages[p][1]+'. ':'';say(lead+cue);lastCue=key}
}
async function begin(){
 if(starting||started!==null)return;starting=true;
 if(complete)reset();
 // Previewing later steps does not count as a full workout.
 if(elapsed>0&&!lastCue)skipped=true;
 try{if($('beep').checked){audio=audio||new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{})}}catch{}
 started=performance.now();lastCue='';starting=false;render();requestWake();
}
function requestStart(){
 if(started!==null){stop();render();return}
 if(approved){begin();return}
 $('clearanceText').textContent=mode==='surya'?'This sequence includes bending, plank, and downward dog. If you have high blood pressure, heart disease or another relevant health condition, practice only after medical clearance and with modifications as recommended. If your blood pressure is uncontrolled, do not perform the full sequence. Continue breathing; never hold your breath.':'This is a gentle practice companion rather than the official Art of Living course. Do not use breath retention, forceful breathing or an uncomfortable tempo. Ask your healthcare provider about breathing exercises if you have a medical condition.';
 $('confirm').checked=false;$('accept').disabled=true;$('clearance').showModal()
}
$('confirm').onchange=()=>{$('accept').disabled=!$('confirm').checked};$('cancel').onclick=()=>$('clearance').close();
$('accept').onclick=()=>{if(!$('confirm').checked)return;approved=true;$('clearance').close();begin()};
$('start').onclick=requestStart;$('reset').onclick=reset;
$('previous').onclick=()=>jump(slot(time())-1);$('next').onclick=()=>jump(slot(time())+1);
$('suryaTab').onclick=()=>{location.hash='surya';setMode('surya')};$('breathTab').onclick=()=>{location.hash='breathing';setMode('breathing')};
window.addEventListener('hashchange',()=>setMode(location.hash.slice(1)));
['speed','rounds','firstLeg','breaths','pace'].forEach(x=>$(x).onchange=()=>{readSettings();reset()});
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
function draw(now){
 if(mode==='surya'&&to){
  let f=Math.min(1,(now-transitionAt)/850);f=f*f*(3-2*f);
  currentPose=to.map((v,i)=>v.map((n,j)=>from[i][j]+(n-from[i][j])*f));figure(currentPose);
 }
 anim=requestAnimationFrame(draw)
}
readSettings();setMode(location.hash.slice(1)==='breathing'?'breathing':'surya');uiHistory();render();anim=requestAnimationFrame(draw);
setInterval(render,100);
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
