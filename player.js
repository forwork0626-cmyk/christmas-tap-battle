import {rpc} from './config.js?v=133';
const $=id=>document.getElementById(id);let user,round,events=[],offset=0,phase='',busy=false,submitted=false,submitting=false,finished=false,lastPoll=0,nextSubmit=0,activeReady=false,lastSuccess=0,readyPending=false,connectionError=false;const msg=t=>$('message').textContent=t;const now=()=>performance.now()+offset;const key=()=>`ct-taps-${user.participant_id}-${round.round_id}`;
function restore(){try{return JSON.parse(localStorage.getItem('ct-player'));}catch{return null}}
function enter(u){user=u;try{localStorage.setItem('ct-player',JSON.stringify(u));}catch{}$('login').hidden=true;$('game').hidden=false;$('identity').textContent=`${u.english_name} · ${u.event_shift||u.shift} SESSION`;poll();}
$('loginForm').onsubmit=async e=>{e.preventDefault();try{enter(await rpc('player_login',{p_employee_no:$('emp').value,p_access_code:$('code').value}));$('code').value='';msg('');}catch(e){msg(e.message)}};
$('logout').onclick=async()=>{if(!confirm('Sign out? 確定登出？'))return;try{await rpc('player_logout',{p_token:user.token});clearPlayer();}catch(e){msg(e.message)}};
function clearPlayer(){try{localStorage.removeItem('ct-player')}catch{} location.reload();}
$('ready').onclick=async()=>{if(readyPending||!user)return;readyPending=true;$('ready').disabled=true;try{const r=await rpc('player_set_ready',{p_token:user.token,p_ready:!activeReady});activeReady=r.is_ready;$('ready').textContent=activeReady?'READY ✓｜已準備':'I’M READY｜準備完成';await poll()}catch(e){msg(e.message)}finally{readyPending=false;$('ready').disabled=false}};
async function poll(){if(!user||busy)return;busy=true;try{let t=performance.now();const s=await rpc('player_game_state',{p_token:user.token});lastSuccess=performance.now();connectionError=false;if(!round?.start_at||s.round_id!==round.round_id||!['COUNTDOWN','PLAYING'].includes(phase))offset=Date.parse(s.server_now)-(t+performance.now())/2;activeReady=s.is_ready;$('ready').textContent=activeReady?'READY ✓｜已準備':'I’M READY｜準備完成';if(s.round_id!==round?.round_id){saveTaps();dirty=false;finished=false;$('game').hidden=false;$('result').hidden=true;round=s;events=[];submitted=false;try{if(s.round_id)events=JSON.parse(localStorage.getItem(key())||'[]')}catch{} $('score').textContent=events.length;nextSubmit=0;}else round=s;if(s.phase==='REVEALED'){if(!finished)await result();}else if(!s.round_id){events=[];submitted=false;$('score').textContent=0;}}catch(e){connectionError=true;if(/Invalid or expired token/i.test(e.message)){clearPlayer();return;}msg(e.message)}finally{busy=false}}
async function submit(){if(submitting||submitted||!user||!round||performance.now()<nextSubmit)return;saveTaps();submitting=true;nextSubmit=performance.now()+1000+Math.random()*1000;const rid=round.round_id;try{const s=await rpc('player_submit_score',{p_token:user.token,p_round_id:rid,p_tap_events:events});if(round.round_id===rid){submitted=true;msg(`Score received: ${s.score}｜成績已收到`)}}catch(e){msg(e.message)}finally{submitting=false}}
async function result(){const r=await rpc('player_get_result',{p_token:user.token});if(!r.revealed)return;const l=await rpc('player_leaderboard',{p_token:user.token});$('game').hidden=true;$('result').hidden=false;$('resultTitle').textContent=r.is_winner?'YOU WIN! 恭喜得獎':'GAME RESULTS';$('resultBody').textContent=r.submitted?`Score: ${r.score} · Rank: ${r.rank??'—'} / ${r.total_players}`:'No submitted score｜未收到成績';const table=document.createElement('table');for(const a of [['Rank','Player','Score'],...(l.leaderboard||[]).map(x=>[x.rank,x.player+(x.is_me?' (YOU)':''),x.score])]){const tr=table.insertRow();for(const v of a)tr.insertCell().textContent=v;}$('leaders').replaceChildren(table);finished=true;}
let dirty=false,lastSave=0;
function saveTaps(){if(!dirty||!user||!round?.round_id)return;try{localStorage.setItem(key(),JSON.stringify(events));dirty=false;lastSave=performance.now()}catch{}}
function countTap(){if(phase!=='PLAYING'||$('tap').disabled||!round)return;const ms=Math.floor(now()-Date.parse(round.start_at));if(ms<0||ms>=round.duration_seconds*1000||events.length>=1500)return;events.push(Math.max(ms,events.length?events[events.length-1]:0));dirty=true;}
// Prefer Pointer Events; avoid persistent pointer capture or a permanent lock.
const tap=$('tap');
let activePointer=null, activeSince=0, lastAccepted=-Infinity;
const resetTouch=()=>{activePointer=null;activeSince=0};
function acceptTap(){const t=performance.now();if(t-lastAccepted<18)return;lastAccepted=t;countTap()}
if(window.PointerEvent){
 tap.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&e.button!==0)return;
  if(e.cancelable)e.preventDefault();
  if(activePointer!==null&&performance.now()-activeSince<350)return;
  // Primary pointer is preferred; a stale lock must not block a new contact forever.
  activePointer=e.pointerId;activeSince=performance.now();acceptTap();
 },{passive:false});
 const release=e=>{if(e.pointerId===activePointer)resetTouch()};
 for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,release,true);
}else if('ontouchstart' in window||navigator.maxTouchPoints>0){
 tap.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault();if(e.touches.length===1)acceptTap()},{passive:false});
}else{tap.addEventListener('mousedown',e=>{if(e.button===0){e.preventDefault();acceptTap()}})}
// Independent recovery when the browser consumes a multi-finger gesture.
for(const name of ['touchend','touchcancel'])window.addEventListener(name,e=>{if(e.touches.length===0||name==='touchcancel')resetTouch()}, {capture:true,passive:true});
for(const name of ['blur','focus','pagehide','pageshow'])window.addEventListener(name,resetTouch);
document.addEventListener('visibilitychange',resetTouch);
tap.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('pagehide',saveTaps);
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveTaps()});
function tick(){if(user&&!finished){const t=now(),s=round;let p=s?.phase||'WAITING',left=30;if(s?.start_at&&!['REVEALED','CANCELLED','WAITING'].includes(p)){const start=Date.parse(s.start_at),end=Date.parse(s.end_at),deadline=Date.parse(s.submission_deadline);if(t<start){p='COUNTDOWN';left=(start-t)/1000}else if(t<end){p='PLAYING';left=(end-t)/1000}else{p=t<deadline?'COLLECTING':'REVIEW';left=0;if(s.round_type==='OFFICIAL'&&activeReady&&p==='COLLECTING'){if(!nextSubmit)nextSubmit=performance.now()+Math.random()*1800;submit();}}}if(phase!==p){saveTaps();resetTouch();}phase=p;if(dirty){$('score').textContent=events.length;if(performance.now()-lastSave>=250)saveTaps()}$('connection').textContent=connectionError?'Connection interrupted · retrying':lastSuccess&&performance.now()-lastSuccess<6500?'Connected · 已連線':'Connecting…';$('eligibility').textContent=s?.round_type==='OFFICIAL'&&['COUNTDOWN','PLAYING','COLLECTING','REVIEW'].includes(p)&&!activeReady?'NOT ELIGIBLE · 未完成準備，無法參賽':activeReady?'READY ✓ · 已準備':'Press I’M READY before the game · 請先準備';$('phase').textContent=({WAITING:'WAITING FOR HOST',COUNTDOWN:'GET READY!',PLAYING:'GO! TAP! TAP! TAP!',COLLECTING:'TIME’S UP! Collecting scores',REVIEW:'WAITING FOR RESULTS',REVEALED:'RESULTS'})[p]||p;$('time').textContent=Math.max(0,left).toFixed(1);$('bar').style.width=`${Math.min(100,left/(s?.duration_seconds||30)*100)}%`;const disabled=p!=='PLAYING'||(s?.round_type==='OFFICIAL'&&!activeReady);if(tap.disabled!==disabled)tap.disabled=disabled;$('ready').hidden=!!s&&['COUNTDOWN','PLAYING','COLLECTING','REVIEW'].includes(p)&&s.round_type==='OFFICIAL';if(performance.now()-lastPoll>1800+Math.random()*600){lastPoll=performance.now();poll()}}requestAnimationFrame(tick)}
setInterval(()=>{if(finished)poll()},3000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});window.addEventListener('online',()=>poll());
const previous=restore();if(previous?.token)enter(previous);requestAnimationFrame(tick);
