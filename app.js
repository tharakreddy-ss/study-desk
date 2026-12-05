(()=>{
const SB_URL='https://kuvvydwjmtwkvlimghin.supabase.co';
const SB_KEY='sb_publishable_3TNd7U6skJidO53PtRgPZg_o2gu2Vk8'; // publishable key: safe to be public, data protected by row level security
const sb=supabase.createClient(SB_URL,SB_KEY);
const $=s=>document.querySelector(s);
const PRAC_REPS=2,GOAL=120,REV=[1,3,7,15,30];
const pad=n=>String(n).padStart(2,'0');
const dstr=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>dstr(new Date());
const daysBetween=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const byId=Object.fromEntries(T.map(t=>[t.id,t]));
const fresh=()=>({start:today(),done:{},mins:{},quiz:{},prac:{},qlog:[],touched:{},watched:{},lang:'te'});
let S=fresh(),user=null,saveT=null,running=false,tick=null,secs=0,open=null,Q=null;

/* ---------- auth ---------- */
let mode='in',recovery=false;
document.querySelectorAll('#authForm .seg button').forEach(b=>b.onclick=()=>{mode=b.dataset.m;document.querySelectorAll('#authForm .seg button').forEach(x=>x.classList.toggle('on',x===b));$('#authBtn').textContent=mode==='in'?'Login':'Create account';$('#pw').autocomplete=mode==='in'?'current-password':'new-password';msg('')});
function msg(t,ok){const m=$('#authMsg');m.textContent=t;m.className='msg '+(ok?'okm':'err')}
$('#authForm').onsubmit=async e=>{e.preventDefault();const email=$('#em').value.trim(),password=$('#pw').value;$('#authBtn').disabled=true;msg('');
 try{if(mode==='reset'){const{error}=await sb.auth.updateUser({password});if(error)throw error;recovery=false;mode='in';msg('Password updated!',true);user=null;const{data}=await sb.auth.getSession();if(data.session){user=data.session.user;await loadState();show(true)}return}
  if(mode==='up'){const{data,error}=await sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}});if(error)throw error;
   if(!data.session)msg('Account created! Check your email and tap the confirmation link, then login here.',true)}
  else{const{error}=await sb.auth.signInWithPassword({email,password});if(error)throw error}}
 catch(err){msg(err.message||'Something went wrong')}finally{$('#authBtn').disabled=false}};
$('#forgot').onclick=async()=>{const email=$('#em').value.trim();if(!email){msg('Type your email first.');return}const{error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});msg(error?error.message:'Password reset link sent to your email.',!error)};
$('#logout').onclick=async()=>{await flush();await sb.auth.signOut()};
sb.auth.onAuthStateChange(async(ev,session)=>{
 if(ev==='PASSWORD_RECOVERY'){recovery=true;mode='reset';$('#auth').classList.remove('hide');$('#app').classList.add('hide');$('#em').closest('form').querySelector('.seg').classList.add('hide');$('#em').value=session?.user?.email||'';$('#authBtn').textContent='Set new password';msg('Type a new password and save.',true);return}
 if(recovery)return;
 if(session?.user){if(user?.id===session.user.id)return;user=session.user;await loadState();show(true)}else{user=null;show(false)}});
function show(inApp){$('#auth').classList.toggle('hide',inApp);$('#app').classList.toggle('hide',!inApp);if(inApp){$('#who').textContent=user.email;renderAll()}}

/* ---------- data ---------- */
async function loadState(){S=fresh();try{const ls=JSON.parse(localStorage.getItem('sd_'+user.id)||'null');if(ls)Object.assign(S,ls)}catch(e){}
 const{data,error}=await sb.from('progress').select('state,updated_at').eq('user_id',user.id).maybeSingle();
 if(!error&&data&&data.state&&data.state.done){if(!S.updated||(data.state.updated||'')>=S.updated)S=Object.assign(fresh(),data.state)}
 for(const k of ['done','mins','quiz','prac','touched','watched'])S[k]=S[k]||{};S.qlog=S.qlog||[];
 $('#sync').textContent=error?'offline':'synced'}
function save(){S.updated=new Date().toISOString();S.summary=summary();try{localStorage.setItem('sd_'+user.id,JSON.stringify(S))}catch(e){}
 clearTimeout(saveT);$('#sync').textContent='saving…';saveT=setTimeout(flush,1200)}
async function flush(){clearTimeout(saveT);if(!user)return;const{error}=await sb.from('progress').upsert({user_id:user.id,email:user.email,state:S,updated_at:new Date().toISOString()});$('#sync').textContent=error?'not synced':'synced'}
function summary(){const d=today();const nm=k=>byId[k]?.t||k;return{date:d,minutesToday:S.mins[d]||0,doneToday:Object.keys(S.done).filter(k=>S.done[k]===d).map(nm),classesWatchedToday:Object.keys(S.watched).filter(k=>S.watched[k]===d).map(nm),practicedToday:Object.keys(S.touched).filter(k=>S.touched[k]===d).map(nm),quizzesToday:S.qlog.filter(q=>q.d===d).map(q=>nm(q.id)+' '+q.pct+'%'),totalDone:Object.keys(S.done).length,totalTopics:T.length,next:nextTopic()?.t||'All done',expectedTopic:expected().t,streak:streak(),dueRevision:dueRev().map(t=>t.t)}}

/* ---------- logic ---------- */
function reps(t){const p=S.prac[t.id]||[];let r=0;t.p.forEach((_,i)=>r+=Math.min(p[i]||0,PRAC_REPS));return r/(t.p.length*PRAC_REPS)}
function best(t){return S.quiz[t.id]?.length?Math.max(...S.quiz[t.id]):null}
function mastery(t){return Math.round(reps(t)*40+(best(t)||0)*.6)}
function nextTopic(){return T.find(t=>!S.done[t.id])}
function expected(){let day=daysBetween(S.start,today())+1,acc=0;for(const t of T){acc+=t.d;if(acc>=day)return t}return T[T.length-1]}
function dueRev(){const d=today();return T.filter(t=>S.done[t.id]&&REV.includes(daysBetween(S.done[t.id],d)))}
function weak(){return T.filter(t=>S.done[t.id]&&mastery(t)<70)}
function streak(){let n=0,d=new Date();if((S.mins[dstr(d)]||0)<60)d.setDate(d.getDate()-1);while((S.mins[dstr(d)]||0)>=60){n++;d.setDate(d.getDate()-1)}return n}

/* ---------- timer ---------- */
function addMin(m){const d=today();S.mins[d]=Math.max(0,(S.mins[d]||0)+m);save();renderHero()}
$('#tbtn').onclick=()=>{running=!running;$('#tbtn').textContent=running?'Pause':'Start timer';
 if(running){tick=setInterval(()=>{secs++;if(secs>=60){secs=0;addMin(1)}$('#clock').textContent='Studying… '+pad(Math.floor(secs/60))+':'+pad(secs%60)+' · saves every minute'},1000)}else{clearInterval(tick);$('#clock').textContent='Paused. Good work — continue when ready.'}};
$('#add15').onclick=()=>addMin(15);$('#sub15').onclick=()=>addMin(-15);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush()});

/* ---------- render ---------- */
function teacher(){const m=S.mins[today()]||0,n=nextTopic(),ni=T.indexOf(n),ei=T.indexOf(expected()),st=streak();
 let s=m>=GOAL?`Super! ${m} min today — goal done. Take today's quiz before sleeping.`:m>0?`Good going: ${m} min done, ${GOAL-m} min left today.`:`Class time! Start the timer and watch today's class: “${n?n.t:'revision'}”.`;
 if(n&&ni>ei)s+=` You are ${ni-ei} topic(s) behind plan — add 30 extra minutes this week.`;else if(n&&ni<ei)s+=` You are ${ei-ni} topic(s) ahead of plan.`;
 if(st>1)s+=` 🔥 ${st}-day streak.`;return s}
function embed(v){if(!v)return'';if(v.list)return`https://www.youtube-nocookie.com/embed/videoseries?list=${v.list}&index=${v.i||0}&rel=0`;return`https://www.youtube-nocookie.com/embed/${v[0]}?rel=0&modestbranding=1${v[1]?'&start='+v[1]:''}`}
const ytSearch=q=>'https://www.youtube.com/results?search_query='+encodeURIComponent(q);
const KW={E:'Excel',S:'SQL',P:'Python',D:'DSA Python',N:'Python Pandas',T:'Statistics',V:'',J:'Data Analyst'};
function lesson(t){const v=VID[t.id]||{},lang=S.lang==='en'||!v.te?'en':'te',src=v[lang],p=S.prac[t.id]||[],q=(KW[t.ph]+' '+t.t.replace(/^Project \d: /,'')).trim();
 const lc=t.p.filter(x=>x.startsWith('LeetCode:')).flatMap(x=>x.replace('LeetCode:','').split('+').map(s=>s.trim()));
 return `<div class="sec"><span class="pill">${PH[t.ph]}</span><h2 style="margin-top:8px;font-size:24px">${t.t}</h2>
 <div class="row" style="justify-content:space-between"><div class="seg"><button data-lang="te" class="${lang==='te'?'on':''}" ${v.te?'':'disabled'}>Telugu</button><button data-lang="en" class="${lang==='en'?'on':''}">English</button></div><span class="mut">${src&&src[1]?'starts at this topic':''}</span></div>
 <div class="player">${src?`<iframe src="${embed(src)}" title="${t.t} class" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>`:'<div class="none">No Telugu class found for this topic — switch to English.</div>'}</div>
 <div class="row"><button data-wt="${t.id}" class="${S.watched[t.id]?'':'pri'}">${S.watched[t.id]?'✓ Class watched':'Mark class watched'}</button><a class="mut" href="${ytSearch(q+(lang==='te'?' in Telugu':' tutorial'))}" target="_blank" rel="noopener">More videos ↗</a>${v.te2?`<a class="mut" href="https://www.youtube.com/playlist?list=${v.te2.list}" target="_blank" rel="noopener">Telugu DSA series ↗</a>`:''}</div>
 <div class="card sec"><h3>What to learn</h3><ul class="l">${t.l.map(x=>`<li>${x}</li>`).join('')}</ul></div>
 <div class="card sec"><h3>Practice — do each ${PRAC_REPS}×</h3>${t.p.map((x,i)=>`<div class="pr"><span>${x}</span><span class="cnt ${(p[i]||0)>=PRAC_REPS?'full':''}">${p[i]||0}/${PRAC_REPS}</span><button data-pr="${t.id}:${i}" aria-label="Add one rep">+1</button></div>`).join('')}
 ${lc.length?`<p class="mut" style="margin:10px 0 6px">Stuck 30+ min? Watch the solution:</p><div class="row">${lc.map(x=>`<a class="mut" href="${ytSearch('NeetCode '+x)}" target="_blank" rel="noopener">${x} ↗</a>`).join(' · ')}</div>`:''}</div>
 <div class="row sec"><button class="pri" data-qz="${t.id}">Take quiz (${t.q.length} Qs)</button><button data-dn="${t.id}">${S.done[t.id]?'✓ Completed (undo)':'Mark complete'}</button><span class="mut" data-ms="${t.id}">Mastery ${mastery(t)}%</span></div></div>`}
function renderHero(){const m=S.mins[today()]||0;$('#tmin').textContent=m;$('#arc').setAttribute('stroke-dashoffset',326.7*(1-Math.min(m,GOAL)/GOAL));$('#teach').textContent=teacher()}
function renderToday(){renderHero();const n=nextTopic();$('#lesson').innerHTML=n?lesson(n):'<div class="card sec"><h2>Roadmap complete! 🎉</h2><p>Keep revising weak topics and doing mock interviews.</p></div>';
 const done=Object.keys(S.done).length,tot=Object.values(S.mins).reduce((a,b)=>a+b,0);
 $('#stats').innerHTML=`<div class="card"><span class="mut">Done</span><b>${done}/${T.length}</b><div class="bar"><i style="width:${done/T.length*100}%"></i></div></div><div class="card"><span class="mut">Plan day</span><b>${daysBetween(S.start,today())+1}</b></div><div class="card"><span class="mut">Total</span><b>${Math.floor(tot/60)}h ${tot%60}m</b></div>`;
 const dr=dueRev(),wk=weak().filter(t=>!dr.includes(t)).slice(0,4);
 $('#rev').innerHTML=`<h3>Revision today</h3>${dr.length||wk.length?'':'<p class="mut" style="margin:0">Nothing due. Topics come back 1, 3, 7, 15 and 30 days after you complete them.</p>'}${dr.map(t=>`<div class="pr"><span>${t.t}<br><span class="mut">spaced revision</span></span><button data-qz="${t.id}">Quiz</button></div>`).join('')}${wk.map(t=>`<div class="pr"><span>${t.t}<br><span class="mut">weak · ${mastery(t)}%</span></span><button data-qz="${t.id}">Quiz</button></div>`).join('')}`}
function renderRoad(){const n=nextTopic();let h='';for(const ph in PH){const ts=T.filter(t=>t.ph===ph),dn=ts.filter(t=>S.done[t.id]).length;
 h+=`<div class="phase"><h2>${PH[ph]}</h2><span class="mut">${dn}/${ts.length} · ~${ts.reduce((a,t)=>a+t.d,0)} days</span></div>`;
 for(const t of ts){h+=`<button class="topic ${S.done[t.id]?'done':''} ${n===t?'cur':''}" data-op="${t.id}" aria-expanded="${open===t.id}"><span class="chk">${S.done[t.id]?'✓':''}</span><span>${t.t}<small>~${t.d} day${t.d>1?'s':''}${S.watched[t.id]?' · class watched':''}${n===t?' · up next':''}</small></span><span class="m">${mastery(t)}%</span></button>`;if(open===t.id)h+=lesson(t)}}
 $('#road').innerHTML=h}
function renderPick(){const doneT=T.filter(t=>S.done[t.id]),tod=[...new Set([...T.filter(t=>S.done[t.id]===today()||S.touched[t.id]===today()||S.watched[t.id]===today()),...dueRev()])];
 $('#qpick').innerHTML=`<h2>Quizzes</h2><p class="mut">Today's quiz covers what you studied today plus revisions due. Scores update your mastery.</p><div class="row"><button class="pri" id="qd">Today's quiz${tod.length?' · '+tod.length+' topics':''}</button><button id="qm" ${doneT.length?'':'disabled'}>Mixed revision · 10 Qs</button></div><label class="mut" for="qs" style="display:block;margin:16px 0 6px">Any topic</label><div class="row" style="flex-wrap:nowrap"><select id="qs">${T.map(t=>`<option value="${t.id}">${t.t}</option>`).join('')}</select><button id="qg">Start</button></div>`;
 $('#qd').onclick=()=>{const ts=tod.length?tod:[nextTopic()].filter(Boolean);if(ts.length)startQuiz(ts,"Today's quiz")};
 $('#qm').onclick=()=>{const pool=doneT.flatMap(t=>t.q.map((_,i)=>({t,i})));pool.sort(()=>Math.random()-.5);startQuiz(null,'Mixed revision',pool.slice(0,10))};
 $('#qg').onclick=()=>startQuiz([byId[$('#qs').value]],'Topic quiz')}
function startQuiz(ts,title,items){items=items||ts.flatMap(t=>t.q.map((_,i)=>({t,i})));Q={title,items,ans:{},checked:false};go('quiz');renderQuiz();$('#qbox').scrollIntoView({behavior:'smooth'})}
function renderQuiz(){const b=$('#qbox');b.classList.remove('hide');
 b.innerHTML=`<h2>${Q.title}</h2><p class="mut">${Q.items.length} questions</p>${Q.items.map((it,k)=>{const q=it.t.q[it.i],a=Q.ans[k];return`<div class="qq"><b>${k+1}. ${q[0]}</b><span class="mut">${it.t.t}</span>${q[1].split('|').map((o,j)=>{let c='';if(Q.checked){if(j===q[2])c='right';else if(a===j)c='wrong'}else if(a===j)c='sel';return`<button class="opt ${c}" data-q="${k}:${j}" ${Q.checked?'disabled':''}>${o}</button>`}).join('')}${Q.checked?`<div class="exp">${a===q[2]?'Correct. ':'Answer: '+q[1].split('|')[q[2]]+'. '}${q[3]}</div>`:''}</div>`}).join('')}
 ${Q.checked?`<div class="sec"><div class="score">${Q.score}%</div><p>${Q.score>=80?'Very good — move ahead!':Q.score>=60?'Okay — revise the wrong ones once more.':'Re-watch the class, practice again, then retake.'}</p><button id="qagain">Retake</button></div>`:`<button class="pri sec" id="qchk" style="width:100%">Check answers</button>`}`;
 if(!Q.checked)$('#qchk').onclick=checkQuiz;else $('#qagain').onclick=()=>{Q.ans={};Q.checked=false;renderQuiz()}}
function checkQuiz(){const per={};let ok=0;Q.items.forEach((it,k)=>{const good=Q.ans[k]===it.t.q[it.i][2];if(good)ok++;const p=per[it.t.id]=per[it.t.id]||[0,0];p[0]+=good;p[1]++});
 const d=today();for(const id in per){const pct=Math.round(per[id][0]/per[id][1]*100);(S.quiz[id]=S.quiz[id]||[]).push(pct);S.qlog.push({d,id,pct})}S.qlog=S.qlog.slice(-500);
 Q.score=Math.round(ok/Q.items.length*100);Q.checked=true;save();renderQuiz()}
function renderProg(){const done=Object.keys(S.done).length,tot=Object.values(S.mins).reduce((a,b)=>a+b,0),av=T.filter(t=>S.done[t.id]).map(mastery);
 $('#pstats').innerHTML=`<div class="card"><span class="mut">Course</span><b>${Math.round(done/T.length*100)}%</b></div><div class="card"><span class="mut">Avg mastery</span><b>${av.length?Math.round(av.reduce((a,b)=>a+b,0)/av.length):0}%</b></div><div class="card"><span class="mut">Streak</span><b>${streak()} days</b></div>`;
 let bars='',lab='';const dd=new Date();dd.setDate(dd.getDate()-13);for(let i=0;i<14;i++){const m=S.mins[dstr(dd)]||0;bars+=`<div class="${m<60?'lo':''}" style="height:${Math.min(m,180)/180*100}%" title="${m} min"></div>`;lab+=`<span>${dd.getDate()}</span>`;dd.setDate(dd.getDate()+1)}
 $('#days').innerHTML=bars;$('#dl').innerHTML=lab;
 $('#mtab').innerHTML=T.map(t=>`<tr><td>${S.done[t.id]?'✓ ':''}${t.t}</td><td class="n hide-sm">${Math.round(reps(t)*100)}%</td><td class="n hide-sm">${best(t)!=null?best(t)+'%':'—'}</td><td class="n"><b>${mastery(t)}%</b></td></tr>`).join('')}
function renderAll(){renderToday();renderRoad();renderPick();renderProg()}
function go(v){document.querySelectorAll('.view').forEach(x=>x.classList.toggle('on',x.id==='v-'+v));document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));if(v==='prog')renderProg();if(v==='road')renderRoad();if(v==='today')renderToday();if(v==='quiz'&&!Q)renderPick();window.scrollTo(0,0)}
$('#tabs').onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.v)};
document.body.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!user)return;const d=today(),ds=b.dataset;
 if(ds.pr){const[id,i]=ds.pr.split(':');const a=S.prac[id]=S.prac[id]||[];a[i]=(a[i]||0)+1;S.touched[id]=d;save();const c=b.previousElementSibling;c.textContent=a[i]+'/'+PRAC_REPS;c.classList.toggle('full',a[i]>=PRAC_REPS);refreshMastery(id)}
 else if(ds.wt){if(S.watched[ds.wt])delete S.watched[ds.wt];else{S.watched[ds.wt]=d;S.touched[ds.wt]=d}save();b.textContent=S.watched[ds.wt]?'✓ Class watched':'Mark class watched';b.classList.toggle('pri',!S.watched[ds.wt])}
 else if(ds.dn){if(S.done[ds.dn])delete S.done[ds.dn];else S.done[ds.dn]=d;save();renderAll()}
 else if(ds.lang){S.lang=ds.lang;save();rerender()}
 else if(ds.qz)startQuiz([byId[ds.qz]],'Quiz: '+byId[ds.qz].t);
 else if(ds.op){open=open===ds.op?null:ds.op;renderRoad()}
 else if(ds.q&&Q&&!Q.checked){const[k,j]=ds.q.split(':').map(Number);Q.ans[k]=j;renderQuiz()}});
function refreshMastery(id){document.querySelectorAll(`[data-ms="${id}"]`).forEach(e=>e.textContent='Mastery '+mastery(byId[id])+'%')}
function rerender(){const v=document.querySelector('.view.on').id;if(v==='v-road')renderRoad();else renderToday()}
sb.auth.getSession().then(({data})=>{if(!data.session)show(false)});
})();
