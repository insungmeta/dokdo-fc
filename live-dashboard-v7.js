/* DOKDO FC / LIVE PLAYER-FIRST DASHBOARD / EA DATA */
(async()=>{
'use strict';
const $=id=>document.getElementById(id),E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>v==null||v===''||!Number.isFinite(Number(v))?0:Number(v);
const EN=()=>document.documentElement.lang==='en';
const name=p=>String(p?.name||p?.playerName||'').trim();
const human=p=>Number(p?.playerId)>0&&!!name(p)&&!/^(AI|CPU|COM|BOT|VIRTUAL PRO AI)$/i.test(name(p));
const df=p=>/^(defender|def|df)$/i.test(String(p?.position||p?.favoritePosition||p?.proPos||'').trim());
const gk=p=>/^(goalkeeper|gk)$/i.test(String(p?.position||p?.favoritePosition||p?.proPos||'').trim());
const date=t=>{const d=new Date(t);return Number.isNaN(d.getTime())?'—':d.toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})};
const fullDate=t=>{const d=new Date(t);return Number.isNaN(d.getTime())?'—':d.toLocaleString(EN()?'en-GB':'ko-KR',{timeZone:'Asia/Seoul'})};
const missing=m=>{if(!m.dnf)return false;const players=[...(m.players||[]),...(m.opponentPlayers||[])];return !players.length||players.every(p=>['shots','goals','assists','passesMade','passAttempts','interceptions','tacklesMade'].every(k=>!num(p[k]))&&(!num(p.rating)||num(p.rating)===6))};
async function fetchArchiveJSON(url,timeout=20000){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);try{const response=await fetch(url,{cache:'no-store',signal:controller.signal});if(!response.ok)throw Error('HTTP '+response.status);return await response.json()}finally{clearTimeout(timer)}}
let data;try{data=await fetchArchiveJSON('./data/dashboard.json?v='+Date.now());if(Number(data.clubId)!==331042||!Array.isArray(data.matches)||!Array.isArray(data.members))throw Error('데이터 형식 오류')}catch(err){console.error(err);document.querySelector('main').innerHTML='<section class="panel" style="padding:32px"><h2>팀 데이터를 불러올 수 없습니다.</h2><p>페이지를 새로고침해 주세요.</p><a href="./legacy.html">이전 홈페이지 열기 →</a></section>';return}
// Manual FCClub.gg screenshot: independent snapshot; never overwrite the EA archive.
let fcclubSnapshot=null;
try {
 const x=await fetchArchiveJSON('./data/fcclub-observation.json?v='+Date.now(),3500);
 const at=Date.parse(x.observedAt),latest=Math.max(0,...[data.sync?.lastSuccess,data.manualClubObservation?.divisionAsOf,data.manualDivisionObservation?.asOf].map(t=>Date.parse(t)||0));
 if(x.clubId===331042&&x.source==='FCClub.gg'&&Number.isFinite(at)&&at>=latest&&at<=Date.now()&&Number.isInteger(x.displayDivision)&&x.displayDivision>=1&&x.displayDivision<=5&&Number.isInteger(x.bestDisplayDivision)&&x.bestDisplayDivision>=1&&x.bestDisplayDivision<=5&&Number.isInteger(x.games)&&x.games>0&&Number.isFinite(x.skillRating)){
  fcclubSnapshot=x;
  data.league={...(data.league||{}),currentDivision:x.displayDivision+1,bestDivision:x.bestDisplayDivision+1};
  data.fcclubObservation=x;
 }
}catch(error){console.warn('Optional FCClub.gg observation unavailable',error)}
// Club-authorized, manually submitted OurProClub observations. Never overwrite EA archive.
let opcObservation=null;
try{
 const response=await fetch('./data/ourproclub-observation.json?v='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(3500)});
 if(response.ok){
  const x=await response.json(),at=Date.parse(x.observedAt);
  if(x.clubId===331042&&x.platform==='common-gen5'&&x.source==='OurProClub'&&Number.isFinite(at)&&at<=Date.now()&&Array.isArray(x.recentLeagueMatches)&&x.recentLeagueMatches.length===10&&x.recentLeagueMatches.every(m=>typeof m.opponent==='string'&&['w','d','l'].includes(m.result)&&Number.isInteger(m.hoursAgo)&&m.hoursAgo>=0))opcObservation=x;
 }
}catch(error){console.warn('Optional OurProClub observation unavailable',error)}
// Scope: one-time public EA scoreboard observation, not an archive import.
const EA_SOURCE='https://www.ea.com/games/ea-sports-fc/clubs/match-history?clubId=331042&platform=common-gen5';
let eaOfficial=null;
try {
 const x=await fetchArchiveJSON('./data/ea-official-observation.json?v='+Date.now(),3500);
 const at=Date.parse(x.observedAt), whole=n=>Number.isInteger(n)&&n>=0;
 const latest=Math.max(0,...[data.sync?.lastSuccess,data.manualMatchObservation?.asOf,data.aggregateProvenance?.overall?.asOf,fcclubSnapshot?.observedAt,opcObservation?.observedAt].map(t=>Date.parse(t)||0));
 if(x.clubId===331042&&x.platform==='common-gen5'&&x.source==='EA SPORTS FC Clubs'&&Number.isFinite(at)&&at>=latest&&at<=Date.now()&&[x.overall?.wins,x.overall?.ties,x.overall?.losses,x.overall?.skillRating].every(whole)&&Array.isArray(x.matches)&&x.matches.length===10&&x.matches.every(m=>typeof m.opponent==='string'&&m.opponent.trim()&&whole(m.goals)&&whole(m.goalsAgainst)))eaOfficial=x;
}catch(error){console.warn('Optional EA scoreboard observation unavailable',error)}
// Attach observed stats only when the official score window still matches exactly.
const observedStatKeys=['shotsOnTarget','tacklesMade','passesMade'];
let eaMatchDetails=[];
if(eaOfficial)try{
 const d=await fetchArchiveJSON('./data/ea-official-match-details.json?v='+Date.now(),3500);
 const same=(m,x)=>m.opponent===x.opponent&&m.goals===x.goals&&m.goalsAgainst===x.goalsAgainst;
 const valid=x=>x&&observedStatKeys.every(k=>Array.isArray(x[k])&&x[k].length===2&&x[k].every(n=>Number.isInteger(n)&&n>=0));
 if(d.clubId===331042&&d.platform==='common-gen5'&&d.source===eaOfficial.source&&Array.isArray(d.matches)&&d.matches.length===eaOfficial.matches.length&&d.matches.every((x,i)=>valid(x)&&same(eaOfficial.matches[i],x)))eaMatchDetails=d.matches;
}catch(error){console.warn('Optional EA match details unavailable',error)}
// Only replace fields that the official club Members table exposes. Keep archived profiles intact.
const EA_MEMBERS='https://www.ea.com/games/ea-sports-fc/clubs/members?clubId=331042&platform=common-gen5';
const memberFields=['overall','gamesPlayed','goals','passesMade','passSuccessRate','tacklesMade','tackleSuccessRate','cleanSheets','winRate','assists'];
const memberCoreFields=['gamesPlayed','goals','assists'];
let eaMembers=null, shownMemberFields=memberFields;
try {
 const x=await fetchArchiveJSON('./data/ea-official-members.json?v='+Date.now(),3500);
 const at=Date.parse(x.observedAt),pct=new Set(['overall','passSuccessRate','tackleSuccessRate','winRate']);
 const activeFields=Array.isArray(x.verifiedFields)&&x.verifiedFields.join(',')===memberCoreFields.join(',')?memberCoreFields:memberFields;
 const newerThan=Math.max(0,...[data.sync?.lastSuccess,data.manualMemberObservation?.asOf,data.manualMemberDetailObservation?.asOf].map(v=>Date.parse(v)||0));
 if(x.clubId===331042&&x.platform==='common-gen5'&&x.sourceUrl===EA_MEMBERS&&at>=newerThan&&at<=Date.now()&&Array.isArray(x.members)&&x.members.length>0&&x.members.length<=100&&x.members.every(m=>typeof m.name==='string'&&m.name.trim()&&['goalkeeper','defender','midfielder','forward'].includes(m.position)&&activeFields.every(k=>Number.isInteger(m[k])&&m[k]>=0&&(!pct.has(k)||m[k]<=100)))&&new Set(x.members.map(m=>m.name.toLowerCase())).size===x.members.length){eaMembers=x;shownMemberFields=activeFields;}
}catch(error){console.warn('Optional EA member snapshot unavailable',error)}
const savedMembers=data.members.filter(m=>m&&m.name), memberKey=n=>String(n).toLowerCase();
const officialMembers=new Map((eaMembers?.members||[]).map(m=>[memberKey(m.name),m]));
const mergeOfficial=(p,m)=>{const {cleanSheets,...verified}=m; return {...p,...verified,name:p.name||m.name,...(m.position==='goalkeeper'&&Number.isInteger(cleanSheets)?{cleanSheetsGK:cleanSheets}:{})}};
const savedNames=new Set(savedMembers.map(p=>memberKey(p.name)));
const members=[...savedMembers.map(p=>officialMembers.has(memberKey(p.name))?mergeOfficial(p,officialMembers.get(memberKey(p.name))):p),...Array.from(officialMembers.values()).filter(m=>!savedNames.has(memberKey(m.name))).map(m=>mergeOfficial({},m))];
data.members=members;
const currentMembers=eaMembers?members.filter(p=>officialMembers.has(memberKey(p.name))):members;
const matches=[...data.matches].filter(m=>m.matchId).sort((a,b)=>String(b.timestamp||b.verifiedOn||'').localeCompare(String(a.timestamp||a.verifiedOn||'')) || (a.sourceOrder??0)-(b.sourceOrder??0));
const leagues=matches.filter(m=>m.matchType==='leagueMatch');
const SUM=(arr,key)=>arr.reduce((s,p)=>s+num(p[key]),0);
const profiles={};
const pos=p=>({forward:'공격수',midfielder:'미드필더',defender:'수비수',goalkeeper:'골키퍼'}[String(p?.position||p?.favoritePosition||p?.proPos||'').toLowerCase()]||'DFC 선수');
for(const p of members)profiles[p.name]={name:p.name,tag:pos(p),appearances:num(p.gamesPlayed),goals:num(p.goals),assists:num(p.assists),rating:num(p.ratingAve),mvp:num(p.manOfTheMatch),cleanSheets:num(p.cleanSheetsGK),gk:gk(p)};
const byId=new Map();
for(const m of matches){if(missing(m))continue;const seen=new Set();for(const p of m.players||[]){if(!human(p)||seen.has(String(p.playerId)))continue;seen.add(String(p.playerId));const id=String(p.playerId),nm=name(p);let v=byId.get(id);if(!v){v={id, name:nm,dfMatches:0,tackles:0,interceptions:0,aerial:0,yellow:0,red:0,cardMatches:0,gkMatches:0,saves:0};byId.set(id,v)}v.cardMatches++;v.yellow+=num(p.yellowCards);v.red+=num(p.redCards);if(df(p)){v.dfMatches++;v.tackles+=num(p.tacklesMade);v.interceptions+=num(p.interceptions);v.aerial+=num(p.aerialDuelsWonDefending)}if(gk(p)){v.gkMatches++;v.saves+=num(p.saves)}}}
for(const v of byId.values())profiles[v.name]={tag:'보관 경기 선수',...(profiles[v.name]||{}),...v};
const archived=[...byId.values()];
const specs={
goals:['시즌 득점',eaMembers?'EA 공식 현재 팀원':'EA 시즌 선수 누적','골','⚽ GOLDEN BOOT','EA 시즌 누적 득점'],
assists:['시즌 도움',eaMembers?'EA 공식 현재 팀원':'EA 시즌 선수 누적','도움','🎯 PLAYMAKER','EA 시즌 누적 도움'],
rating:['시즌 평균 평점','EA 시즌 선수 누적 · 최소 5경기','점','⭐ PLAYER RATING','시즌 최소 5경기 출전한 선수만 표시 · EA 시즌 평균 평점'],
mvp:['시즌 MVP','EA 시즌 선수 누적','회','🏅 MOST VALUABLE PLAYER','EA 시즌 MVP 선정 횟수'],
appearances:['시즌 출전',eaMembers?'EA 공식 현재 팀원':'EA 시즌 선수 누적','경기','📅 APPEARANCES','EA 시즌 출전 경기 횟수'],
tackles:['DF 태클 성공','보관된 DF 경기','회','🦶 DEFENSE TACKLES','실제 DF로 출전한 경기의 태클만 집계'],
interceptions:['DF 인터셉트','보관된 DF 경기','회','🧱 DEFENSE INTERCEPTIONS','실제 DF로 출전한 경기의 인터셉트만 집계'],
aerial:['DF 수비 공중볼','보관된 DF 경기','승','🪂 DEFENSE AERIAL','실제 DF로 출전한 경기의 수비 공중볼 승리'],
cards:['경고·퇴장','보관 경기 · 전 포지션','','🟨🟥 CARDS','퇴장 수 우선, 다음 경고 수 · 보관 경기만 집계'],
goalkeepers:['골키퍼 클린시트','EA 시즌 골키퍼 누적','회','🧤 GOALKEEPER','현재 등록 포지션과 관계없이 시즌 GK 클린시트 또는 실제 보관 GK 출전 기록이 있으면 표시 · 시즌 클린시트와 보관 경기 선방은 집계 범위가 다릅니다']
};
const field={goals:'goals',assists:'assists',rating:'rating',mvp:'mvp',appearances:'appearances',tackles:'tackles',interceptions:'interceptions',aerial:'aerial',cards:'red',goalkeepers:'cleanSheets'};
const hasGkRecord=p=>gk(p)||num(p.cleanSheetsGK)>0||num(profiles[p.name]?.gkMatches)>0;
const goalkeeperMembers=[...members.filter(hasGkRecord),...archived.filter(p=>p.gkMatches>0&&!members.some(m=>m.name===p.name))];
const boards={};
for(const [key,f] of Object.entries(field)){
const [label,period,unit,badge,note]=specs[key];
let arr=key==='goalkeepers'?goalkeeperMembers:['tackles','interceptions','aerial','cards'].includes(key)?archived.filter(x=>key==='cards'?x.cardMatches:x.dfMatches):['goals','assists','appearances'].includes(key)?currentMembers:members;
arr=arr.map(x=>profiles[x.name]||x).filter(x=>key!=='cards'||num(x.red)+num(x.yellow)>0).filter(x=>key!=='rating'||num(x.appearances)>=5);
arr.sort((a,b)=>num(b[f])-num(a[f])||(key==='cards'?num(b.yellow)-num(a.yellow):0)||num(b.appearances)-num(a.appearances)||String(a.name).localeCompare(String(b.name)));
boards[key]={label,period,unit,badge,note,rows:arr.slice(0,10).map(x=>key==='cards'?[x.name,num(x.red),'🟨 '+num(x.yellow)+' · 🟥 '+num(x.red)]:[x.name,num(x[f])])}}
let active='goals';
function detail(n,k){const p=profiles[n]||{},b=boards[k],r=b.rows.find(x=>x[0]===n);if(!r)return;
$('profileCategory').textContent=b.badge;$('profileAvatar').textContent=n.slice(0,1).toUpperCase();$('profileName').innerHTML=E(n)+(window.dokdoCountryFlag?.(n)||'');$('profileRole').textContent=k==='goalkeepers'?'GK 출전 이력 · 최근 등록 '+(p.tag||'포지션 미확인'):(p.tag||'DFC 선수');$('profileMainLabel').textContent=b.label;$('profilePeriod').textContent=b.period;$('profileMainValue').textContent=k==='cards'?'카드':r[1]+b.unit;$('profileMainValue').style.fontSize=k==='cards'?'28px':'';
const items=['tackles','interceptions','aerial'].includes(k)?[['DF 출전',p.dfMatches??0],['태클 성공',p.tackles??0],['인터셉트',p.interceptions??0],['수비 공중볼',p.aerial??0]]:k==='cards'?[['경고',p.yellow??0],['퇴장',p.red??0],['보관 경기',p.cardMatches??0],['대상','모든 포지션']]:k==='goalkeepers'?[['GK 경기(보관)',p.gkMatches??'—'],['클린시트',p.cleanSheets??0],['선방(보관)',p.saves??'—'],['평점',p.rating??'—']]:[['출전',p.appearances??'—'],['득점',p.goals??'—'],['도움',p.assists??'—'],['MVP',p.mvp??'—']];
$('profileSecondary').innerHTML=items.map(([a,b])=>'<div class="profile-stat"><span>'+E(a)+'</span><strong>'+E(b)+'</strong></div>').join('');
const playerId=p.id||p.playerId||null;
axProfile(n,playerId);
const recentGames=games.map((game,i)=>({game,i})).filter(x=>(x.game.raw.players||[]).some(q=>human(q)&&(playerId?String(q.playerId)===String(playerId):name(q)===n)));
$('profileHistory').innerHTML='<div class="player-history-title"><span>실제 출전 경기</span><small>보관 기록 '+recentGames.length+'경기</small></div>'+
(recentGames.length?'<div class="player-history-list">'+recentGames.slice(0,6).map(x=>matchItem(x.game,x.i)).join('')+'</div><p class="player-history-empty">경기를 누르면 상세 기록이 펼쳐집니다. 최근 6경기 표시 · 보관된 실제 선수 출전 정보 기준</p>':'<p class="player-history-empty">보관 경기에서 선수 출전 기록을 확인하지 못했습니다. 시즌 누적 출전 수와 보관 경기 수는 다를 수 있습니다.</p>');
$('profileHint').textContent=b.note;$('profileBadge').textContent=b.period;document.querySelectorAll('.standing-row').forEach(el=>el.classList.toggle('active',el.dataset.name===n))}
function leader(k){active=k;const b=boards[k];document.querySelectorAll('[data-leader]').forEach(el=>el.classList.toggle('active',el.dataset.leader===k));const mx=k==='rating'?10:k==='cards'?Math.max(1,...b.rows.map(x=>num(profiles[x[0]]?.red)+num(profiles[x[0]]?.yellow))):Math.max(1,...b.rows.map(x=>x[1]));const rawFields={goals:'goals',assists:'assists',rating:'ratingAve',mvp:'manOfTheMatch',appearances:'gamesPlayed',goalkeepers:'cleanSheetsGK'};const observed=(n,v)=>rawFields[k]?V.n(members.find(p=>p.name===n)?.[rawFields[k]]):v;
$('leaderRows').innerHTML=b.rows.length?b.rows.map(([n,v,c],i)=>{const x=V?observed(n,v):v;return '<div class="standing-row iv-ranking-row" role="button" tabindex="0" data-name="'+E(n)+'"><span class="order">'+String(i+1).padStart(2,'0')+'</span><div class="who"><strong translate="no">'+E(n)+(window.dokdoCountryFlag?.(n)||'')+'</strong><span>'+E(k==='goalkeepers'?'GK 출전 이력 · 최근 '+(profiles[n]?.tag||'미확인'):(profiles[n]?.tag||'DFC 선수'))+'</span></div><b class="amount">'+E(c||(x===null?'—':v+' '+b.unit))+'</b>'+(V?V.rankRail(x,mx,k,c):'')+'</div>'}).join(''):'<p class="note">해당 부문에 집계된 선수가 없습니다.</p>';
$('leaderNote').textContent=b.note+(k==='rating'?ax(' · 막대 기준 10점',' · Scale: 10'):k==='cards'?ax(' · 경고와 퇴장을 분리 표시',' · Separate yellow/red counts'):ax(' · 막대는 표시된 1위 기록 기준',' · Bars relative to displayed leader'));if(b.rows.length)detail(b.rows[0][0],k)}

$('leaderTabs').addEventListener('click',e=>{const el=e.target.closest('[data-leader]');if(el)leader(el.dataset.leader)});
$('leaderRows').addEventListener('click',e=>{const el=e.target.closest('[data-name]');if(el){detail(el.dataset.name,active);$('playerDetails').open=true;if(window.matchMedia('(max-width:820px)').matches)$('playerDetails').scrollIntoView({behavior:'smooth',block:'start'})}});
$('leaderRows').addEventListener('keydown',e=>{const el=e.target.closest('[data-name]');if(el&&(e.key==='Enter'||e.key===' ')){e.preventDefault();detail(el.dataset.name,active);$('playerDetails').open=true;if(window.matchMedia('(max-width:820px)').matches)$('playerDetails').scrollIntoView({behavior:'smooth',block:'start'})}});
/* Trademark/privacy minimization: do not embed EA-hosted or opponent-owned crests.
 * Use generated, neutral initials instead of remote copyrighted images. */
function crest(id,n,size='small'){const ab=String(n||'FC').trim().split(/\s+/).slice(0,2).map(part=>part.slice(0,1)).join('').toUpperCase();return '<span class="crest-frame '+size+'" role="img" aria-label="'+E(n)+' 팀 배지"><span class="crest-fallback">'+E(ab)+'</span></span>'}
const dfc=cls=>'<svg class="mini-logo '+(cls||'')+'" role="img" aria-label="DOKDO FC 엠블럼"><use href="#dfc-crest"/></svg>';

const groups=new Map(),seen=new Set();
for(const m of matches){const id=String(m.matchId);if(seen.has(id))continue;seen.add(id);const key=String(m.opponentId||('name:'+String(m.opponentName).toLowerCase()));let v=groups.get(key);if(!v){v={key,name:String(m.opponentName||'상대팀'),opponentId:m.opponentId,fixtures:[]};groups.set(key,v)}v.fixtures.push(m)}
const rivals=[...groups.values()].sort((a,b)=>b.fixtures.length-a.fixtures.length||a.name.localeCompare(b.name));
// Keep the name-based EA score window independent from ID-based archived totals.
const recentRivalGroups=new Map(),recentRivalsByName=new Map();
for(const m of eaOfficial?.matches||[]){
 const nameKey=m.opponent.trim().toLowerCase();
 if(!recentRivalsByName.has(nameKey)){
  const key='ea-window:'+recentRivalsByName.size;
  recentRivalsByName.set(nameKey,key);
  recentRivalGroups.set(key,{key,name:m.opponent,fixtures:[]});
 }
 recentRivalGroups.get(recentRivalsByName.get(nameKey)).fixtures.push(m);
}
function renderRivalOptions(){
 const options=list=>[...list].map(x=>'<option value="'+E(x.key)+'">'+E(x.name)+' ('+x.fixtures.length+(EN()?' matches':'경기')+')</option>').join('');
 const group=(label,list)=>options(list)?'<optgroup label="'+E(label)+'">'+options(list)+'</optgroup>':'';
 $('rivalSelect').innerHTML=group(EN()?'EA · within latest 10 league games':'EA · 최근 리그 10경기 내',[...recentRivalGroups.values()])+group(EN()?'Archive · totals by ID':'기존 장부 · ID 기준 누적',rivals);
}
renderRivalOptions();
function h2h(k){
 const g=recentRivalGroups.get(String(k))||groups.get(String(k));if(!g)return;
 const recent=recentRivalGroups.has(String(k));
 $('rivalSelect').value=g.key;
 const ms=recent?g.fixtures:[...g.fixtures].sort((a,b)=>String(b.timestamp||b.verifiedOn||'').localeCompare(String(a.timestamp||a.verifiedOn||'')) || (a.sourceOrder??0)-(b.sourceOrder??0));
 const result=m=>num(m.goals)>num(m.goalsAgainst)?'w':num(m.goals)<num(m.goalsAgainst)?'l':'d';
 const w=ms.filter(m=>result(m)==='w').length,d=ms.filter(m=>result(m)==='d').length,l=ms.length-w-d;
 $('h2hOpponentGroup').innerHTML=crest(g.opponentId,g.name,'small')+'<span translate="no">'+E(g.name)+'</span>';
 $('h2hCount').innerHTML=ms.length+'<span>'+(EN()?' meetings':'번의 맞대결')+'</span>';
 $('h2hCoverage').textContent=recent?(EN()?'Within EA’s latest 10 league games; not a lifetime total.':'EA 최근 리그 10경기 내 · 누적 전적 아님'):(EN()?'Archived matches only':'기존 장부 누적 · 경기 ID 기준');
 $('h2hWin').textContent=w;$('h2hDraw').textContent=d;$('h2hLoss').textContent=l;$('h2hLine').innerHTML=window.DokdoVisual?.wdl(w,d,l)||'<i style="width:'+Math.round(w/ms.length*100)+'%"></i>';$('h2hFor').textContent=SUM(ms,'goals');$('h2hAgainst').textContent=SUM(ms,'goalsAgainst');
 $('h2hFixtures').innerHTML=ms.slice(0,10).map(m=>{const state=result(m);const caption=recent?(EN()?'EA league · score confirmed':'EA 리그 · 결과 확인'):date(m.timestamp)+(m.dnf?' · DNF':'');return '<div class="h2h-fixture"><b class="result '+state+'">'+state.toUpperCase()+'</b><span class="fixture-logos">'+dfc()+crest(g.opponentId,g.name,'small')+'</span><span>'+E(caption)+'</span><strong>'+num(m.goals)+' : '+num(m.goalsAgainst)+'</strong></div>'}).join('');
}
$('rivalSelect').addEventListener('change',e=>h2h(e.target.value));
function updateH2H(m){const key=String(m.opponentId||('name:'+String(m.opponentName).toLowerCase())),g=groups.get(key);if(!g)return;const a=g.fixtures,w=a.filter(x=>num(x.goals)>num(x.goalsAgainst)).length,d=a.filter(x=>num(x.goals)===num(x.goalsAgainst)).length;$('inlineH2H').textContent='🤝 '+g.name+' 상대전적 · 보관 '+a.length+'전 '+w+'승 '+d+'무 '+(a.length-w-d)+'패';h2h(key)}
const G=m=>{const ps=(m.players||[]).filter(human),op=(m.opponentPlayers||[]).filter(human),p=[ps,op],pair=k=>p.map(a=>SUM(a,k));return {raw:m,opp:String(m.opponentName||'상대팀'),id:m.opponentId,time:date(m.timestamp),score:[num(m.goals),num(m.goalsAgainst)],dnf:missing(m)||!ps.length,counts:p.map(x=>x.length),shots:pair('shots'),onTarget:pair('shotsOnTarget'),tackles:pair('tacklesWon'),interceptions:pair('interceptions'),passes:pair('passesCompleted'),attempts:pair('passAttempts')}};
const games=matches.map(G);
/* Independent archived-match analysis. Never query another statistics site or EA here. */
const ax=(ko,en)=>EN()?en:ko;
if(eaMembers){
 const box=document.createElement('details');box.className='panel';box.style.cssText='padding:14px;margin:12px 0';box.open=false;box.id='ea-current-members';
 const headers=()=>EN()?['Player','Position','OVR','Played','Goals','Passes','Pass %','Tackles','Tackle %','Clean sheets','Win %','Assists']:['선수','포지션','종합 능력치','출전','득점','패스 성공','패스 성공률','태클 성공','태클 성공률','클린시트','승률','도움'];
 function renderEAMembers(){
 const open=box.open;const allHeaders=headers(),labels=[...allHeaders.slice(0,2),...shownMemberFields.map(k=>allHeaders[memberFields.indexOf(k)+2])],percent=new Set(['passSuccessRate','tackleSuccessRate','winRate']);
 box.innerHTML='<summary style="cursor:pointer;font-weight:700">'+ax('EA 공식 선수 누적 · 현재 팀원 ','Official EA player totals · current members ')+eaMembers.members.length+ax('명','')+'</summary><p class="note"><a href="'+EA_MEMBERS+'" target="_blank" rel="noopener noreferrer">'+ax('EA 공식 선수 명단','Official EA members')+'</a> · '+E(fullDate(eaMembers.observedAt))+' '+ax('확인. 이 확인 시각은 이 표의 항목에만 적용됩니다. 다른 지표와 과거 선수 기록은 기존 자료를 유지합니다.','checked. This timestamp applies only to the columns shown. Other metrics and historical profiles retain saved values.')+'</p><div style="overflow-x:auto" tabindex="0" role="region" aria-label="'+E(ax('선수 누적 통계 표','Player totals table'))+'"><table style="width:100%;border-collapse:collapse;white-space:nowrap;font-size:12px"><thead><tr>'+labels.map(h=>'<th scope="col" style="text-align:left;padding:6px">'+E(h)+'</th>').join('')+'</tr></thead><tbody>'+[...eaMembers.members].sort((a,b)=>b.gamesPlayed-a.gamesPlayed||a.name.localeCompare(b.name)).map(m=>'<tr><th scope="row" style="text-align:left;padding:6px">'+E(m.name)+(window.dokdoCountryFlag?.(m.name)||'')+'</th><td style="padding:6px">'+E(EN()?m.position:pos(m))+'</td>'+shownMemberFields.map(k=>'<td style="padding:6px">'+m[k].toLocaleString()+(percent.has(k)?'%':'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';box.open=open;
 }
 document.querySelector('#players .section-title')?.after(box);renderEAMembers();
 new MutationObserver(renderEAMembers).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}

const V=window.DokdoVisual;
const axNum=v=>v===null||v===undefined||v===''||!Number.isFinite(Number(v))?null:Number(v);
const axSum=(rows,key)=>{const values=rows.map(p=>axNum(p[key]));return values.length&&values.every(v=>v!==null)?values.reduce((s,v)=>s+v,0):null};
const axRate=(a,b)=>a!==null&&b!==null&&b>0?(100*a/b).toFixed(1)+'%':'—';
const axShow=v=>v===null||v===undefined?'—':String(v);
const axTime=v=>{const n=axNum(v);return n===null||n<0?'—':Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')};
const axVerifiedName=p=>name(p)+(p.nameVerified===false?ax(' (이름 미확인)',' (name unverified)'):'');
const axPlayers=rows=>{const seen=new Set();return (rows||[]).filter(p=>{const id=String(p.playerId);if(!human(p)||seen.has(id))return false;seen.add(id);return true})};
const axPosition=p=>({forward:ax('공격수','FW'),midfielder:ax('미드필더','MF'),defender:ax('수비수','DF'),goalkeeper:ax('골키퍼','GK')}[String(p.position).toLowerCase()]||ax('미확인','Unknown'));
const axUnique=rows=>{const seen=new Set();return rows.filter(m=>{const id=String(m.matchId);if(seen.has(id))return false;seen.add(id);return true})};
const axArchive=axUnique(matches);
const axValid=m=>!missing(m)&&axNum(m.goals)!==null&&axNum(m.goalsAgainst)!==null;
const axWin=m=>Number(m.goals)>Number(m.goalsAgainst);
const axRange=(rows,days,kind,anchor)=>rows.filter(m=>(kind==='all'||m.matchType===kind)&&(!days||(Number.isFinite(Date.parse(m.timestamp))&&Date.parse(m.timestamp)>=anchor-days*86400000&&Date.parse(m.timestamp)<=anchor)));
const axPlayerRows=(rows,n,id)=>rows.filter(axValid).flatMap(m=>axPlayers(m.players).filter(p=>id?String(p.playerId)===String(id):name(p)===n).map(p=>({m,p})));
const axPairRows=rows=>{const pairs=new Map();for(const m of rows.filter(axValid)){const ps=axPlayers(m.players).sort((a,b)=>String(a.playerId).localeCompare(String(b.playerId)));for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++){const a=ps[i],b=ps[j],k=String(a.playerId)+':'+String(b.playerId),x=pairs.get(k)||{names:[name(a),name(b)],n:0,w:0};x.n++;x.w+=Number(axWin(m));pairs.set(k,x)}}return [...pairs.values()].filter(x=>x.n>=5).sort((a,b)=>b.w/b.n-a.w/a.n||b.n-a.n||a.names.join().localeCompare(b.names.join()))};
const axAwards=rows=>{const map=new Map();for(const m of rows.filter(axValid))for(const p of axPlayers(m.players)){const id=String(p.playerId),x=map.get(id)||{name:name(p),n:0,g:0,a:0,r:0,rn:0};x.n++;x.g+=axNum(p.goals)??0;x.a+=axNum(p.assists)??0;const r=axNum(p.rating);if(r!==null&&r>0){x.r+=r;x.rn++}map.set(id,x)}return [...map.values()]};
const axTable=(headers,rows)=>'<div class="ax-scroll"><table class="ax-table"><thead><tr>'+headers.map(h=>'<th scope="col">'+E(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((v,i)=>'<'+(i?'td':'th scope="row"')+'>'+E(axShow(v))+'</'+(i?'td':'th')+'>').join('')+'</tr>').join('')+'</tbody></table></div>';
const axGrid=items=>'<div class="ax-grid">'+items.map(([k,v])=>'<div><small>'+E(k)+'</small><b>'+E(axShow(v))+'</b></div>').join('')+'</div>';
const axFields=()=>[[ax('득점','Goals'),'goals'],[ax('도움','Assists'),'assists'],[ax('평점','Rating'),'rating'],[ax('슈팅','Shots'),'shots'],[ax('유효슈팅','On target'),'shotsOnTarget'],[ax('패스 성공','Passes completed'),'passesMade'],[ax('패스 시도','Pass attempts'),'passAttempts'],[ax('전진 패스','Forward passes'),'passesCompletedForward'],[ax('롱패스 성공','Long passes'),'passesCompletedLong'],[ax('스루패스','Through passes'),'throughPasses'],[ax('드리블 성공','Dribbles completed'),'dribblesCompleted'],[ax('상대 제치기','Dribbles beat'),'dribblesBeat'],[ax('태클 성공','Tackles made'),'tacklesMade'],[ax('가로채기','Interceptions'),'interceptions'],[ax('수비 공중볼','Defensive aerial wins'),'aerialDuelsWonDefending'],[ax('선방','Saves'),'saves'],[ax('경고','Yellow cards'),'yellowCards'],[ax('퇴장','Red cards'),'redCards']];
function axProfile(n,id){
 const target=$('axProfile');if(!target)return;
 const rows=axPlayerRows(axArchive,n,id),league=rows.filter(x=>x.m.matchType==='leagueMatch'),playoff=rows.filter(x=>x.m.matchType==='playoffMatch'),p=profiles[n]||{};
 const posRows=['forward','midfielder','defender','goalkeeper'].map(k=>{const r=rows.filter(x=>String(x.p.position).toLowerCase()===k).map(x=>x.p),ratings=r.map(x=>axNum(x.rating)).filter(v=>v!==null&&v>0);return [axPosition({position:k}),r.length,axSum(r,'goals'),axSum(r,'assists'),ratings.length?(ratings.reduce((a,b)=>a+b,0)/ratings.length).toFixed(2):null]}).filter(r=>r[1]);
 const obs=rows.map(x=>x.p),g=axNum(p.goals),ap=axNum(p.appearances),a=axNum(p.assists);
 const latestClub=axArchive.slice(0,10),recent=axPlayerRows(latestClub,n,id).map(x=>x.p),recentRatings=recent.map(x=>axNum(x.rating)).filter(x=>x!==null&&x>0),recentMean=recentRatings.length?(recentRatings.reduce((sum,x)=>sum+x,0)/recentRatings.length).toFixed(2):null;
 const recentNote=latestClub.length?'<h4>'+ax('최근 팀 10경기 개인 기록','Player stats · latest 10 club matches')+'</h4><p class="ax-note">'+E(fullDate(latestClub[latestClub.length-1].timestamp))+' – '+E(fullDate(latestClub[0].timestamp))+' · '+ax('보관된 팀 경기에서 확인된 개인 기록이며 EA 시즌 누적 통계와 별도입니다.','Observed archive records; separate from EA season totals.')+'</p>'+axGrid([[ax('확인 출전','Recorded apps'),recent.length],[ax('득점','Goals'),axSum(recent,'goals')],[ax('도움','Assists'),axSum(recent,'assists')],[ax('평균 평점','Avg. rating'),recentMean],[ax('슈팅','Shots'),axSum(recent,'shots')],[ax('선방','Saves'),axSum(recent,'saves')]]):'';
 const snapshotAt=data.manualMemberDetailObservation?.asOf||data.manualMemberObservation?.asOf||null;
 const cumulativeNote='<p class="ax-note">'+ax('EA 누적 스냅샷 · 최신 보관 경기와 갱신 시점이 다를 수 있습니다.','EA cumulative snapshot · may predate latest archived matches.')+(snapshotAt?' '+E(fullDate(snapshotAt)):'')+'</p>';
 const raw=members.find(x=>x.name===n)||{},pct=k=>{const z=axNum(raw[k]);return z!==null&&z>=0&&z<=100?z+'%':'—'};
 target.innerHTML=recentNote+'<h4>'+ax('전체 누적 경기력','Cumulative performance')+'</h4>'+cumulativeNote+axGrid([[ax('누적 출전','Cumulative appearances'),axNum(raw.gamesPlayed)],[ax('누적 득점','Cumulative goals'),axNum(raw.goals)],[ax('누적 도움','Cumulative assists'),axNum(raw.assists)],[ax('경기당 득점','Goals / match'),ap>0&&g!==null?(g/ap).toFixed(2):'—'],[ax('경기당 도움','Assists / match'),ap>0&&a!==null?(a/ap).toFixed(2):'—'],[ax('평균 평점','Average rating'),axNum(raw.ratingAve)]])+(V?V.profileRates(raw):axGrid([[ax('패스 성공률','Pass accuracy'),pct('passSuccessRate')],[ax('태클 성공률','Tackle success'),pct('tackleSuccessRate')],[ax('승률','Win rate'),pct('winRate')]]))+'<details class="ax-side"><summary>'+ax('경기별 상세 분석','Detailed match analysis')+' · '+rows.length+ax('경기 확인',' recorded matches')+'</summary>'+(V?V.careerCoverage(raw.gamesPlayed,rows.length):'')+axGrid([[ax('보관 리그 출전','Archived league apps'),league.length],[ax('보관 플레이오프 출전','Archived playoff apps'),playoff.length],[ax('보관 리그 득점','Archived league goals'),axSum(league.map(x=>x.p),'goals')],[ax('보관 패스 성공률','Archived pass accuracy'),axRate(axSum(obs,'passesMade'),axSum(obs,'passAttempts'))]])+(V?V.positionMix(rows)+V.advancedPanel(rows,ax('상세 기록','Detailed archive'),false,null,true):'')+axTable([ax('실제 포지션','Position'),ax('경기','Apps'),ax('골','G'),ax('도움','A'),ax('평점','Rating')],posRows)+'<p class="ax-note">'+ax('전체 누적 출전과 별개로 경기별 원본이 확인된 범위만 표시합니다.','Detailed records cover only available match data, separately from cumulative appearances.')+'</p></details>';
}
function axMatch(m){
 const t=$('axMatch');if(!t)return;
 const sides=[axPlayers(m.raw.players),axPlayers(m.raw.opponentPlayers)];
 if(m.dnf){t.innerHTML='';t.hidden=true;return}
 t.hidden=false;
 const comparisons=axFields().filter(([,k])=>!['goals','assists','rating','yellowCards','redCards'].includes(k)).map(([label,k])=>[label,axSum(sides[0],k),axSum(sides[1],k)]);
 const headers=[ax('선수','Player'),ax('포지션','Position'),ax('골','G'),ax('도움','A'),ax('평점','Rating'),ax('슈팅','Shots'),ax('선방','Saves'),ax('출전 (분:초)','Played (min:sec)')];
 const playerTable=rows=>rows.length?axTable(headers,rows.map(p=>[axVerifiedName(p),axPosition(p),axNum(p.goals),axNum(p.assists),axNum(p.rating),axNum(p.shots),axNum(p.saves),axTime(p.secondsPlayed)])):'<p class="ax-note">'+ax('선수 원본 미수집','Player records unavailable')+'</p>';
 const known=comparisons.filter(row=>row[1]!==null||row[2]!==null),unknown=comparisons.filter(row=>row[1]===null&&row[2]===null);
 t.innerHTML='<h4>'+ax('확보된 경기 상세 기록','Available match records')+'</h4><p class="ax-note">'+ax('EA에서 확보한 선수별 원본 수치입니다. — 는 미수집이며 0과 다릅니다. 출전시간은 EA 기록 기준입니다.','Recorded EA player metrics. — means unavailable, not zero. Playing time is as reported by EA.')+'</p><h4>DOKDO FC</h4>'+playerTable(sides[0])+'<h4>'+E(m.opp)+'</h4>'+playerTable(sides[1])+(known.length?'<h4>'+ax('확인 가능한 양 팀 지표','Available team metrics')+'</h4>'+axTable([ax('항목','Metric'),'DOKDO FC',m.opp],known):'')+(V?V.advancedPanel(sides[0],ax('이번 경기','This match'),false,sides[1]):'')+(unknown.length?'<details class="ax-side"><summary>'+ax('원본 미수집 지표','Unavailable source metrics')+' · '+unknown.length+'</summary>'+axTable([ax('항목','Metric'),'DOKDO FC',m.opp],unknown)+'</details>':'')+'<p class="ax-note">'+ax('볼 점유율과 시작 포메이션은 원본 미확인입니다.','Possession and starting formations unavailable.')+'</p>';
}
function axTeam(){
 const root=$('axTeam');if(!root)return;
 const days=Number($('axDays').value),kind=$('axKind').value,anchor=Math.max(...axArchive.map(m=>Date.parse(m.timestamp)).filter(Number.isFinite));
 const rows=axRange(axArchive,days,kind,anchor).filter(m=>axNum(m.goals)!==null&&axNum(m.goalsAgainst)!==null),w=rows.filter(axWin).length,d=rows.filter(m=>Number(m.goals)===Number(m.goalsAgainst)).length,pairs=axPairRows(rows),aw=axAwards(rows);
 const winner=(key,min=1)=>aw.filter(x=>x.n>=min&&(key!=='rating'||x.rn>=min)).sort((a,b)=>(key==='rating'?b.r/b.rn-a.r/a.rn:b[key]-a[key])||b.n-a.n||a.name.localeCompare(b.name))[0];
 const labelWinner=(key,min)=>{const x=winner(key,min);return x?x.name+' · '+(key==='rating'?(x.r/x.rn).toFixed(2):x[key]):'—'};
 $('axTeamBody').innerHTML='<p class="ax-note">'+ax('마지막 보관 경기 기준','As of latest archived match')+' '+E(fullDate(anchor))+'</p>'+axGrid([[ax('경기','Matches'),rows.length],[ax('승/무/패','W/D/L'),w+'/'+d+'/'+(rows.length-w-d)],[ax('승률','Win rate'),axRate(w,rows.length)],[ax('득점 / 실점','GF / GA'),SUM(rows,'goals')+' / '+SUM(rows,'goalsAgainst')]])+'<h4>'+ax('기간별 개인 리더','Period leaders')+'</h4>'+axGrid([[ax('득점왕','Top scorer'),labelWinner('g',1)],[ax('도움왕','Top assists'),labelWinner('a',1)],[ax('평점 1위 (최소 5경기)','Top rating (min. 5 apps)'),labelWinner('rating',5)]])+'<h4>'+ax('선수 2인 조합 승률 (최소 5경기)','Player pair win rate (min. 5 games)')+'</h4>'+(pairs.length?axTable([ax('동반 출전 선수','Pair'),ax('경기','Games'),ax('승','W'),ax('승률','Win rate')],pairs.slice(0,10).map(x=>[x.names.join(' + '),x.n,x.w,axRate(x.w,x.n)])):'<p class="ax-note">'+ax('표본이 부족합니다.','Insufficient samples.')+'</p>')+'<p class="ax-note">'+ax('동반 출전과 승률의 관계만 표시하며 인과관계는 아닙니다. 선수 기록 미집계 경기는 개인 분석에서 제외합니다.','Co-appearance is not causal. Matches without detailed records are excluded from player analysis.')+'</p>';
}
function axInstall(){
 const css=document.createElement('style');css.textContent='.ax-block{margin:16px 0;padding:14px;border:1px solid var(--line,#314554);border-radius:10px;background:var(--panel,#111d2a);min-width:0}.ax-block h4{margin:15px 0 9px;color:var(--lime,#c6f24d);font-size:13px}.ax-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.ax-grid>div{padding:9px;background:#1a2b39;border-radius:7px;min-width:0}.ax-grid small{display:block;color:#a5bac6;font-size:10px}.ax-grid b{display:block;margin-top:4px;overflow-wrap:anywhere}.ax-scroll{overflow-x:auto;max-width:100%}.ax-table{width:100%;border-collapse:collapse;font-size:11px;text-align:right}.ax-table th,.ax-table td{padding:7px 5px;border-bottom:1px solid #304454}.ax-table th:first-child{text-align:left;overflow-wrap:anywhere}.ax-table thead th{color:#9eb7c4}.ax-note{font-size:11px;color:#a6b9c5;line-height:1.65}.ax-side,.ax-player{border:1px solid #304454;border-radius:7px;padding:9px;margin:7px 0;overflow-wrap:anywhere}.ax-side summary,.ax-player summary{cursor:pointer}.ax-toolbar{display:flex;gap:8px;flex-wrap:wrap}.ax-toolbar label{flex:1;min-width:100px;font-size:11px;color:#b5c8d0}.ax-toolbar select{display:block;width:100%;background:#172b39;color:#e6f2f5;padding:8px;border:1px solid #45636a;border-radius:6px}.ax-block summary{cursor:pointer;font-weight:800;color:var(--lime,#c6f24d)}';document.head.append(css);
 const profile=document.createElement('div');profile.id='axProfile';profile.className='ax-block';$('profileHistory').before(profile);
 const match=document.createElement('div');match.id='axMatch';match.className='ax-block';$('inlineH2H').before(match);
 const team=document.createElement('details');team.id='axTeam';team.className='ax-block';team.innerHTML='<summary>'+ax('기간별 팀 분석 · 선수 조합','Period analysis · player pairs')+'</summary><div class="ax-toolbar" style="margin-top:12px"><label>'+ax('기간','Period')+'<select id="axDays"><option value="0">'+ax('전체 보관 기간','All archived')+'</option><option value="7">'+ax('최근 보관 7일','Last archived 7 days')+'</option><option value="30">'+ax('최근 보관 30일','Last archived 30 days')+'</option></select></label><label>'+ax('경기 유형','Match type')+'<select id="axKind"><option value="leagueMatch">'+ax('리그','League')+'</option><option value="playoffMatch">'+ax('플레이오프','Playoffs')+'</option><option value="all">'+ax('전체','All')+'</option><option value="friendlyMatch">'+ax('친선','Friendly')+'</option></select></label></div><div id="axTeamBody"></div>';$('moreDetails').after(team);team.addEventListener('change',axTeam);axTeam();
}

axInstall();

const matchReview=$('matchReviewPanel'),reviewDock=$('reviewDock');
let selectedMatchButton=null;
function closeMatchReview(){
 if(selectedMatchButton){selectedMatchButton.setAttribute('aria-expanded','false');selectedMatchButton.classList.remove('active')}
 selectedMatchButton=null;
 matchReview.hidden=true;
 reviewDock.appendChild(matchReview);
}
function toggleMatchReview(index,button){
 if(!button)return;
 if(selectedMatchButton===button&&!matchReview.hidden){closeMatchReview();return}
 closeMatchReview();
 game(index);
 button.insertAdjacentElement('afterend',matchReview);
 matchReview.hidden=false;
 button.setAttribute('aria-expanded','true');
 button.classList.add('active');
 selectedMatchButton=button;
}
$('matchReviewClose').addEventListener('click',()=>{
 const source=selectedMatchButton;
 closeMatchReview();
 if(source&&source.isConnected)source.focus({preventScroll:true});
});

/* Match contributors use archived player events, not season aggregates or inferred scorers. */
function matchContributors(m){
 const players=m.dnf?[]:axPlayers(m.raw.players);
 const recorded=k=>players.filter(p=>num(p[k])>0).sort((a,b)=>num(b[k])-num(a[k])||name(a).localeCompare(name(b)));
 const scorers=recorded('goals'),assisters=recorded('assists');
 const recordedGoals=SUM(scorers,'goals');
 const chips=(arr,key,unit)=>arr.map(p=>'<span class="match-contributor-chip"><strong>'+E(name(p))+'</strong><b>'+num(p[key])+unit+'</b></span>').join('');
 const goals=chips(scorers,'goals','골')||(m.score[0]===0?'<span class="match-contributor-empty">득점 없음</span>':'<span class="match-contributor-empty">득점자 기록 미확인</span>');
 const assists=chips(assisters,'assists','도움')||(m.score[0]===0?'<span class="match-contributor-empty">도움 없음</span>':'<span class="match-contributor-empty">도움 기록 없음 · 미확인</span>');
 const mismatch=m.score[0]>0&&recordedGoals!==m.score[0];
 const note=mismatch?'<p class="match-contributor-note">'+(m.dnf?'EA 선수별 기록 미집계':'팀 '+m.score[0]+'득점 중 수집된 사람 선수 '+recordedGoals+'득점 확인 · AI·자책골 등 원인은 확인 불가')+'</p>':'';
 return '<div class="match-contribution-row"><span class="match-contribution-label"><span aria-hidden="true">⚽</span> 득점</span><div class="match-contributor-values">'+goals+'</div></div>'+
 '<div class="match-contribution-row"><span class="match-contribution-label"><span aria-hidden="true">🎯</span> 도움</span><div class="match-contributor-values">'+assists+'</div></div>'+note;
}

function ownRoster(m){
 const panel=$('ownRosterPanel'),list=$('ownRosterList'),count=$('ownRosterCount'),note=$('ownRosterNote'),leaders=$('ownRosterLeaders');
 if(!panel||!list||!count||!note||!leaders)return;
 const rosterTitle=$('ownRosterTitle');if(rosterTitle)rosterTitle.textContent=ax('우리 팀 선수 기록','DOKDO FC player records');
 panel.open=true;
 const en=EN(),tr=(ko,english)=>en?english:ko;
 const players=axPlayers(m.raw.players);
 const valid=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0;
 const val=(p,k)=>valid(p[k])?String(Number(p[k])):'—';
 const rating=p=>valid(p.rating)&&Number(p.rating)>0&&Number(p.rating)<=10?Number(p.rating):null;
 const pair=(p,a,b)=>valid(p[a])&&valid(p[b])?val(p,a)+' / '+val(p,b):valid(p[a])?val(p,a):'—';
 const role=p=>({forward:'FW',midfielder:'MF',defender:'DF',goalkeeper:'GK'})[String(p.position||'').toLowerCase()]||'—';
 count.textContent=en?players.length+' players':players.length+'명';
 note.textContent=tr('수집된 사람 선수 기록만 표시합니다. — 는 미수집 항목입니다.','Collected human-player records only. — means unavailable.');
 leaders.innerHTML='';
 if(missing(m.raw)||!players.length){list.innerHTML='<p class="opponent-roster-empty">'+tr('이 경기의 우리 팀 선수 기록은 미집계되었습니다.','No collected DOKDO FC player records for this match.')+'</p>';return}
 const sorted=players.slice().sort((a,b)=>(rating(b)??-1)-(rating(a)??-1)||name(a).localeCompare(name(b)));
 const rated=sorted.filter(p=>rating(p)!==null);
 const highlight=(label,ps,display)=>ps.length?'<div class="own-match-leader"><small>'+label+'</small><strong translate="no">'+E(ps.map(name).join(' · '))+'</strong><b>'+E(display)+'</b></div>':'';
 const maxGroup=(k)=>{const eligible=players.filter(p=>valid(p[k])&&Number(p[k])>0);if(!eligible.length)return [];const mx=Math.max(...eligible.map(p=>Number(p[k])));return eligible.filter(p=>Number(p[k])===mx)};
 const best=rated.length?rated.filter(p=>rating(p)===rating(rated[0])):[];
 const mvp=players.filter(p=>valid(p.manOfTheMatch)&&Number(p.manOfTheMatch)>0);
 let highlights=highlight(tr('우리 팀 최고 평점','Team top rating'),best,best.length?rating(best[0]).toFixed(1):'')+highlight('EA MVP',mvp,'★');
 for(const [k,ko,english] of [['passesMade','패스왕','Most completed passes'],['tacklesMade','태클왕','Most tackles won'],['shots','슈팅왕','Most shots'],['saves','선방왕','Most saves']]){
  const ps=maxGroup(k);if(ps.length)highlights+=highlight(tr(ko,english),ps,val(ps[0],k));
 }
 leaders.innerHTML=highlights;
 const metric=(label,value)=>'<span><small>'+label+'</small><b>'+E(value)+'</b></span>';
 list.innerHTML=sorted.map(p=>{
  const basic=metric(tr('득점·도움','Goals / assists'),val(p,'goals')+' / '+val(p,'assists'))+metric(tr('패스 성공 / 시도','Passes / attempts'),pair(p,'passesMade','passAttempts'))+metric(tr('태클 성공 / 시도','Tackles / attempts'),pair(p,'tacklesMade','tackleAttempts'))+metric(tr('슈팅','Shots'),val(p,'shots'))+metric(tr('선방','Saves'),val(p,'saves'))+metric(tr('출전시간 (분:초)','Played (min:sec)'),axTime(p.secondsPlayed));
  const extra=metric(tr('선방','Saves'),val(p,'saves'))+metric(tr('클린시트','Clean sheet'),val(p,'cleanSheet'))+metric(tr('인터셉트','Interceptions'),val(p,'interceptions'))+metric(tr('유효슈팅','Shots on target'),val(p,'shotsOnTarget'))+metric(tr('경고','Yellow cards'),val(p,'yellowCards'))+metric(tr('퇴장','Red cards'),val(p,'redCards'));
  return '<article class="own-match-player"><div class="own-match-player-head"><span class="own-match-role">'+role(p)+'</span><strong translate="no">'+E(axVerifiedName(p))+'</strong>'+(mvp.includes(p)?'<span class="own-match-mvp">MVP</span>':'')+'<b class="own-match-rating">'+(rating(p)===null?'—':rating(p).toFixed(1))+'</b></div><div class="own-match-grid">'+basic+'</div><details class="own-match-extra"><summary>'+tr('세부 기록','More stats')+'</summary><div class="own-match-grid">'+extra+'</div><div class="iv-roster-extra">'+axGrid(axFields().filter(([,k])=>!['goals','assists','rating','shots','shotsOnTarget','passesMade','passAttempts','tacklesMade','interceptions','saves','yellowCards','redCards'].includes(k)).map(([label,k])=>[label,axNum(p[k])]))+'</div></details></article>';
 }).join('');
}

function opponentRoster(m){
 const panel=$('opponentRosterPanel'),list=$('opponentRosterList'),count=$('opponentRosterCount'),note=$('opponentRosterNote');
 if(!panel||!list)return;panel.open=true;
 const en=EN(),players=axPlayers(m.raw.opponentPlayers);
 count.textContent=en?players.length+' players':players.length+'명';
 note.textContent=en?'Only collected human player data. AI players and unavailable statistics are not included.':'수집된 사람 선수 기록만 표시합니다. AI 선수와 미수집 기록은 제외합니다.';
 if(m.dnf){list.innerHTML='<p class="opponent-roster-empty">'+(en?'Player statistics unavailable for this match.':'이 경기는 선수별 기록이 미집계되었습니다.')+'</p>';return}
 if(!players.length){list.innerHTML='<p class="opponent-roster-empty">'+(en?'No opponent player records were collected.':'수집된 상대팀 선수 기록이 없습니다.')+'</p>';return}
 const stat=(p,key)=>p[key]==null||p[key]===''?'—':String(num(p[key]));
 const role=p=>String(p.position||p.favoritePosition||p.proPos||'').trim()||'—';
 list.innerHTML=players.slice().sort((a,b)=>num(b.goals)-num(a.goals)||num(b.assists)-num(a.assists)||name(a).localeCompare(name(b))).map(p=>{
  const fields=[['⚽',en?'Goals':'득점','goals'],['🎯',en?'Assists':'도움','assists'],['★',en?'Rating':'평점','rating'],['↗',en?'Shots':'슈팅','shots'],['⇄',en?'Passes':'패스 성공','passesMade'],['✦',en?'Tackles':'태클','tacklesMade'],['★',en?'Saves':'선방','saves']];
  return '<details class="opponent-player" open><summary><span class="opponent-avatar" aria-hidden="true">'+E(name(p).slice(0,1).toUpperCase())+'</span><span class="opponent-identity"><strong>'+E(axVerifiedName(p))+'</strong><small>'+E(role(p))+'</small></span><span class="opponent-player-goals">⚽ '+stat(p,'goals')+'</span><span class="opponent-chevron" aria-hidden="true">⌄</span></summary><div class="opponent-player-stats">'+fields.map(([icon,label,key])=>'<span><small>'+icon+' '+label+'</small><b>'+stat(p,key)+'</b></span>').join('')+'</div><details class="iv-roster-extra"><summary>'+ax('추가 세부 기록','More detailed stats')+'</summary>'+axGrid(axFields().filter(([,k])=>!['goals','assists','rating','shots','passesMade','tacklesMade'].includes(k)).map(([label,k])=>[label,axNum(p[k])]))+'</details></details>';
 }).join('');
}
function game(i){const m=games[i];if(!m)return;
 const sides=[axPlayers(m.raw.players),axPlayers(m.raw.opponentPlayers)];
 $('gameDate').textContent=m.time;$('gameTeamDisplay').innerHTML=dfc('detail-crest')+'<span class="team-name-pair">DOKDO FC <span>VS</span> '+E(m.opp)+'</span>'+crest(m.id,m.opp,'small');$('scoreUs').textContent=m.score[0];$('scoreThem').textContent=m.score[1];
 $('matchOverview').innerHTML=V?V.reviewOverview(m.raw,sides,m.dnf):'';
 $('matchCompareTitle').innerHTML='<span>DOKDO FC</span><span>'+E(m.opp)+'</span>';
 $('matchCompareTitle').hidden=m.dnf;
 $('matchPlayersHeading').innerHTML='<small>02 / PLAYER RECORDS</small><h3>'+ax('선수별 기록','Player records')+'</h3>';
 $('matchContributors').innerHTML=matchContributors(m);updateH2H(m.raw);
 axMatch(m);ownRoster(m);opponentRoster(m);
 $('compareRows').innerHTML=m.dnf?'':V?V.pairs(V.matchPairs(...sides)):'';
 $('coverage').textContent=m.dnf?'':ax('양 팀 수집 선수의 합계입니다. — 는 미수집이며, AI를 포함한 전체 팀 수치와 다를 수 있습니다.','Totals for recorded human players. — means unavailable; these are not full-team totals including AI.');
 $('coverage').hidden=m.dnf;
}
const matchItem=(m,i)=>{const st=m.score[0]>m.score[1]?'w':m.score[0]<m.score[1]?'l':'d';const type=({leagueMatch:'리그',friendlyMatch:'친선',playoffMatch:'플레이오프'})[m.raw.matchType]||'경기';return '<button type="button" class="match-item '+({w:'win',l:'loss',d:'draw'}[st])+'" data-game="'+i+'" aria-expanded="false" aria-controls="matchReviewPanel"><span class="wl">'+st.toUpperCase()+'</span><span class="match-logos">'+dfc()+crest(m.id,m.opp,'small')+'</span><span style="min-width:0"><div class="title">'+E(m.opp)+'</div><div class="date">'+E(m.time)+' · '+E(type)+(m.raw.dnf?' · DNF':'')+'</div></span><span class="score">'+m.score[0]+' : '+m.score[1]+'<span class="match-chevron" aria-hidden="true">⌄</span></span></button>'};
const topGames=games.map((m,i)=>({m,i})).slice(0,5);
const eaOutcome=m=>m.goals>m.goalsAgainst?'win':m.goals<m.goalsAgainst?'loss':'draw';
const eaOutcomeLabels=()=>({win:ax('승리','Win'),draw:ax('무승부','Draw'),loss:ax('패배','Loss')});
function eaScoreRow(m){
 const result=eaOutcome(m),label=eaOutcomeLabels()[result];
 return '<li class="ea-match-row"><span class="ea-result-badge '+result+'">'+label+'</span><span class="ea-match-opponent" translate="no">'+E(m.opponent)+'</span><strong class="ea-match-score" aria-label="'+E('DOKDO FC '+m.goals+' : '+m.goalsAgainst+' '+m.opponent)+'">'+m.goals+' : '+m.goalsAgainst+'</strong></li>';
}
if(eaOfficial){
 const homeScores=()=>{
  const latest=eaOfficial.matches.slice(0,5);
  $('heroRecentCount').textContent=ax('EA 공식 · 최근 5경기','EA official · last 5');
  $('heroRecentMatches').innerHTML='<p class="ea-score-order">'+ax('점수 순서: 독도FC : 상대팀','Score order: DOKDO FC : opponent')+'</p><ol class="ea-match-results">'+latest.map(eaScoreRow).join('')+'</ol>';
 };
 homeScores();
 new MutationObserver(homeScores).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}
if(!eaOfficial){$('heroRecentCount').textContent='최근 '+topGames.length+'경기';
$('heroRecentMatches').innerHTML=topGames.length?topGames.map(x=>matchItem(x.m,x.i)).join(''):'<p class="hero-loading">아직 보관된 경기가 없습니다.</p>';}
$('heroRecentMatches').addEventListener('click',e=>{const el=e.target.closest('[data-game]');if(!el)return;toggleMatchReview(num(el.dataset.game),el)});
// Score-only observations join the view, never the canonical archive or its statistics.
const archivePageSize=20;
const archiveRows=[...(eaOfficial?.matches||[]).map((m,i)=>({observed:m,details:eaMatchDetails[i],opponent:m.opponent,kind:'leagueMatch',result:eaOutcome(m)[0]})),
 ...games.map((m,i)=>({m,i,opponent:m.opp,kind:m.raw.matchType,result:m.score[0]>m.score[1]?'w':m.score[0]<m.score[1]?'l':'d'}))];
function observedMatchItem(m,details){
 const result=eaOutcome(m),label=eaOutcomeLabels()[result];
 const rows=details?'<dl class="archive-observed-stats">'+[['shotsOnTarget',ax('유효슈팅','Shots on target')],['passesMade',ax('패스 성공','Completed passes')],['tacklesMade',ax('태클 성공','Tackles won')]].map(([k,title])=>'<div><dt>'+title+'</dt><dd>'+details[k][0]+' : '+details[k][1]+'</dd></div>').join('')+'</dl>':'';
 return '<details class="archive-observed"><summary class="match-item '+result+'"><span class="wl">'+E(label)+'</span><span class="match-logos">'+dfc()+'</span><span class="archive-observed-name"><span class="title" translate="no">'+E(m.opponent)+'</span><span class="date">'+(details?ax('리그 · 팀 세부 기록','League · Team stats'):ax('리그 · 결과만 확인','League · Score only'))+'</span></span><span class="score" aria-label="'+E('DOKDO FC '+m.goals+' : '+m.goalsAgainst+' '+m.opponent)+'">'+m.goals+' : '+m.goalsAgainst+'<span class="match-chevron" aria-hidden="true">⌄</span></span></summary><div class="archive-observed-detail">'+rows+ax('선수별 기록과 정확한 경기 시각은 이 목록에 반영되지 않았습니다.','Individual player records and exact kickoff time are not included here.')+' <a href="'+EA_SOURCE+'" target="_blank" rel="noopener noreferrer">'+ax('EA 공식 경기 화면 ↗','Official EA match history ↗')+'</a></div></details>';
}
let archiveKind='all',archiveVisibleCount=archivePageSize,archiveQuery='',archiveResult='all';
function renderArchive(){
 closeMatchReview();
 const indices=archiveRows.filter(x=>(archiveKind==='all'||x.kind===archiveKind)&&(!archiveQuery||x.opponent.toLocaleLowerCase().includes(archiveQuery))&&(archiveResult==='all'||archiveResult===x.result));
 const selected=indices.slice(0,archiveVisibleCount);
 const note=$('archiveSourceNote');
 note.hidden=!eaOfficial;
 if(eaOfficial)note.textContent=ax('점수와 팀 수치는 독도FC : 상대팀 순입니다. EA 화면에서 확인한 최근 경기는 경기 ID가 없어 보관 장부나 통계에는 합산하지 않습니다.','Scores and team stats are DOKDO FC : opponent. Recent EA observations are not added to archive totals because match IDs are unavailable.');
 $('archiveTotal').textContent=ax('('+games.length+'경기 보관)','('+games.length+' archived)');
 $('matchList').innerHTML=selected.length?selected.map(x=>x.observed?observedMatchItem(x.observed,x.details):matchItem(x.m,x.i)).join(''):'<p style="padding:16px;color:#98b5bf">'+ax('조건에 맞는 경기가 없습니다.','No matches meet these filters.')+'</p>';
 $('archiveVisible').textContent=ax('일치하는 기록 '+indices.length+'건 중 '+selected.length+'건 표시','Showing '+selected.length+' of '+indices.length+' entries');
 const more=$('archiveShowAll');more.hidden=selected.length>=indices.length;
 if(!more.hidden)more.textContent=EN()?'Show '+Math.min(20,indices.length-selected.length)+' more matches':'다음 '+Math.min(20,indices.length-selected.length)+'경기 더 보기';
 $('archiveFilters').querySelectorAll('[data-archive-kind]').forEach(btn=>{const on=btn.dataset.archiveKind===archiveKind;btn.classList.toggle('active',on);btn.setAttribute('aria-pressed',String(on))});
}
renderArchive();
$('matchList').addEventListener('click',e=>{const el=e.target.closest('[data-game]');if(!el)return;toggleMatchReview(num(el.dataset.game),el)});
$('profileHistory').addEventListener('click',e=>{const el=e.target.closest('[data-game]');if(!el)return;toggleMatchReview(num(el.dataset.game),el)});
$('archiveFilters').addEventListener('click',e=>{const btn=e.target.closest('[data-archive-kind]');if(!btn)return;archiveKind=btn.dataset.archiveKind;archiveVisibleCount=archivePageSize;renderArchive()});
$('archiveShowAll').addEventListener('click',()=>{archiveVisibleCount+=20;renderArchive()});
$('archiveSearch').addEventListener('input',e=>{archiveQuery=String(e.target.value||'').trim().toLocaleLowerCase();archiveVisibleCount=archivePageSize;renderArchive()});
$('archiveResult').addEventListener('change',e=>{archiveResult=e.target.value;archiveVisibleCount=archivePageSize;renderArchive()});
document.querySelector('.hero-recent-all').addEventListener('click',()=>{archiveKind='all';archiveQuery='';archiveResult='all';$('archiveSearch').value='';$('archiveResult').value='all';archiveVisibleCount=20;renderArchive()});
const opcCurrent=opcObservation&&!leagues.some(m=>Date.parse(m.timestamp)>Date.parse(opcObservation.observedAt)||String(m.verifiedOn||'').slice(0,10)>opcObservation.observedAt.slice(0,10));
const useOPCForm=!eaOfficial&&opcCurrent;
const recent=leagues.slice(0,10),formMatches=eaOfficial?eaOfficial.matches:useOPCForm?opcObservation.recentLeagueMatches:recent,formResult=m=>useOPCForm?m.result:num(m.goals)>num(m.goalsAgainst)?'w':num(m.goals)<num(m.goalsAgainst)?'l':'d',displayRecent=[...formMatches].reverse(),forms=formMatches.map(formResult);const w=forms.filter(x=>x==='w').length,d=forms.filter(x=>x==='d').length,l=forms.length-w-d,points=w*3+d;
for(const id of ['formLine','heroFormLine'])$(id).innerHTML=displayRecent.map(m=>{const x=formResult(m);return '<span class="'+x+'" title="'+E(eaOfficial?m.opponent+' · '+m.goals+':'+m.goalsAgainst:useOPCForm?m.opponent+' · OurProClub · '+m.hoursAgo+'h before observation':date(m.timestamp)+' · '+num(m.goals)+':'+num(m.goalsAgainst))+'">'+x.toUpperCase()+'</span>'}).join('');
$('formSummary').textContent=w+'승 · '+d+'무 · '+l+'패 · 승점 '+points+'점';$('heroFormRecord').textContent=w+'승 · '+d+'무 · '+l+'패';$('heroFormPoints').textContent='승점 '+points;$('formW').style.width=(forms.length?w/forms.length*100:0)+'%';$('formD').style.width=(forms.length?d/forms.length*100:0)+'%';$('formL').style.width=(forms.length?l/forms.length*100:0)+'%';

if(eaOfficial){
 const note=document.querySelector('.division-form>small');
 if(note)note.innerHTML=ax('과거 → 최신 · EA 공식 경기 화면','Oldest → newest · Official EA match history')+' · '+E(date(eaOfficial.observedAt));
 const teamNote=$('teamOfficialFormNote');
 if(teamNote)teamNote.innerHTML='<a href="'+EA_SOURCE+'" target="_blank" rel="noopener noreferrer">'+ax('EA 공식 최근 리그 10경기','Last 10 league results on EA')+'</a> · '+ax('득점 ','GF ')+SUM(eaOfficial.matches,'goals')+' · '+ax('실점 ','GA ')+SUM(eaOfficial.matches,'goalsAgainst');
 new MutationObserver(renderArchive).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
}
if(useOPCForm){
 const note=document.querySelector('.division-form>small');
 if(note)note.innerHTML='과거 → 최신 · <a href="https://ourproclub.app/" target="_blank" rel="noopener noreferrer">OurProClub</a> · '+E(date(opcObservation.observedAt))+' 확인';
 $('formSummary').textContent+=' · OurProClub '+date(opcObservation.observedAt);
}
if(opcObservation){
 const section=$('players'),rows=opcObservation.topPlayers;
 if(section&&rows&&Array.isArray(rows.passes)&&Array.isArray(rows.tackles)){
  const details=document.createElement('details');details.className='panel';details.style.cssText='margin:10px 0;padding:12px 16px;font-size:13px';
  const group=(title,list)=>'<p style="margin:8px 0"><strong>'+E(title)+'</strong><br>'+list.filter(r=>Array.isArray(r)&&typeof r[0]==='string'&&r.slice(1).every(Number.isFinite)).map(r=>E(r[0])+' · '+E(r[1].toLocaleString())+' / '+E(r[2].toLocaleString())+' ('+E(r[3])+'%)').join('<br>')+'</p>';
  const render=()=>{details.innerHTML='<summary style="cursor:pointer">OurProClub · '+(EN()?'Supplementary player statistics':'선수 보조 통계')+' · '+E(date(opcObservation.observedAt))+'</summary><p style="margin:8px 0;opacity:.75">'+(EN()?'Top three only; definitions may differ from archived EA totals. Do not combine.':'항목별 상위 3명 · EA 누적 기록과 집계 기준이 다를 수 있어 별도 표시합니다.')+'</p>'+group(EN()?'Passes completed / attempted':'패스 성공 / 시도',rows.passes)+group(EN()?'Tackles / attempts':'태클 성공 / 시도',rows.tackles)+'<a href="https://ourproclub.app/" target="_blank" rel="noopener noreferrer">Source: OurProClub</a>'};
  render();const title=section.querySelector('.section-title');if(title)title.after(details);
 }
}

/* Rolling form: last ten five-league-match windows (oldest -> newest).
   Use real saved EA scores, not made-up rating or division history. */
function renderDivisionTrend(){
 const chart=$('divisionTrendChart'),caption=$('divisionTrendCaption'),value=$('divisionTrendValue'),delta=$('divisionTrendDelta');
 if(!chart||!caption||!value||!delta)return;
 const valid=(eaOfficial?[...eaOfficial.matches]:leagues.filter(m=>m.timestamp&&!Number.isNaN(new Date(m.timestamp).getTime())&&m.goals!==null&&m.goals!==undefined&&m.goalsAgainst!==null&&m.goalsAgainst!==undefined&&Number.isFinite(Number(m.goals))&&Number.isFinite(Number(m.goalsAgainst))).slice(0,14)).reverse();
 const pointLabel=p=>eaOfficial?p.opponent:date(p.at);
 const trend=[];
 for(let i=4;i<valid.length;i++){
  const five=valid.slice(i-4,i+1),wins=five.filter(m=>Number(m.goals)>Number(m.goalsAgainst)).length,draws=five.filter(m=>Number(m.goals)===Number(m.goalsAgainst)).length,losses=5-wins-draws;
  trend.push({at:valid[i].timestamp,opponent:valid[i].opponent,wins,draws,losses,average:(wins*3+draws)/5});
 }
 if(trend.length<2){
  chart.innerHTML='<text x="140" y="54" text-anchor="middle" fill="#b4cbcd" font-size="12">추세 데이터 수집 중</text><text x="140" y="71" text-anchor="middle" fill="#8ea7ae" font-size="10">리그 결과 6경기 이상 필요</text>';
  value.textContent=trend.length?trend[0].average.toFixed(2)+'점':'—';
  delta.textContent='';
  caption.textContent='최근 5경기 평균 승점 · 보관된 리그 경기 기준';
  return;
 }
 const plot=trend.map((p,i)=>({...p,x:+(12+256*i/(trend.length-1)).toFixed(2),y:+(94-p.average*76/3).toFixed(2)}));
 const coords=plot.map(p=>p.x+','+p.y).join(' ');
 const area='M '+plot[0].x+' 94 L '+plot.map(p=>p.x+' '+p.y).join(' L ')+' L '+plot[plot.length-1].x+' 94 Z';
 const lines=[0,1.5,3].map(n=>'<line x1="9" y1="'+(94-n*76/3)+'" x2="271" y2="'+(94-n*76/3)+'" stroke="#a5c5c5" stroke-opacity=".19" stroke-dasharray="3 5"/>').join('');
 const dots=plot.map((p,i)=>{
  const label=pointLabel(p)+' · '+ax('최근 5경기 평균 승점 ','5-match average points ')+p.average.toFixed(2);
  return '<g class="division-trend-point" data-trend-index="'+i+'" role="button" tabindex="0" aria-label="'+E(label)+'"><circle class="trend-hit" cx="'+p.x+'" cy="'+p.y+'" r="12"/><circle class="trend-dot" cx="'+p.x+'" cy="'+p.y+'" r="4"/><title>'+E(label)+'</title></g>';
 }).join('');
 chart.innerHTML='<title>'+ax('리그 5경기 이동평균 승점','Rolling 5-match league points')+'</title>'+lines+'<path d="'+area+'" fill="#c7f459" fill-opacity=".11"/><polyline points="'+coords+'" fill="none" stroke="#bcec63" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>'+dots+'<text x="9" y="110" font-size="9" fill="#a6bbbd">과거</text><text x="271" y="110" text-anchor="end" font-size="9" fill="#a6bbbd">최근</text>';
 let pinned=null;
 function inspect(index){
  const p=plot[index]||plot[plot.length-1];
  value.textContent=p.average.toFixed(2)+'점';
  const previous=plot[index-1],movement=previous?Math.round((p.average-previous.average)*100)/100:null;
  delta.classList.remove('is-up','is-down','is-flat');
  if(movement===null)delta.textContent='이전 구간 없음';
  else{delta.textContent=(movement>0?'▲ +':movement<0?'▼ −':'→ ')+Math.abs(movement).toFixed(2);delta.classList.add(movement>0?'is-up':movement<0?'is-down':'is-flat')}
  caption.textContent=(eaOfficial?ax('EA 공식 · ','Official EA · '):pointLabel(p)+' · ')+ax(p.wins+'승 '+p.draws+'무 '+p.losses+'패 · 5경기 평균',p.wins+'W '+p.draws+'D '+p.losses+'L · 5-match average');
  chart.querySelectorAll('.division-trend-point').forEach((node,i)=>node.classList.toggle('is-selected',i===index));
 }
 const original=()=>inspect(pinned===null?plot.length-1:pinned);
 chart.addEventListener('pointerover',event=>{const dot=event.target.closest('.division-trend-point');if(dot)inspect(Number(dot.dataset.trendIndex))});
 chart.addEventListener('pointerleave',original);
 chart.addEventListener('focusin',event=>{const dot=event.target.closest('.division-trend-point');if(dot)inspect(Number(dot.dataset.trendIndex))});
 chart.addEventListener('focusout',original);
 chart.addEventListener('click',event=>{const dot=event.target.closest('.division-trend-point');if(dot){pinned=Number(dot.dataset.trendIndex);inspect(pinned)}});
 chart.addEventListener('keydown',event=>{const dot=event.target.closest('.division-trend-point');if(dot&&(event.key==='Enter'||event.key===' ')){event.preventDefault();pinned=Number(dot.dataset.trendIndex);inspect(pinned)}});
 original();
}
renderDivisionTrend();


/* Compare non-overlapping sets of saved league games; do not infer season totals. */
function renderPeriodComparison(){
 const target=$('teamPeriodBody');if(!target)return;
 const valid=leagues.filter(m=>m.timestamp&&!Number.isNaN(new Date(m.timestamp).getTime())&&m.goals!==null&&m.goals!==undefined&&m.goalsAgainst!==null&&m.goalsAgainst!==undefined&&Number.isFinite(Number(m.goals))&&Number.isFinite(Number(m.goalsAgainst)));
 if(valid.length<20){target.innerHTML='<p class="compare-period-note">최근 10경기와 이전 10경기를 비교하려면 보관된 리그 결과 20경기가 필요합니다. 현재 '+valid.length+'경기 확인 · 기록이 누적되면 자동 표시합니다.</p>';return}
 const calc=a=>{const wins=a.filter(m=>Number(m.goals)>Number(m.goalsAgainst)).length,draws=a.filter(m=>Number(m.goals)===Number(m.goalsAgainst)).length;
  return {wins,draws,losses:a.length-wins-draws,points:wins*3+draws,for:a.reduce((n,m)=>n+Number(m.goals),0),against:a.reduce((n,m)=>n+Number(m.goalsAgainst),0)}};
 const recent=calc(valid.slice(0,10)),prior=calc(valid.slice(10,20));
 const card=(label,r)=>'<div class="compare-period-card"><strong>'+label+'</strong><span class="compare-period-points">'+(r.points/10).toFixed(2)+'<small style="display:inline">'+(EN()?' pts/game':'점/경기')+'</small></span><small>'+(EN()?(r.wins+'W · '+r.draws+'D · '+r.losses+'L'):(r.wins+'승 · '+r.draws+'무 · '+r.losses+'패'))+'</small><small>'+(EN()?('GF '+r.for+' · GA '+r.against+' · GD '):('득점 '+r.for+' · 실점 '+r.against+' · 득실차 '))+(r.for-r.against>0?'+':'')+(r.for-r.against)+'</small></div>';
 const dp=(recent.points-prior.points)/10;
 target.innerHTML='<div class="compare-period-grid">'+card(ax('보관 최신 10경기','Latest 10 archived'),recent)+card(ax('보관 이전 10경기','Previous 10 archived'),prior)+'</div>'+(V?V.pairs([[ax('경기당 승점','Points/game'),recent.points/10,prior.points/10],[ax('경기당 득점','Goals/game'),recent.for/10,prior.for/10],[ax('경기당 실점','Against/game'),recent.against/10,prior.against/10]]):'')+
 '<div class="compare-difference">'+(EN()?'Avg. points per game vs previous 10: ':'이전 10경기 대비 경기당 평균 승점 ')+'<b>'+(dp>0?'▲ +':dp<0?'▼ −':'→ ')+Math.abs(dp).toFixed(2)+(EN()?' pts':'점')+'</b> · '+(EN()?'Goal difference change ':'득실차 변화 ')+((recent.for-recent.against)-(prior.for-prior.against)>0?'+':'')+((recent.for-recent.against)-(prior.for-prior.against))+'</div>'+
 '<div class="compare-period-note">'+(EN()?'Latest 20 archived league matches only · no friendlies, playoffs or season totals.':'보관 리그 20경기만 비교합니다. 위 EA 공식 최근 결과와 합산하지 않습니다.')+'</div>';
}
renderPeriodComparison();
if(V){const node=document.createElement('div');node.id='dfcAdvancedTeam';node.innerHTML=V.latestSessions(V.matches(data,Number.MAX_SAFE_INTEGER))+V.advancedPanel(V.advancedRows(data),ax('전체 보관 경기','All recorded matches'));$('teamPeriodCompare')?.after(node)}

/* Rating changes are shown only when the collector supplied a verified archived baseline. */
const ratingSummary=(raw,trend)=>{
 const current=raw!==null&&raw!==undefined&&raw!==''&&Number.isFinite(Number(raw))?Number(raw):null;
 if(current===null)return {current:null,delta:null,mode:'missing',period:'',baseline:null,baselineAt:null};
 const base=trend?.baseline,change=trend?.delta,when=trend?.baselineAt;
 const valid=trend&&['previous','7d'].includes(trend.period)&&
  base!==null&&base!==undefined&&base!==''&&Number.isFinite(Number(base))&&
  change!==null&&change!==undefined&&Number.isFinite(Number(change))&&
  Number(trend.current)===current&&Number(change)===current-Number(base)&&
  when&&!Number.isNaN(new Date(when).getTime());
 if(!valid)return {current,delta:null,mode:'missing',period:'',baseline:null,baselineAt:null};
 const delta=Number(change);
 return {current,delta,mode:delta>0?'up':delta<0?'down':'flat',
  period:trend.period==='7d'?'7일 전 대비':'직전 변동 대비',
  baseline:Number(base),baselineAt:when};
};
const division=n=>Number.isInteger(Number(n))&&Number(n)>=1&&Number(n)<=6?(Number(n)===1?'엘리트':(Number(n)-1)+'부'):'확인 중',league=data.league||{},overall=data.overall||{};
const dv=division(league.currentDivision);document.querySelector('.division-digit').innerHTML=E(dv.replace('부',''))+(dv.endsWith('부')?'<span>부</span>':'');document.querySelector('.division-showcase').setAttribute('aria-label','현재 '+dv+' 리그');
document.querySelector('.division-subline').innerHTML='<span class="best-division"><b>시즌 최고</b> '+E(division(league.bestDivision))+' 리그</span><span class="season-wdl"><b>리그 전적</b><span>승 <strong>'+num(league.wins)+'</strong></span><i>·</i><span>무 <strong>'+num(league.ties)+'</strong></span><i>·</i><span>패 <strong>'+num(league.losses)+'</strong></span></span>';
document.querySelector('.hero-chips').innerHTML='<span class="chip"><b>CLUB ID</b> '+E(overall.clubId||league.clubId||'331042')+'</span><span class="chip"><b>DIVISION</b> '+E(fcclubSnapshot?ax('FCClub.gg 수동 확인','FCClub.gg manual snapshot'):data.aggregateProvenance?.division?.source?.startsWith('Pro Clubs Tracker')?ax('PCT 수동 확인','PCT manual snapshot'):ax('EA 수집 기준','EA collected'))+'</span><span class="chip"><b>갱신</b> '+E(fullDate(data.sync?.lastSuccess))+'</span>'+(data.manualMemberObservation?.asOf?'<span class="chip" translate="no"><b>'+ax('선수 수동 갱신','Player snapshot')+'</b> '+E(fullDate(data.manualMemberObservation.asOf))+'</span>':'');
const metrics=document.querySelectorAll('.metric-strip .metric');if(metrics.length>=3){metrics[0].querySelector('b').textContent=num(overall.gamesPlayed)+'G';const wdlCells=metrics[1].querySelectorAll('.wdl-values strong');if(wdlCells.length===3){[overall.wins,overall.ties,overall.losses].forEach((n,i)=>wdlCells[i].textContent=num(n));}else{const wdlOld=metrics[1].querySelector('b');if(wdlOld)wdlOld.textContent=[overall.wins,overall.ties,overall.losses].map(num).join(' / ');}metrics[1].querySelector('.wdl-rate').textContent=(EN()?'Win Rate ':'승률 ')+(num(overall.gamesPlayed)?(num(overall.wins)/num(overall.gamesPlayed)*100).toFixed(1):'0')+'%';metrics[2].querySelector('b').textContent=num(overall.goals);metrics[2].querySelector('small').textContent=EN()?('Conceded '+num(overall.goalsAgainst)+' · EA Total'):('실점 '+num(overall.goalsAgainst)+' · EA 누적');if(metrics[3])metrics[3].querySelector('b').textContent=overall.skillRating==null?'—':Number(overall.skillRating).toLocaleString('ko-KR')}
if(fcclubSnapshot&&!eaOfficial&&metrics.length>=3){
 const x=fcclubSnapshot;
 metrics[0].querySelector('h3').textContent=ax('FCClub.gg 누적 경기','FCClub.gg total games');
 metrics[0].querySelector('b').textContent=x.games+'G';
 metrics[0].querySelector('small').textContent=ax('경기당 승점 ','Points/game ')+x.pointsPerGame+' · FCClub.gg';
 metrics[1].querySelector('.wdl-rate').textContent=ax('기존 EA 전적 · 승률 ','Saved EA record · Win rate ')+(num(overall.gamesPlayed)?(num(overall.wins)/num(overall.gamesPlayed)*100).toFixed(1):'0')+'%';
 metrics[2].querySelector('small').textContent=ax('기존 EA 실점 ','Saved EA conceded ')+num(overall.goalsAgainst)+' · FCClub.gg '+ax('골득실 ','GD ')+x.goalDifference;
 document.querySelector('.season-wdl b').textContent=ax('기존 리그 전적','Saved league record');
 const chip=document.createElement('span');chip.className='chip';chip.textContent='FCClub.gg · '+fullDate(x.observedAt);document.querySelector('.hero-chips').append(chip);
}
const eaOverallObservedAt=eaOfficial&&Date.parse(eaOfficial.overallObservedAt||'')>=Date.parse(eaOfficial.observedAt)&&Date.parse(eaOfficial.overallObservedAt)<=Date.now()?eaOfficial.overallObservedAt:eaOfficial?.observedAt;
if(eaOfficial&&metrics.length>=3){
 const {wins,ties,losses,skillRating,goals,goalsAgainst,leagueGames,playoffGames}=eaOfficial.overall, games=wins+ties+losses;
 metrics[0].querySelector('h3').textContent=ax('EA 누적 경기','EA total games');
 metrics[0].querySelector('b').textContent=games+'G';
 metrics[0].querySelector('small').textContent=Number.isInteger(leagueGames)&&Number.isInteger(playoffGames)&&leagueGames+playoffGames===games?ax('리그 '+leagueGames+' · 플레이오프 '+playoffGames,'League '+leagueGames+' · Playoffs '+playoffGames):ax('EA 공식 화면 수동 확인','Official EA snapshot');
 const cells=metrics[1].querySelectorAll('.wdl-values strong');
 if(cells.length===3)[wins,ties,losses].forEach((value,i)=>cells[i].textContent=value);
 else {const b=metrics[1].querySelector('b');if(b)b.textContent=[wins,ties,losses].join(' / ');}
 metrics[1].querySelector('.wdl-rate').textContent=ax('EA 공식 화면 · 승률 ','Official EA · win rate ')+(wins/games*100).toFixed(1)+'%';
 if([goals,goalsAgainst].every(n=>Number.isInteger(n)&&n>=0)){metrics[2].querySelector('b').textContent=goals;metrics[2].querySelector('small').textContent=ax('실점 ','Conceded ')+goalsAgainst+ax(' · EA 공식 누적',' · Official EA total');}
 else metrics[2].querySelector('small').textContent=ax('기존 EA 보관 수치 · 실점 ','Saved EA totals · conceded ')+num(overall.goalsAgainst);
 if(metrics[3])metrics[3].querySelector('b').textContent=skillRating.toLocaleString('ko-KR');
 const chip=document.createElement('span');chip.className='chip';chip.textContent=ax('EA 팀 누적 확인 · ','EA club totals checked · ')+fullDate(eaOverallObservedAt);document.querySelector('.hero-chips').append(chip);
}
const clubRating=ratingSummary(eaOfficial?eaOfficial.overall.skillRating:fcclubSnapshot?fcclubSnapshot.skillRating:overall.skillRating,eaOfficial||fcclubSnapshot?null:data.ratingTrend);
$('clubRatingValue').textContent=clubRating.current===null?'—':clubRating.current.toLocaleString('ko-KR');
const ratingTrendNode=$('clubRatingTrend');
ratingTrendNode.classList.remove('is-up','is-down','is-flat','is-missing');
ratingTrendNode.classList.add('is-'+clubRating.mode);
if(clubRating.delta===null){
 $('clubRatingDelta').textContent='—';
 $('clubRatingPeriod').textContent='점수 변화 기록 수집 중';
 $('clubRatingReference').textContent='저장된 비교 수치가 확보되면 자동 표시됩니다.';
}else{
 const delta=clubRating.delta;
 $('clubRatingDelta').textContent=(delta>0?'▲ +':delta<0?'▼ −':'→ ')+Math.abs(delta).toLocaleString('ko-KR')+'점';
 $('clubRatingPeriod').textContent=clubRating.period;
 $('clubRatingReference').textContent='기준 '+date(clubRating.baselineAt)+' · '+clubRating.baseline.toLocaleString('ko-KR')+'점';
}

if(eaOfficial){
 $('clubRatingPeriod').textContent=ax('EA 공식 화면','Official EA');
 $('clubRatingReference').textContent=ax('수동 확인 ','Manual observation ')+fullDate(eaOverallObservedAt);
}else if(fcclubSnapshot){
 $('clubRatingPeriod').textContent='FCClub.gg';
 $('clubRatingReference').textContent=ax('수동 확인 ','Manual observation ')+fullDate(fcclubSnapshot.observedAt);
}
if(!eaOfficial&&!fcclubSnapshot&&overall.worldRank && overall.rankedClubs){
 $('clubRatingPeriod').textContent+=(EN()?' · World rank ':' · 세계 순위 ')+overall.worldRank.toLocaleString()+' / '+overall.rankedClubs.toLocaleString();
}
const stars=document.querySelectorAll('.star-grid .star');['goals','assists','mvp','interceptions','goalkeepers'].forEach((k,i)=>{if(!stars[i])return;const x=boards[k].rows[0];stars[i].querySelector('.hero-number').textContent=x?x[1]:'—';stars[i].querySelector('.person').textContent=x?x[0]:'기록 없음';if(i===3)stars[i].querySelector('.detail').textContent=EN()?'Archived DF Matches · Interceptions':'보관 DF 출전 경기 · 인터셉트'});
/* Match reviews are collapsed by default. */
const initialRival=recentRivalGroups.keys().next().value||rivals[0]?.key;
if(initialRival)h2h(initialRival);
new MutationObserver(()=>{const selected=$('rivalSelect').value;renderRivalOptions();if(selected||initialRival)h2h(selected||initialRival);}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
leader('goals');
const cards=document.querySelector('.cards-board');if(cards)cards.innerHTML=boards.cards.rows.slice(0,3).map(x=>'<div class="card-row"><div><div class="name">'+E(x[0])+'</div><div class="sub">보관된 경기 카드 기록</div></div><div class="card-count">'+E(x[2])+'</div></div>').join('')+'<div class="notice-ribbon"><b>집계 기준</b> · 보관 경기 카드만 표시 · 시즌 누적과 혼합하지 않음</div>';
document.querySelector('.data-disclaimer').innerHTML=EN()
 ? '<strong>DOKDO FC match records</strong> '+(dv==='엘리트'?'Elite Division':dv.endsWith('부')?'Division '+E(dv.replace('부','')):'Division unverified')+' · Season player totals and archived defensive and head-to-head records. Only '+matches.length+' saved matches are used for head-to-head. Player-based passing and tackling stats may differ from full-team totals. Possession is unavailable. <button class="method-btn" type="button" id="methodBtn">Data Definitions</button> · <a href="./legacy.html#matches">Full Match Archive</a> · <a href="./legacy.html#board">Community Board</a>'
 : '<strong>독도FC 경기 기록</strong> 현재 '+E(dv)+' 리그, 선수 시즌 누적과 보관 경기 수비·상대전적을 집계합니다. 보관된 '+matches.length+'경기만 상대전적에 반영되며, 패스·태클 비교는 수집된 선수 기록이므로 팀 전체 공식 수치와 다를 수 있습니다. 볼 점유율은 원본이 없어 표시하지 않습니다. <button class="method-btn" type="button" id="methodBtn">데이터 표시 기준</button> · <a href="./legacy.html#matches">전체 경기 아카이브</a> · <a href="./legacy.html#board">게시판</a>';
document.querySelector('.h2h-foot').textContent=EN()?'Archive totals use match and opponent IDs. EA recent results are shown separately and not added to archive totals.':'기존 누적은 상대팀 ID와 경기 ID 기준입니다. EA 최근 상대전적은 따로 표시하며 기존 누적에 합산하지 않습니다.';

document.querySelector('.microtop .shell span:last-child').textContent='FC27 · TEAM DASHBOARD';
document.querySelector('.live').textContent=ax('클럽 기록','Club records');
/* Archived match and board links live in Team Trends tools; primary navigation stays at five items. */

const nav=document.querySelector('.nav');
nav.addEventListener('click',e=>{
 const link=e.target.closest('a[href^="#"]');
 if(!link)return;
 const target=document.querySelector(link.getAttribute('href'));
 if(target&&target.tagName==='DETAILS')target.open=true;
 if(target?.id==='more')$('moreDetails').open=true;
 nav.querySelectorAll('a[href^="#"]').forEach(a=>a.classList.toggle('selected',a===link));
});
const backButton=$('backToTop');
const syncBackButton=()=>{backButton.hidden=window.scrollY<460};
window.addEventListener('scroll',syncBackButton,{passive:true});syncBackButton();
backButton.addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));

const modal=$('methodModal');$('methodBtn').addEventListener('click',()=>modal.showModal());$('methodClose').addEventListener('click',()=>modal.close());modal.addEventListener('click',e=>{if(e.target===modal)modal.close()});

/* Small server heartbeat: check the published archive, not EA's live server.
   Never suggest this button initiates an EA collector run. */
const healthDot=$('syncHealthDot'),healthText=$('syncHealthText'),refreshButton=$('syncRefreshNow'),
      syncFeedback=$('syncCheckFeedback'),updateBanner=$('syncBanner');
const bannerText=$('syncBannerText'),applyButton=$('syncApplyUpdate');
let lastActivity=Date.now(),knownRevision=data.sync?.revision||null,checking=false;
for(const event of ['pointerdown','keydown'])
 document.addEventListener(event,()=>{lastActivity=Date.now()},{passive:true});
function showCheckFeedback(message,state){
 syncFeedback.hidden=false;
 syncFeedback.textContent=message;
 syncFeedback.dataset.state=state||'info';
}
function renderHealth(status){
 const blocked=Boolean(status?.collectionPaused)||Object.values(status?.sources||{}).some(v=>/\b403\b/.test(String(v?.error||'')));
 const last=data.sync?.lastSuccess;
 const stamp=last?date(last):'—';
 const rights=document.querySelector('.rights-hold span');
 if(rights)rights.innerHTML='<b>'+ax('비공식 팀 기록','Unofficial club records')+'</b> · '+ax('EA 데이터 이용 허가 미확인','EA data permission unconfirmed')+' · '+(blocked?ax('EA 직접 자동 수집 중단','Direct EA collection suspended'):ax('자동 수집 상태 별도 확인 필요','Collection status requires verification'));
 healthDot.className='sync-health-dot'+(blocked?' is-warn':'');
 healthText.textContent=ax('보관 기록 · EA 마지막 수집 ','Archived records · last EA collection ')+stamp;
 if(blocked)healthText.title=ax('EA 접근 제한 · 자동 수집 중단','EA access restricted · automatic collection suspended');
 else healthText.title=ax('저장된 기록의 수집 시각이며 실시간 연결을 의미하지 않습니다.','Archive collection time, not a live connection.');
}
renderHealth(data.sync||{});
async function checkFreshness({manual=false}={}){
 if(checking){
  if(manual)showCheckFeedback('이미 확인 중입니다. 저장된 기록을 조회하고 있습니다.','info');
  return;
 }
 checking=true;
 if(manual){
  refreshButton.disabled=true;
  refreshButton.textContent='확인 중…';
  showCheckFeedback('GitHub에 저장된 새 기록을 확인하고 있습니다.','info');
 }
 try{
  const status=await fetchArchiveJSON('./data/status.json?v='+Date.now(),8000);
  if(!status||Number(status.clubId)!==331042||!status.revision)throw Error('status invalid');
  renderHealth(status);
  if(!knownRevision){
   knownRevision=status.revision;
   if(manual)showCheckFeedback('저장된 기록을 확인했습니다.','ok');
   return;
  }
  if(knownRevision!==status.revision){
   const inUse=manual||(!document.hidden&&(Date.now()-lastActivity<60000||!matchReview.hidden||$('playerDetails').open));
   if(!inUse&&!document.hidden){
     let mayReload=false;
     try{const key='dokdo-archive-reload';if(sessionStorage.getItem(key)!==status.revision){sessionStorage.setItem(key,status.revision);mayReload=true}}catch(error){console.warn('Archive reload guard unavailable',error)}
     if(mayReload){window.location.reload();return}
    }
   bannerText.textContent='새로운 리그·경기·선수 기록이 저장되었습니다.';
   updateBanner.hidden=false;
   if(manual)showCheckFeedback('새 저장 기록이 있습니다. 아래의 ‘새 기록 적용’을 누르면 반영됩니다.','ok');
  }else{
   try{sessionStorage.removeItem('dokdo-archive-reload')}catch(error){}
   updateBanner.hidden=true;
   if(manual)showCheckFeedback('새로 저장된 기록이 없습니다.','ok');
  }
 }catch(err){
  healthText.textContent=ax('저장소 상태 확인 실패 · 화면의 마지막 수집 성공 ','Archive status unavailable · displayed last success ')+(data.sync?.lastSuccess?date(data.sync.lastSuccess):'—');
  healthDot.className='sync-health-dot is-warn';
  if(manual)showCheckFeedback('확인 실패 · 저장된 데이터에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.','error');
  console.warn('DOKDO FC archive status check failed:',err);
 }finally{
  checking=false;
  if(manual){
   refreshButton.disabled=false;
   refreshButton.textContent='새 기록 확인';
  }
 }
}
refreshButton.addEventListener('click',()=>checkFreshness({manual:true}));
applyButton.addEventListener('click',()=>window.location.reload());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkFreshness()});
window.setInterval(()=>{if(!document.hidden)checkFreshness()},5*60*1000);
checkFreshness();

if(eaOfficial)data.eaRecentLeagueScores=eaOfficial.matches;
window.__dokdoData=data;document.dispatchEvent(new Event('dokdo:ready'));
})().catch(error=>{
 console.error('DOKDO FC rendering failed:',error);
 const en=document.documentElement.lang==='en',message=en?'Display failed. Reload to retry.':'화면 표시 오류 · 새로고침 후 다시 시도해 주세요.';
 for(const id of ['heroRecentMatches','divisionTrendCaption','teamPeriodBody','syncHealthText','homeLeaderGrid','rosterVisible']){const el=document.getElementById(id);if(el&&(/불러오는 중|확인 중|Loading|checking/i.test(el.textContent)))el.textContent=message}
 const node=document.getElementById('syncHealthText');if(node){node.textContent=message;node.title=String(error)}
 const chart=document.getElementById('divisionTrendChart');if(chart&&/불러오는 중|Loading/.test(chart.textContent)){const label=chart.querySelector('text');if(label)label.textContent=en?'Display error':'표시 오류'}
});
