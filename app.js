(()=>{
const SB_URL='https://kuvvydwjmtwkvlimghin.supabase.co';
const SB_KEY='sb_publishable_3TNd7U6skJidO53PtRgPZg_o2gu2Vk8'; // publishable key: safe to be public; row level security protects each user's data
const sb=supabase.createClient(SB_URL,SB_KEY);
const $=s=>document.querySelector(s);
const PRAC_REPS=2,GOAL=120,REV=[1,3,7,15,30],MAX_SESSION=180;
const pad=n=>String(n).padStart(2,'0');
const dstr=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>dstr(new Date());
const daysBetween=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const byId=Object.fromEntries(T.map(t=>[t.id,t]));
const PHS=Object.keys(PH);
const fresh=()=>({start:today(),done:{},mins:{},quiz:{},prac:{},qlog:[],touched:{},watched:{},lang:'te'});
const LS={get(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
let WA=null,S=fresh(),user=null,saveT=null,Q=null,sheetId=null,openPhase=null,openPm=null;

/* ---------- helpers ---------- */
let toastT;function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),2200)}
function setSync(state){const d=$('#dot'),s=$('#sync');d.className='dot'+(state==='saving'?' busy':state==='off'?' off':'');s.textContent=state==='saving'?'saving…':state==='off'?'offline – saved on phone':'synced'}

/* ---------- auth ---------- */
let mode='in',recovery=false,lastEmail='';
function setMode(m){mode=m;document.querySelectorAll('#authSeg button').forEach(x=>x.classList.toggle('on',x.dataset.m===m));$('#authBtn').textContent=m==='in'?'Login':m==='up'?'Create account':'Save new password';$('#pw').autocomplete=m==='in'?'current-password':'new-password';$('#forgot').classList.toggle('hide',m!=='in');msg('')}
function msg(t,ok){const m=$('#authMsg');m.textContent=t;m.className='msg '+(ok?'okm':'err')}
function showSent(email){lastEmail=email;$('#authFields').classList.add('hide');$('#authSeg').classList.add('hide');$('#authSent').classList.remove('hide');$('#sentTxt').textContent='We sent a confirmation link to '+email+'. Tap it, then come back and login.';msg('')}
function hideSent(){$('#authFields').classList.remove('hide');$('#authSeg').classList.remove('hide');$('#authSent').classList.add('hide')}
document.querySelectorAll('#authSeg button').forEach(b=>b.onclick=()=>setMode(b.dataset.m));
$('#pwToggle').onclick=()=>{const p=$('#pw'),s=p.type==='password';p.type=s?'text':'password';$('#pwToggle').textContent=s?'Hide':'Show'};
const nice=e=>{const m=(e&&e.message)||'Something went wrong';if(/Invalid login/i.test(m))return'Wrong email or password.';if(/not confirmed/i.test(m))return'Please confirm your email first — check your inbox (and spam).';if(/already registered/i.test(m))return'This email already has an account. Use Login.';if(/rate limit/i.test(m))return'Too many emails sent. Wait a few minutes and try again.';return m};
$('#authForm').onsubmit=async e=>{e.preventDefault();const email=$('#em').value.trim(),password=$('#pw').value;
 if(mode!=='reset'&&!/^\S+@\S+\.\S+$/.test(email)){msg('Enter a valid email.');return}
 if(password.length<6){msg('Password must be at least 6 characters.');return}
 const btn=$('#authBtn'),label=btn.textContent;btn.disabled=true;btn.textContent='Please wait…';msg('');
 try{
  if(mode==='reset'){const{error}=await sb.auth.updateUser({password});if(error)throw error;recovery=false;setMode('in');toast('Password updated');const{data}=await sb.auth.getSession();if(data.session)await enter(data.session.user);return}
  if(mode==='up'){const{data,error}=await sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}});if(error)throw error;
   if(data.user&&data.user.identities&&data.user.identities.length===0){msg('This email already has an account. Use Login.');return}
   if(!data.session)showSent(email)}
  else{const{error}=await sb.auth.signInWithPassword({email,password});if(error)throw error}
 }catch(err){msg(nice(err))}finally{btn.disabled=false;btn.textContent=label}};
$('#forgot').onclick=async()=>{const email=$('#em').value.trim();if(!/^\S+@\S+\.\S+$/.test(email)){msg('Type your email above first.');$('#em').focus();return}
 const{error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});msg(error?nice(error):'Password reset link sent. Check your email.',!error)};
$('#resend').onclick=async()=>{const{error}=await sb.auth.resend({type:'signup',email:lastEmail,options:{emailRedirectTo:location.origin+location.pathname}});msg(error?nice(error):'Sent again. Check inbox and spam.',!error)};
$('#backLogin').onclick=()=>{hideSent();setMode('in')};

sb.auth.onAuthStateChange((ev,session)=>{
 if(ev==='PASSWORD_RECOVERY'){recovery=true;showAuth();hideSent();$('#authSeg').classList.add('hide');setMode('reset');$('#em').value=session?.user?.email||'';msg('Type your new password.',true);return}
 if(recovery)return;
 setTimeout(()=>{if(session?.user){enter(session.user)}else if(ev==='SIGNED_OUT'||!user){user=null;showAuth()}},0)});
function showAuth(){$('#auth').classList.remove('hide');$('#app').classList.add('hide');closeSheet(true)}
async function enter(u){if(user&&user.id===u.id)return;user=u;await loadState();loadWA();$('#auth').classList.add('hide');$('#app').classList.remove('hide');$('#who').textContent=u.email;$('#avBtn').textContent=(u.email||'U')[0].toUpperCase();restoreTimer();renderAll();if(location.hash.startsWith('#lesson-'))openSheet(location.hash.slice(8),true)}

/* ---------- menu ---------- */
$('#avBtn').onclick=e=>{e.stopPropagation();const m=$('#menu'),h=m.classList.toggle('hide');$('#avBtn').setAttribute('aria-expanded',String(!h))};
document.addEventListener('click',e=>{if(!e.target.closest('#menu')&&!e.target.closest('#avBtn'))$('#menu').classList.add('hide')});
$('#logout').onclick=async()=>{$('#menu').classList.add('hide');stopTimer(true);await flush();await sb.auth.signOut();user=null;showAuth();setMode('in')};
$('#mReset').onclick=()=>{S.start=today();save();renderAll();$('#menu').classList.add('hide');toast('Plan restarted from today')};

/* ---------- Alerts: Telegram (main) + WhatsApp (optional) ---------- */
const tgOn=()=>!!(WA&&WA.tg_chat_id),waOn=()=>!!(WA&&WA.wa_phone&&WA.wa_key);
async function loadWA(){try{const{data}=await sb.from('settings').select('*').eq('user_id',user.id).maybeSingle();WA=data||null}catch(e){WA=null}renderWABanner()}
function renderWABanner(){const b=$('#waBanner');if(b)b.classList.toggle('hide',tgOn()||waOn())}
async function waComplete(t,n){if(!((tgOn()&&WA.tg_complete)||(waOn()&&WA.wa_complete)))return;
 try{const{data,error}=await sb.functions.invoke('notify',{body:{type:'complete',topic_id:t.id,title:t.t,next:n?n.t:''}});
  const sent=data&&(data.telegram||data.whatsapp);setTimeout(()=>toast(error||!sent?'Could not send notes — check Alerts':'📄 Notes sent to '+(data.telegram?'Telegram':'WhatsApp')),2400)}catch(e){}}
async function savePrefs(patch){const row=Object.assign({user_id:user.id,updated_at:new Date().toISOString()},patch);const{error}=await sb.from('settings').upsert(row);if(!error)WA=Object.assign(WA||{},row);return error}
function openSettings(fromHash){sheetId='settings';$('#sheetTitle').textContent='Alerts';const w=WA||{},on=tgOn();
 $('#sheetBody').innerHTML=`<div class="card sec" style="border-color:${on?'var(--ok)':'var(--line)'}">
  <div class="row" style="justify-content:space-between"><h3 style="margin:0">✈️ Telegram</h3><span class="pill" style="${on?'background:var(--okbg);color:var(--ok)':''}">${on?'Connected':'Recommended'}</span></div>
  <p class="mut" style="margin:8px 0 12px">${on?'Connected'+(w.tg_name?' as '+String(w.tg_name).replace(/[<>&"]/g,''):'')+'. Notes PDF arrives as a file when you complete a topic, plus a report at 8:30 PM. Send /today to the bot any time.':'Get the notes PDF as a file in Telegram every time you complete a topic, and a report every night at 8:30 PM. Free, 10-second setup.'}</p>
  ${on?`<label class="row" style="gap:10px"><input type="checkbox" id="tgC" style="width:22px;min-height:22px" ${w.tg_complete===false?'':'checked'}> Notes PDF when I complete a topic</label>
  <label class="row" style="gap:10px;margin-top:8px"><input type="checkbox" id="tgD" style="width:22px;min-height:22px" ${w.tg_daily===false?'':'checked'}> Nightly report at 8:30 PM</label>
  <div class="actions"><button id="tgTest">Send test</button><button id="tgOff" style="color:var(--bad)">Disconnect</button></div>`
  :`<button class="pri block" id="tgLink">Connect Telegram</button><a class="hide" id="tgGo" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;min-height:50px;border-radius:13px;background:#229ED9;color:#fff;font-weight:700;text-decoration:none;margin-top:8px">Open Telegram → tap Start</a><p class="mut hide" id="tgHint" style="margin:8px 0 0">After tapping <b>Start</b> in Telegram, come back here — it connects automatically.</p>`}
  <div class="msg" id="tgMsg" role="status"></div></div>
 <details class="card sec"${waOn()?' open':''}><summary style="cursor:pointer;font-weight:600;min-height:28px">💬 WhatsApp (optional${waOn()?' · on':''})</summary>
  <p class="mut">Uses the free CallMeBot service (personal use, text + PDF link). 1) Open <a href="https://www.callmebot.com/blog/free-api-whatsapp-messages/" target="_blank" rel="noopener" style="color:var(--acc)">CallMeBot setup ↗</a> and save the bot number. 2) Send it <b>I allow callmebot to send me messages</b>. 3) Enter the APIKEY it replies with.</p>
  <form id="waForm"><label class="mut" for="waPhone" style="display:block;margin-bottom:6px">WhatsApp number (with country code)</label><input id="waPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+919876543210" value="${(w.wa_phone||'').replace(/[^+0-9]/g,'')}">
  <label class="mut" for="waKey" style="display:block;margin:12px 0 6px">CallMeBot API key</label><input id="waKey" type="password" autocomplete="off" placeholder="e.g. 1234567" value="${(w.wa_key||'').replace(/[^0-9A-Za-z]/g,'')}">
  <label class="row" style="margin-top:14px;gap:10px"><input type="checkbox" id="waC" style="width:22px;min-height:22px" ${w.wa_complete===false?'':'checked'}> Notes link when I complete a topic</label>
  <label class="row" style="margin-top:8px;gap:10px"><input type="checkbox" id="waD" style="width:22px;min-height:22px" ${w.wa_daily===false?'':'checked'}> Nightly report</label>
  <div class="actions"><button class="pri" type="submit" id="waSave">Save</button><button type="button" id="waTest">Send test</button></div><div class="msg" id="waMsg" role="status"></div></form></details>`;
 $('#sheet').classList.remove('hide');document.body.style.overflow='hidden';if(!fromHash&&location.hash!=='#settings')history.pushState(null,'','#settings');
 const m=(id,t,ok)=>{const e=$(id);e.textContent=t;e.className='msg '+(ok?'okm':'err')};
 if(on){$('#tgC').onchange=e=>savePrefs({tg_complete:e.target.checked});$('#tgD').onchange=e=>savePrefs({tg_daily:e.target.checked});
  $('#tgTest').onclick=async()=>{const{data,error}=await sb.functions.invoke('notify',{body:{type:'test'}});m('#tgMsg',!error&&data&&data.telegram?'Test sent — check Telegram ✓':'Could not send. Try Disconnect and connect again.',!error&&data&&data.telegram)};
  $('#tgOff').onclick=async()=>{await sb.functions.invoke('notify',{body:{type:'tg-unlink'}});await loadWA();openSettings(true);toast('Telegram disconnected')}}
 else{$('#tgLink').onclick=async()=>{const b=$('#tgLink');b.disabled=true;b.textContent='Preparing…';const{data,error}=await sb.functions.invoke('notify',{body:{type:'tg-link'}});
  if(error||!data||!data.url){m('#tgMsg','Telegram is not ready yet. Try again in a minute.');b.disabled=false;b.textContent='Connect Telegram';return}
  b.classList.add('hide');const g=$('#tgGo');g.href=data.url;g.classList.remove('hide');$('#tgHint').classList.remove('hide');pollTg()}}
 const saveWA=async()=>{const phone=$('#waPhone').value.replace(/[^+0-9]/g,''),key=$('#waKey').value.trim();
  if(!/^\+\d{10,15}$/.test(phone)){m('#waMsg','Enter the number with country code, like +919876543210');return false}
  if(!key){m('#waMsg','Enter the API key from CallMeBot');return false}
  const err=await savePrefs({wa_phone:phone,wa_key:key,wa_complete:$('#waC').checked,wa_daily:$('#waD').checked});if(err){m('#waMsg',err.message);return false}renderWABanner();return true};
 $('#waForm').onsubmit=async e=>{e.preventDefault();if(await saveWA())m('#waMsg','Saved ✓',true)};
 $('#waTest').onclick=async()=>{if(await saveWA()){const{data,error}=await sb.functions.invoke('notify',{body:{type:'test'}});m('#waMsg',!error&&data&&data.whatsapp?'Test sent — check WhatsApp ✓':'Could not send. Check number and key (activation can take 2 min).',!error&&data&&data.whatsapp)}};
 renderTimer()}
let pollT=null;function pollTg(){clearInterval(pollT);let n=0;pollT=setInterval(async()=>{n++;if(sheetId!=='settings'||n>60){clearInterval(pollT);return}await loadWA();if(tgOn()){clearInterval(pollT);openSettings(true);toast('✈️ Telegram connected!')}},3000)}
$('#mWA').onclick=()=>{$('#menu').classList.add('hide');openSettings()};

/* ---------- data ---------- */
async function loadState(){S=fresh();const ls=LS.get('sd_'+user.id);if(ls)Object.assign(S,ls);
 try{const{data,error}=await sb.from('progress').select('state').eq('user_id',user.id).maybeSingle();if(error)throw error;
  if(data&&data.state&&data.state.done&&(!S.updated||(data.state.updated||'')>=S.updated))S=Object.assign(fresh(),data.state);setSync('ok')}catch(e){setSync('off')}
 for(const k of ['done','mins','quiz','prac','touched','watched'])S[k]=S[k]||{};S.qlog=S.qlog||[]}
function save(){S.updated=new Date().toISOString();S.summary=summary();LS.set('sd_'+user.id,S);clearTimeout(saveT);setSync('saving');saveT=setTimeout(flush,1200)}
async function flush(){clearTimeout(saveT);if(!user)return;try{const{error}=await sb.from('progress').upsert({user_id:user.id,email:user.email,state:S,updated_at:new Date().toISOString()});setSync(error?'off':'ok')}catch(e){setSync('off')}}
window.addEventListener('online',()=>user&&flush());
function summary(){const d=today(),nm=k=>byId[k]?.t||k;return{date:d,minutesToday:S.mins[d]||0,doneToday:Object.keys(S.done).filter(k=>S.done[k]===d).map(nm),classesWatchedToday:Object.keys(S.watched).filter(k=>S.watched[k]===d).map(nm),practicedToday:Object.keys(S.touched).filter(k=>S.touched[k]===d).map(nm),quizzesToday:S.qlog.filter(q=>q.d===d).map(q=>nm(q.id)+' '+q.pct+'%'),totalDone:Object.keys(S.done).length,totalTopics:T.length,next:nextTopic()?.t||'All done',expectedTopic:expected().t,streak:streak(),dueRevision:dueRev().map(t=>t.t)}}

/* ---------- logic ---------- */
function reps(t){const p=S.prac[t.id]||[];let r=0;t.p.forEach((_,i)=>r+=Math.min(p[i]||0,PRAC_REPS));return r/(t.p.length*PRAC_REPS)}
function best(t){return S.quiz[t.id]?.length?Math.max(...S.quiz[t.id]):null}
function mastery(t){return Math.round(reps(t)*40+(best(t)||0)*.6)}
function nextTopic(){return T.find(t=>!S.done[t.id])}
function expected(){let day=daysBetween(S.start,today())+1,acc=0;for(const t of T){acc+=t.d;if(acc>=day)return t}return T[T.length-1]}
function dueRev(){const d=today();return T.filter(t=>S.done[t.id]&&REV.includes(daysBetween(S.done[t.id],d)))}
function weak(){return T.filter(t=>S.done[t.id]&&mastery(t)<70)}
function streak(){let n=0,d=new Date();if((S.mins[dstr(d)]||0)<60)d.setDate(d.getDate()-1);while((S.mins[dstr(d)]||0)>=60){n++;d.setDate(d.getDate()-1)}return n}
const fmtH=m=>m>=60?Math.floor(m/60)+'h '+(m%60)+'m':m+'m';

/* ---------- timer (timestamp based: survives screen lock and reload) ---------- */
let tick=null;
const TK=()=>'sd_timer_'+user.id;
function addMin(m,silent){const d=today();S.mins[d]=Math.max(0,(S.mins[d]||0)+m);save();renderHero();if(!silent)toast((m>0?'+':'')+m+' min · today '+S.mins[d]+' min')}
function startTimer(){LS.set(TK(),{start:Date.now(),committed:0});runTick();toast('Timer started — focus mode on 💪')}
function stopTimer(quiet){const t=user&&LS.get(TK());if(!t)return;commit(t,true);LS.del(TK());clearInterval(tick);tick=null;renderTimer();if(!quiet)toast('Paused · today '+(S.mins[today()]||0)+' min')}
function commit(t,final){const el=Math.min((Date.now()-t.start)/60000,MAX_SESSION);const whole=Math.floor(el);if(whole>t.committed){addMin(whole-t.committed,true);t.committed=whole;LS.set(TK(),t)}
 if(!final&&el>=MAX_SESSION){LS.del(TK());clearInterval(tick);tick=null;toast('Timer stopped after 3 hours. Take a break!')}}
function runTick(){clearInterval(tick);tick=setInterval(()=>{const t=LS.get(TK());if(!t){clearInterval(tick);tick=null;renderTimer();return}commit(t);renderTimer()},1000);renderTimer()}
function restoreTimer(){if(LS.get(TK()))runTick();else renderTimer()}
function renderTimer(){const t=user&&LS.get(TK()),on=!!t;const s=on?Math.floor((Date.now()-t.start)/1000):0;const txt=pad(Math.floor(s/3600))+':'+pad(Math.floor(s/60)%60)+':'+pad(s%60);
 $('#clock').textContent=on?txt:'00:00:00';$('#clockTxt').textContent=on?'Studying… keeps counting even if the screen locks.':'Start the timer when you begin.';$('#tbtn').textContent=on?'❚❚ Pause':'▶ Start';
 const mini=$('#mini');mini.classList.toggle('hide',!on||$('#v-today').classList.contains('on')&&!sheetId);mini.textContent='⏱ '+txt}
$('#tbtn').onclick=()=>{LS.get(TK())?stopTimer():startTimer()};
$('#mini').onclick=()=>{closeSheet();go('today')};
$('#add15').onclick=()=>addMin(15);$('#sub15').onclick=()=>addMin(-15);
document.addEventListener('visibilitychange',()=>{if(!user)return;if(document.visibilityState==='hidden')flush();else{const t=LS.get(TK());if(t){commit(t);renderTimer()}}});

/* ---------- videos ---------- */
function embed(v){if(!v)return'';if(v.list)return`https://www.youtube-nocookie.com/embed/videoseries?list=${v.list}&index=${v.i||0}&rel=0&playsinline=1`;return`https://www.youtube-nocookie.com/embed/${v[0]}?rel=0&modestbranding=1&playsinline=1${v[1]?'&start='+v[1]:''}`}
const ytSearch=q=>'https://www.youtube.com/results?search_query='+encodeURIComponent(q);
const KW={E:'Excel',S:'SQL',P:'Python',D:'DSA Python',N:'Python Pandas',T:'Statistics',V:'',J:'Data Analyst'};

/* ---------- lesson (shared by Today and the topic sheet) ---------- */
function stepsHTML(t){const w=!!S.watched[t.id],r=reps(t),b=best(t),dn=!!S.done[t.id];
 return `<div class="steps"><div class="${w?'ok':''}"><i>${w?'✓':'1'}</i>Class</div><div class="${r>=1?'ok':''}"><i>${r>=1?'✓':Math.round(r*100)+'%'}</i>Practice</div><div class="${b!=null&&b>=60?'ok':''}"><i>${b!=null?b+'%':'3'}</i>Quiz</div><div class="${dn?'ok':''}"><i>${dn?'✓':'4'}</i>Done</div></div>`}
function lesson(t,inSheet){const v=VID[t.id]||{},lang=S.lang==='en'||!v.te?'en':'te',src=v[lang],p=S.prac[t.id]||[],q=(KW[t.ph]+' '+t.t.replace(/^Project \d: /,'')).trim();
 const lc=t.p.filter(x=>x.startsWith('LeetCode:')).flatMap(x=>x.replace('LeetCode:','').split('+').map(s=>s.trim()));
 const b=best(t),ready=b!=null&&b>=60;
 return `<div class="lcard" data-lesson="${t.id}">
 ${inSheet?'':`<div class="row" style="justify-content:space-between"><span class="pill">${PH[t.ph]}</span><span class="mut">Up next · ~${t.d} day${t.d>1?'s':''}</span></div><h2>${t.t}</h2>`}
 <div data-steps>${stepsHTML(t)}</div>
 <div class="lt"><div class="seg"><button data-lang="te" class="${lang==='te'?'on':''}" ${v.te?'':'disabled'}>Telugu</button><button data-lang="en" class="${lang==='en'?'on':''}">English</button></div><span class="mut">${src&&src[1]?'Starts at this topic':src&&src.list?'Playlist':''}</span></div>
 <div class="player">${src?`<iframe src="${embed(src)}" title="${t.t} class video" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>`:'<div class="none">No Telugu class for this topic yet — tap English.</div>'}</div>
 <button data-wt="${t.id}" class="block ${S.watched[t.id]?'':'pri'}">${S.watched[t.id]?'✓ Class watched':'I watched the class'}</button>
 <div class="links"><a href="notes/${t.id}.pdf" target="_blank" rel="noopener" style="color:var(--acc);font-weight:600">📄 Notes PDF</a><a href="${ytSearch(q+(lang==='te'?' in Telugu':' tutorial'))}" target="_blank" rel="noopener">More ${lang==='te'?'Telugu':'English'} videos ↗</a>${v.te2?`<a href="https://www.youtube.com/playlist?list=${v.te2.list}" target="_blank" rel="noopener">Telugu DSA series ↗</a>`:''}</div>
 <div class="card sec"><h3>What to learn</h3><ul class="l">${t.l.map(x=>`<li>${x}</li>`).join('')}</ul></div>
 <div class="card sec"><h3>Practice · do each ${PRAC_REPS}×</h3>${t.p.map((x,i)=>`<div class="pr ${i?'':'first'}"><span>${x}</span><span class="cnt ${(p[i]||0)>=PRAC_REPS?'full':''}">${p[i]||0}/${PRAC_REPS}</span><button data-pr="${t.id}:${i}" aria-label="Add one practice rep">+1</button></div>`).join('')}
 ${lc.length?`<p class="mut" style="margin:12px 0 4px">Stuck 30+ min? Watch the solution:</p><div class="links" style="margin-top:0">${lc.map(x=>`<a href="${ytSearch('NeetCode '+x)}" target="_blank" rel="noopener">${x} ↗</a>`).join('')}</div>`:''}</div>
 <div class="actions"><button class="pri" data-qz="${t.id}">Take quiz</button><button data-dn="${t.id}" class="${S.done[t.id]?'':ready?'okb':''}">${S.done[t.id]?'✓ Completed':'Mark complete'}</button></div>
 <p class="mut" style="text-align:center;margin:8px 0 0" data-ms="${t.id}">Mastery ${mastery(t)}%${ready||S.done[t.id]?'':' · score 60%+ in the quiz before completing'}</p></div>`}
function refreshLesson(id){document.querySelectorAll(`[data-lesson="${id}"]`).forEach(el=>{const t=byId[id];el.querySelector('[data-steps]').innerHTML=stepsHTML(t);const m=el.querySelector('[data-ms]');if(m)m.textContent='Mastery '+mastery(t)+'%';const w=el.querySelector('[data-wt]');w.textContent=S.watched[id]?'✓ Class watched':'I watched the class';w.classList.toggle('pri',!S.watched[id]);
 const d=el.querySelector('[data-dn]');const b=best(t);d.classList.toggle('okb',!S.done[id]&&b!=null&&b>=60)})}

/* ---------- topic sheet ---------- */
function openSheet(id,fromHash){const t=byId[id];if(!t)return;sheetId=id;$('#sheetTitle').textContent=t.t;$('#sheetBody').innerHTML=`<div class="row" style="justify-content:space-between;margin-top:12px"><span class="pill">${PH[t.ph]}</span><span class="mut">~${t.d} day${t.d>1?'s':''}</span></div>`+lesson(t,true);$('#sheet').classList.remove('hide');$('#sheet').scrollTop=0;document.body.style.overflow='hidden';if(!fromHash)history.pushState(null,'','#lesson-'+id);renderTimer()}
function closeSheet(noHist){if(!sheetId)return;sheetId=null;$('#sheet').classList.add('hide');$('#sheetBody').innerHTML='';document.body.style.overflow='';if(!noHist&&(location.hash.startsWith('#lesson-')||location.hash==='#settings'))history.back();renderTimer()}
$('#sheetBack').onclick=()=>closeSheet();
window.addEventListener('popstate',()=>{if(location.hash==='#settings')openSettings(true);else if(location.hash.startsWith('#lesson-'))openSheet(location.hash.slice(8),true);else if(sheetId)closeSheet(true)});

/* ---------- Today ---------- */
function teacher(){const m=S.mins[today()]||0,n=nextTopic(),ni=T.indexOf(n),ei=T.indexOf(expected()),st=streak();
 let s=m>=GOAL?`Super! ${m} min today — goal done. Take today's quiz before you sleep.`:m>0?`Good going: ${m} min done, ${GOAL-m} min left today.`:`Class time! Start the timer and watch today's class.`;
 if(n&&ni>ei)s+=` You're ${ni-ei} topic${ni-ei>1?'s':''} behind plan — add 30 extra minutes this week.`;else if(n&&ni<ei)s+=` You're ${ei-ni} topic${ei-ni>1?'s':''} ahead of plan.`;
 if(st>1)s+=` 🔥 ${st}-day streak.`;return s}
function renderHero(){const m=S.mins[today()]||0;$('#tmin').textContent=m;$('#arc').setAttribute('stroke-dashoffset',326.7*(1-Math.min(m,GOAL)/GOAL));$('#teach').textContent=teacher()}
function renderToday(){renderHero();const n=nextTopic();
 $('#lesson').innerHTML=n?lesson(n):'<div class="card lcard"><h2>Roadmap complete! 🎉</h2><p>Keep revising weak topics and doing mock interviews.</p></div>';
 const dr=dueRev(),wk=weak().filter(t=>!dr.includes(t)).slice(0,4);
 $('#rev').innerHTML=`<h3 style="font-size:16px">Revision today</h3>${dr.length||wk.length?'':'<p class="mut" style="margin:0">Nothing due. Completed topics come back after 1, 3, 7, 15 and 30 days.</p>'}${[...dr.map(t=>[t,'spaced revision']),...wk.map(t=>[t,'weak · '+mastery(t)+'%'])].map(([t,why],i)=>`<div class="pr ${i?'':'first'}"><span>${t.t}<br><span class="mut">${why}</span></span><span></span><button data-qz="${t.id}">Quiz</button></div>`).join('')}`;
 const done=Object.keys(S.done).length,tot=Object.values(S.mins).reduce((a,b)=>a+b,0);
 $('#stats').innerHTML=`<div class="card"><span>Topics done</span><b>${done} / ${T.length}</b><div class="bar"><i style="width:${done/T.length*100}%"></i></div></div><div class="card"><span>Plan day</span><b>Day ${daysBetween(S.start,today())+1}</b><span>Total ${fmtH(tot)}</span></div>`}

/* ---------- Roadmap ---------- */
function renderRoad(){const n=nextTopic();if(openPhase===null)openPhase=n?n.ph:PHS[0];
 $('#roadSum').textContent=Object.keys(S.done).length+' / '+T.length+' done';
 $('#road').innerHTML=PHS.map(ph=>{const ts=T.filter(t=>t.ph===ph),dn=ts.filter(t=>S.done[t.id]).length,op=openPhase===ph;
  return `<div class="card phase ${op?'open':''}"><button data-ph="${ph}" aria-expanded="${op}"><span><h3>${PH[ph]}</h3><span class="mut">${dn}/${ts.length} topics · ~${ts.reduce((a,t)=>a+t.d,0)} days</span></span><span class="arrow">›</span><span class="bar"><i style="width:${dn/ts.length*100}%"></i></span></button>
  ${op?`<div class="list">${ts.map(t=>`<button class="topic ${S.done[t.id]?'done':''} ${n===t?'cur':''}" data-op="${t.id}"><span class="chk">${S.done[t.id]?'✓':''}</span><span>${t.t}<small>${n===t?'Up next · ':''}~${t.d} day${t.d>1?'s':''}${S.watched[t.id]?' · class ✓':''}</small></span><span class="m">${mastery(t)}%</span></button>`).join('')}</div>`:''}</div>`}).join('')}

/* ---------- Quiz ---------- */
function renderPick(){$('#qbox').classList.add('hide');$('#qpick').classList.remove('hide');
 const doneT=T.filter(t=>S.done[t.id]),tod=todayTopics(),n=nextTopic();
 $('#qpick').innerHTML=`<h2 style="font-size:22px">Quizzes</h2>
 <button class="tile card" id="qd"><span>Today's quiz<small>${tod.length?tod.map(t=>t.t).slice(0,3).join(', ')+(tod.length>3?' +'+(tod.length-3):''):n?'Up next: '+n.t:'All topics'}</small></span><span class="pill">${(tod.length?tod:[n].filter(Boolean)).reduce((a,t)=>a+t.q.length,0)} Qs</span></button>
 <button class="tile card" id="qm" ${doneT.length?'':'disabled'}><span>Mixed revision<small>${doneT.length?'10 random questions from completed topics':'Complete a topic to unlock'}</small></span><span class="pill">10 Qs</span></button>
 <div class="card"><label class="mut" for="qs" style="display:block;margin-bottom:6px">Any topic</label><select id="qs">${PHS.map(ph=>`<optgroup label="${PH[ph]}">${T.filter(t=>t.ph===ph).map(t=>`<option value="${t.id}" ${n===t?'selected':''}>${t.t}${best(t)!=null?' · '+best(t)+'%':''}</option>`).join('')}</optgroup>`).join('')}</select><button class="pri block" id="qg" style="margin-top:10px">Start quiz</button></div>`;
 $('#qd').onclick=()=>{const ts=tod.length?tod:[n].filter(Boolean);if(ts.length)startQuiz(ts,"Today's quiz")};
 $('#qm').onclick=()=>{const pool=doneT.flatMap(t=>t.q.map((_,i)=>({t,i})));for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}startQuiz(null,'Mixed revision',pool.slice(0,10))};
 $('#qg').onclick=()=>startQuiz([byId[$('#qs').value]],byId[$('#qs').value].t)}
function todayTopics(){return[...new Set([...T.filter(t=>S.done[t.id]===today()||S.touched[t.id]===today()||S.watched[t.id]===today()),...dueRev()])]}
function startQuiz(ts,title,items){items=items||ts.flatMap(t=>t.q.map((_,i)=>({t,i})));Q={title,items,k:0,ans:{},done:false};closeSheet();go('quiz',true);renderQuiz()}
function renderQuiz(){$('#qpick').classList.add('hide');const b=$('#qbox');b.classList.remove('hide');
 if(Q.done)return renderResult();
 const it=Q.items[Q.k],q=it.t.q[it.i],a=Q.ans[Q.k],answered=a!==undefined,opts=q[1].split('|');
 b.innerHTML=`<div class="qhead"><button class="ghost" id="qx" style="padding:0 8px" aria-label="Exit quiz">✕</button><span class="mut">${Q.k+1} / ${Q.items.length}</span><span class="pill">${PH[it.t.ph].split(' · ')[1]}</span></div>
 <div class="bar"><i style="width:${(Q.k+(answered?1:0))/Q.items.length*100}%;background:var(--acc)"></i></div>
 <p class="qtext">${q[0]}</p><p class="mut" style="margin:0">${it.t.t}</p>
 ${opts.map((o,j)=>{let c='';if(answered){if(j===q[2])c='right';else if(a===j)c='wrong'}return`<button class="opt ${c}" data-q="${j}" ${answered?'disabled':''}><span class="k">${answered&&j===q[2]?'✓':answered&&a===j?'✕':'ABCD'[j]}</span><span>${o}</span></button>`}).join('')}
 ${answered?`<div class="exp"><b>${a===q[2]?'Correct! ':'Not quite. '}</b>${q[3]}</div><button class="pri block" id="qn" style="margin-top:12px">${Q.k+1<Q.items.length?'Next question →':'See result'}</button>`:''}`;
 $('#qx').onclick=()=>{Q=null;renderPick()};
 if(answered)$('#qn').onclick=()=>{if(Q.k+1<Q.items.length){Q.k++;renderQuiz()}else finishQuiz();window.scrollTo({top:0,behavior:'smooth'})}}
function finishQuiz(){const per={};let ok=0;Q.items.forEach((it,k)=>{const g=Q.ans[k]===it.t.q[it.i][2];if(g)ok++;const p=per[it.t.id]=per[it.t.id]||[0,0];p[0]+=g;p[1]++});
 const d=today();Q.per=per;for(const id in per){const pct=Math.round(per[id][0]/per[id][1]*100);(S.quiz[id]=S.quiz[id]||[]).push(pct);S.qlog.push({d,id,pct})}S.qlog=S.qlog.slice(-500);
 Q.score=Math.round(ok/Q.items.length*100);Q.ok=ok;Q.done=true;save();renderQuiz()}
function renderResult(){const s=Q.score,wrong=Q.items.map((it,k)=>({it,k})).filter(x=>Q.ans[x.k]!==x.it.t.q[x.it.i][2]);
 const single=Object.keys(Q.per).length===1?byId[Object.keys(Q.per)[0]]:null,canDone=single&&!S.done[single.id]&&s>=60;
 $('#qbox').innerHTML=`<div style="text-align:center;padding:10px 0"><div class="big" style="color:${s>=80?'var(--ok)':s>=60?'var(--ink)':'var(--bad)'}">${s}%</div><p style="margin:6px 0 0">${Q.ok} of ${Q.items.length} correct</p><p class="mut">${s>=80?'Excellent — move ahead!':s>=60?'Good — revise the wrong ones once more.':'Re-watch the class, practice again, then retake.'}</p></div>
 ${canDone?`<button class="okb block" data-dn="${single.id}">Mark “${single.t}” complete ✓</button>`:''}
 <div class="row" style="margin-top:10px;display:grid;grid-template-columns:1fr 1fr"><button id="qr">Retake</button><button id="qb">All quizzes</button></div>
 ${wrong.length?`<h3 style="font-size:16px;margin-top:18px">Review mistakes</h3>${wrong.map(({it})=>{const q=it.t.q[it.i];return`<div class="rv"><b>${q[0]}</b><br><span style="color:var(--ok)">✓ ${q[1].split('|')[q[2]]}</span><br><span class="mut">${q[3]}</span></div>`}).join('')}`:''}`;
 $('#qr').onclick=()=>{Q.k=0;Q.ans={};Q.done=false;renderQuiz()};$('#qb').onclick=()=>{Q=null;renderPick()}}

/* ---------- Progress ---------- */
function renderProg(){const done=Object.keys(S.done).length,tot=Object.values(S.mins).reduce((a,b)=>a+b,0),av=T.filter(t=>S.done[t.id]).map(mastery);
 $('#pstats').innerHTML=`<div class="card"><span>Course</span><b>${Math.round(done/T.length*100)}%</b><div class="bar"><i style="width:${done/T.length*100}%"></i></div></div><div class="card"><span>Mastery</span><b>${av.length?Math.round(av.reduce((a,b)=>a+b,0)/av.length):0}%</b><span>avg, done topics</span></div><div class="card"><span>Streak</span><b>${streak()} day${streak()===1?'':'s'}</b><span>60+ min days</span></div><div class="card"><span>Studied</span><b>${fmtH(tot)}</b><span>${S.qlog.length} quizzes</span></div>`;
 const MAX=180;let bars=`<div class="goal" style="bottom:${GOAL/MAX*100}%"></div>`,lab='';const dd=new Date();dd.setDate(dd.getDate()-13);
 for(let i=0;i<14;i++){const m=S.mins[dstr(dd)]||0;bars+=`<div class="${m===0?'zero':m<60?'lo':''}" style="height:${Math.max(2,Math.min(m,MAX)/MAX*100)}%" title="${m} min">${m?`<span>${m}</span>`:''}</div>`;lab+=`<span>${i===13?'Today':dd.getDate()}</span>`;dd.setDate(dd.getDate()+1)}
 $('#days').innerHTML=bars;$('#dl').innerHTML=lab;
 $('#pm').innerHTML=PHS.map(ph=>{const ts=T.filter(t=>t.ph===ph),m=Math.round(ts.reduce((a,t)=>a+mastery(t),0)/ts.length),op=openPm===ph;
  return `<div class="pm"><button data-pm="${ph}" aria-expanded="${op}"><div class="row"><b style="font-size:15px">${PH[ph]}</b><span class="mut">${m}% ${op?'▾':'▸'}</span></div><div class="bar"><i style="width:${m}%"></i></div></button>${op?ts.map(t=>`<div class="tm"><span>${S.done[t.id]?'✓ ':''}${t.t}</span><div class="bar"><i style="width:${mastery(t)}%"></i></div><span class="n">${mastery(t)}%</span></div>`).join('')+'<div style="height:8px"></div>':''}</div>`}).join('')}

/* ---------- navigation & actions ---------- */
function renderAll(){renderToday();renderRoad();if(!Q)renderPick();renderProg()}
function go(v,keepQuiz){document.querySelectorAll('.view').forEach(x=>x.classList.toggle('on',x.id==='v-'+v));document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
 if(v==='prog')renderProg();if(v==='road')renderRoad();if(v==='today')renderToday();if(v==='quiz'&&!keepQuiz){if(Q&&!Q.done)renderQuiz();else{Q=null;renderPick()}}window.scrollTo(0,0);renderTimer()}
$('#tabs').onclick=e=>{const b=e.target.closest('button');if(b){closeSheet();go(b.dataset.v)}};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!user)return;const d=today(),ds=b.dataset;
 if(ds.pr){const[id,i]=ds.pr.split(':');const a=S.prac[id]=S.prac[id]||[];a[i]=(a[i]||0)+1;S.touched[id]=d;save();document.querySelectorAll(`[data-pr="${ds.pr}"]`).forEach(x=>{const c=x.previousElementSibling;c.textContent=a[i]+'/'+PRAC_REPS;c.classList.toggle('full',a[i]>=PRAC_REPS)});refreshLesson(id);toast(a[i]===PRAC_REPS?'Task mastered ✓':'Rep '+a[i]+' logged')}
 else if(ds.wt){const id=ds.wt;if(S.watched[id])delete S.watched[id];else{S.watched[id]=d;S.touched[id]=d;toast('Class done ✓ Now practice')}save();refreshLesson(id)}
 else if(ds.dn){const id=ds.dn;if(S.done[id]){delete S.done[id];save();toast('Marked not complete')}else{S.done[id]=d;save();const n=nextTopic();toast(n?'🎉 Completed! Next: '+n.t:'🎉 Roadmap complete!');waComplete(byId[id],n)}
  if(sheetId)closeSheet();if(Q&&Q.done){Q=null;go('today')}else renderAll()}
 else if(ds.lang){S.lang=ds.lang;save();if(sheetId)openSheet(sheetId,true);else renderToday()}
 else if(ds.qz)startQuiz([byId[ds.qz]],byId[ds.qz].t);
 else if(ds.op)openSheet(ds.op);
 else if(ds.wa!==undefined)openSettings();
 else if(ds.ph){openPhase=openPhase===ds.ph?'':ds.ph;renderRoad()}
 else if(ds.pm){openPm=openPm===ds.pm?null:ds.pm;renderProg()}
 else if(ds.q!==undefined&&Q&&!Q.done&&Q.ans[Q.k]===undefined){Q.ans[Q.k]=+ds.q;renderQuiz()}});

/* ---------- start ---------- */
sb.auth.getSession().then(({data})=>{if(data.session)enter(data.session.user);else showAuth()}).catch(()=>showAuth());
})();
