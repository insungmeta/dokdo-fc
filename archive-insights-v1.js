/* DOKDO FC / archive-only performance insights. No external requests. */
(function(root){
'use strict';
const val=v=>typeof v==='number'||(typeof v==='string'&&v.trim()!=='')?Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null:null;
const pid=p=>val(p?.playerId)>0?String(p.playerId):null;
const playerName=p=>String(p?.name||p?.playerName||'').trim();
const real=p=>pid(p)&&playerName(p)&&!/^(AI|CPU|COM|BOT|VIRTUAL PRO AI)$/i.test(playerName(p))&&playerName(p)!==pid(p);
const stamp=v=>typeof v==='number'||typeof v==='string'&&/^\d+$/.test(v)?Number(v)>1e12?Number(v):Number(v)*1000:typeof v==='string'?Date.parse(v):NaN;
const result=m=>Number(m.goals)>Number(m.goalsAgainst)?'W':Number(m.goals)<Number(m.goalsAgainst)?'L':'D';
function select(data,kind='all',limit=20){
 const seen=new Set();
 return (data.matches||[]).filter(m=>m.matchId&&['leagueMatch','playoffMatch','friendlyMatch'].includes(m.matchType)&&(kind==='all'||m.matchType===kind)&&Number.isFinite(stamp(m.timestamp))&&stamp(m.timestamp)>0&&val(m.goals)!==null&&val(m.goalsAgainst)!==null&&m.dnf!==true&&m.dnf!==1&&m.dnf!=='1'&&m.dnf!=='true').sort((a,b)=>stamp(b.timestamp)-stamp(a.timestamp)).filter(m=>{const k=String(m.matchId);if(seen.has(k))return false;seen.add(k);return true}).slice(0,limit);
}
function summarize(ms){
 const n=ms.length,w=ms.filter(m=>result(m)==='W').length,d=ms.filter(m=>result(m)==='D').length,l=n-w-d;
 return {n,w,d,l,gf:ms.reduce((s,m)=>s+Number(m.goals),0),ga:ms.reduce((s,m)=>s+Number(m.goalsAgainst),0),cs:ms.filter(m=>Number(m.goalsAgainst)===0).length,form:ms.map(result)};
}
function roster(ms){
 const map=new Map();
 for(const m of ms){const seen=new Set();for(const p of m.players||[]){if(!real(p)||seen.has(pid(p)))continue;seen.add(pid(p));
 const id=pid(p),a=map.get(id)||{id,name:playerName(p),rows:[]};a.rows.push(p);map.set(id,a)}}
 return [...map.values()].sort((a,b)=>b.rows.length-a.rows.length||a.name.localeCompare(b.name));
}
const field=(p,keys)=>{for(const k of keys){const v=val(p[k]);if(v!==null)return v}return null};
function average(ps,keys,rating=false){
 const values=ps.map(p=>field(p,keys)).filter(v=>v!==null&&(!rating||(v>0&&v<=10)));
 return {value:values.length?values.reduce((a,b)=>a+b,0)/values.length:null,n:values.length};
}
function ratio(ps,as,bs){
 let a=0,b=0,n=0;
 for(const p of ps){const x=field(p,as),y=field(p,bs);if(x===null||y===null||y<=0||x>y)continue;a+=x;b+=y;n++}
 return {value:b?100*a/b:null,n};
}
function metrics(p){const ps=p.rows;
 return [{value:ps.length,n:ps.length},average(ps,['goals']),average(ps,['assists']),average(ps,['rating'],true),ratio(ps,['passesMade','passesCompleted'],['passAttempts']),ratio(ps,['tacklesMade','tacklesWon'],['tackleAttempts']),average(ps,['interceptions']),average(ps,['shots'])];
}
function together(ms,a,b){
 const eligible=ms.filter(m=>Array.isArray(m.players)&&m.players.some(real));
 const yes=eligible.filter(m=>{const ids=new Set(m.players.filter(real).map(pid));return ids.has(a)&&ids.has(b)});
 return summarize(yes);
}
const api={select,summarize,roster,metrics,together};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof document==='undefined')return;
function init(){
 const data=root.__dokdoData,box=document.getElementById('dfcInsights');if(!data||!box||box.dataset.loaded)return;
 box.dataset.loaded='1';box.hidden=false;
 const en=new URLSearchParams(location.search).get('lang')==='en',tr=(ko,eng)=>en?eng:ko;
 const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=(v,d=1)=>v===null?'—':Number(v).toFixed(d);
 box.innerHTML='<div class="panel-head"><div><small>PERFORMANCE LAB / ARCHIVE</small><h3>'+tr('경기·선수 분석','Match & player insights')+'</h3></div><span class="minor">'+tr('보관 기록 기준','Archived matches only')+'</span></div><div class="dfci-filters"><label>'+tr('경기 유형','Match type')+'<select id="dfciKind"><option value="all">'+tr('전체','All')+'</option><option value="leagueMatch">'+tr('리그','League')+'</option><option value="playoffMatch">'+tr('플레이오프','Playoffs')+'</option><option value="friendlyMatch">'+tr('친선','Friendly')+'</option></select></label><label>'+tr('최근 경기','Recent matches')+'<select id="dfciLimit"><option>10</option><option selected>20</option><option>50</option><option value="10000">'+tr('전체','All')+'</option></select></label></div><div id="dfciTeam"></div><h4>'+tr('선수 비교','Player comparison')+'</h4><div class="dfci-filters"><label>'+tr('선수 A','Player A')+'<select id="dfciA"></select></label><label>'+tr('선수 B','Player B')+'<select id="dfciB"></select></label></div><div id="dfciCompare"></div><p class="dfci-note">'+tr('실제 날짜와 점수가 있는 경기만 사용하며 명시적 DNF는 제외합니다. 선수 수치는 유효 값이 있는 기록만 집계합니다. 비교는 역할·상대 강도를 보정하지 않으며, 동반 출전 성적은 인과관계를 의미하지 않습니다.','Only dated matches with valid scores are used; explicit DNF matches are excluded. Player metrics use observed values only. Role and opponent strength are not adjusted; co-appearance results are not causal.')+'</p>';
 const $=id=>document.getElementById(id);let ms=[],rs=[];
 function cards(s){return '<div class="dfci-cards">'+[[tr('분석 경기','Matches'),s.n],[tr('승·무·패','W-D-L'),s.w+'-'+s.d+'-'+s.l],[tr('승률','Win rate'),s.n?fmt(s.w/s.n*100)+'%':'—'],[tr('경기당 득점','Goals/game'),s.n?fmt(s.gf/s.n,2):'—'],[tr('경기당 실점','Against/game'),s.n?fmt(s.ga/s.n,2):'—'],[tr('무실점','Clean sheets'),s.cs]].map(([k,v])=>'<div><small>'+E(k)+'</small><b>'+E(v)+'</b></div>').join('')+'</div>'}
 function compare(){const a=rs.find(p=>p.id===$('dfciA').value),b=rs.find(p=>p.id===$('dfciB').value);if(!a||!b||a.id===b.id){$('dfciCompare').textContent=tr('서로 다른 두 선수를 선택하세요.','Select two different players.');return}
 const am=metrics(a),bm=metrics(b),labels=[tr('보관 출전','Appearances'),tr('경기당 득점','Goals/game'),tr('경기당 도움','Assists/game'),tr('평균 평점','Average rating'),tr('패스 성공률','Pass accuracy'),tr('태클 성공률','Tackle success'),tr('경기당 차단','Interceptions/game'),tr('경기당 슈팅','Shots/game')];
 const cell=(x,i)=>fmt(x.value,i===0?0:i===4||i===5?1:2)+(x.value!==null&&(i===4||i===5)?'%':'')+' <small>('+x.n+')</small>';
 const s=together(ms,a.id,b.id);
 $('dfciCompare').innerHTML='<div class="dfci-table"><table><thead><tr><th>'+tr('항목','Metric')+'</th><th>'+E(a.name)+'</th><th>'+E(b.name)+'</th></tr></thead><tbody>'+labels.map((k,i)=>'<tr><th>'+E(k)+'</th><td>'+cell(am[i],i)+'</td><td>'+cell(bm[i],i)+'</td></tr>').join('')+'</tbody></table></div><p class="dfci-note">'+tr('괄호: 유효 표본 경기 수 · —: 미수집','Parentheses: valid match samples · —: unavailable')+'</p><h4>'+tr('두 선수 동반 출전 성적','Co-appearance record')+'</h4>'+cards(s)}
 function render(){const k=$('dfciKind').value,n=Number($('dfciLimit').value),all=select(data,k,10000);ms=all.slice(0,n);rs=roster(ms);const s=summarize(ms),prev=summarize(all.slice(n,n*2));$('dfciTeam').innerHTML=cards(s)+'<div class="dfci-form" aria-label="'+tr('최근 경기 결과 (왼쪽 최신)','Recent results (newest first)')+'">'+s.form.slice(0,20).map(x=>'<span data-result="'+x+'">'+x+'</span>').join('')+'</div><p class="dfci-note">'+tr('왼쪽이 최신 · 날짜 확인된 경기 ','Newest first · dated matches ')+ms.length+'/'+all.length+(prev.n&&prev.n===s.n?' · '+tr('직전 동일 경기수 승률 ','Previous equal-window win rate ')+fmt(prev.w/prev.n*100)+'%':'')+'</p>';const old=[$('dfciA').value,$('dfciB').value],opts=rs.map(p=>'<option value="'+E(p.id)+'">'+E(p.name)+' · '+p.rows.length+'</option>').join('');for(const [i,id] of ['dfciA','dfciB'].entries()){$(id).innerHTML=opts;if(rs.some(p=>p.id===old[i]))$(id).value=old[i];else if(rs[i])$(id).value=rs[i].id}compare()}
 $('dfciKind').addEventListener('change',render);$('dfciLimit').addEventListener('change',render);$('dfciA').addEventListener('change',compare);$('dfciB').addEventListener('change',compare);render();
}
document.addEventListener('dokdo:ready',init);if(root.__dokdoData)init();
})(typeof window!=='undefined'?window:globalThis);
