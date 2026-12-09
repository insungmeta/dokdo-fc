/* DOKDO FC: original infographic primitives; existing local data only. */
(function(root){
'use strict';
const n=v=>typeof v==='number'||typeof v==='string'&&v.trim()!==''?Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null:null;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const en=()=>typeof location!=='undefined'&&new URLSearchParams(location.search).get('lang')==='en',tr=(a,b)=>en()?b:a;
const show=(x,d=0)=>x===null||x===undefined?'—':Number(x).toFixed(d);
const stamp=v=>typeof v==='number'||typeof v==='string'&&/^\d+$/.test(v)?Number(v)>1e12?Number(v):Number(v)*1000:typeof v==='string'?Date.parse(v):NaN;
const dnf=m=>[true,1,'1','true'].includes(m?.dnf);
function matches(data,limit=10){const seen=new Set();return (data?.matches||[]).filter(m=>m&&m.matchId&&!dnf(m)&&Number.isFinite(stamp(m.timestamp))&&stamp(m.timestamp)>0&&stamp(m.timestamp)<=Date.now()&&n(m.goals)!==null&&n(m.goalsAgainst)!==null).sort((a,b)=>stamp(b.timestamp)-stamp(a.timestamp)).filter(m=>{const k=String(m.matchId);if(seen.has(k))return false;seen.add(k);return true}).slice(0,limit)}
const fmtDate=v=>new Date(stamp(v)).toLocaleDateString(en()?'en-GB':'ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric'});
function goalFlow(ms,{official=false}={}){if(!ms.length)return '';const rows=[...ms].reverse(),max=Math.max(1,...rows.flatMap(m=>[n(m.goals),n(m.goalsAgainst)])),gf=rows.reduce((s,m)=>s+n(m.goals),0),ga=rows.reduce((s,m)=>s+n(m.goalsAgainst),0),w=rows.filter(m=>n(m.goals)>n(m.goalsAgainst)).length,d=rows.filter(m=>n(m.goals)===n(m.goalsAgainst)).length,l=rows.length-w-d;return '<div class="iv-panel iv-flow" translate="no"><div class="iv-head"><div><small>FORM / GOAL FLOW</small><h3>'+tr('최근 경기 폼','Recent form')+'</h3></div><span>'+rows.length+tr('경기',' matches')+'</span></div><div class="iv-form-summary"><div><b>'+w+'</b><small>'+tr('승','W')+'</small></div><div><b>'+d+'</b><small>'+tr('무','D')+'</small></div><div><b>'+l+'</b><small>'+tr('패','L')+'</small></div><div><b>'+(w*3+d)+'</b><small>'+tr('승점','Points')+'</small></div></div>'+wdl(w,d,l)+'<div class="iv-legend"><span><i></i>'+tr('득점','For')+' <b>'+gf+'</b></span><span><i class="iv-blue"></i>'+tr('실점','Against')+' <b>'+ga+'</b></span></div><div class="iv-flow-bars">'+rows.map((m,i)=>{const a=n(m.goals),b=n(m.goalsAgainst),r=a>b?'W':a<b?'L':'D', opponent=String(m.opponent||m.opponentName||''),mark=official?String(i+1):fmtDate(m.timestamp),label=(official?opponent:mark+' · '+opponent)+' · '+a+' : '+b+' '+r;return '<div class="iv-match-col" title="'+esc(label)+'" aria-label="'+esc(label)+'"><div class="iv-columns"><span class="iv-column"><b>'+a+'</b><i style="height:'+a/max*100+'%"></i></span><span class="iv-column iv-away"><b>'+b+'</b><i style="height:'+b/max*100+'%"></i></span></div><span class="iv-result" data-r="'+r+'">'+r+'</span><small>'+esc(mark)+'</small></div>'}).join('')+'</div><p class="iv-foot">'+(official?tr('EA 공식 리그 결과 · 과거 → 최신','Official EA league results · oldest → newest'):tr('보관 리그 결과 · 왼쪽 과거 → 오른쪽 최신','Archived league results · oldest → newest'))+'</p></div>'}
function rateRows(items){return '<div class="iv-rates" translate="no">'+items.map(([label,val])=>{const x=n(val),p=x!==null&&x<=100?x:null;return '<div class="iv-rate"><div><span>'+esc(label)+'</span><b>'+show(p,p!==null&&p%1?1:0)+(p===null?'':'%')+'</b></div><div class="iv-rail'+(p===null?' iv-unknown':'')+'" role="img" aria-label="'+esc(label+': '+(p===null?'—':p+'%'))+'">'+(p===null?'':'<i style="width:'+p+'%"></i>')+'</div></div>'}).join('')+'</div>'}
function pairs(items){return '<div class="iv-pairs" translate="no">'+items.map(([label,a,b])=>{const x=n(a),y=n(b),max=Math.max(1,x??0,y??0);return '<div class="iv-pair"><div class="iv-pair-label"><b>'+show(x,x!==null&&x%1?2:0)+'</b><span>'+esc(label)+'</span><b>'+show(y,y!==null&&y%1?2:0)+'</b></div><div class="iv-pair-bars"><div class="iv-rail'+(x===null?' iv-unknown':'')+'">'+(x===null?'':'<i style="width:'+x/max*100+'%"></i>')+'</div><div class="iv-rail'+(y===null?' iv-unknown':'')+'">'+(y===null?'':'<i style="width:'+y/max*100+'%"></i>')+'</div></div></div>'}).join('')+'</div>'}
function wdl(w,d,l){const a=[n(w),n(d),n(l)];if(a.some(x=>x===null)||!a.reduce((s,x)=>s+x,0))return '';const total=a.reduce((s,x)=>s+x,0);return '<div class="iv-segments" role="img" aria-label="'+esc(a.join(' / '))+'">'+a.map((x,i)=>'<i data-result="'+['W','D','L'][i]+'" style="width:'+100*x/total+'%"></i>').join('')+'</div>'}
function positionMix(rows){const buckets=[['FW','forward'],['MF','midfielder'],['DF','defender'],['GK','goalkeeper'],[tr('미확인','Unknown'),'unknown']].map(([label,k])=>[label,rows.filter(x=>{const pos=String((x.p||x).position||'').toLowerCase();return k==='unknown'?!['forward','midfielder','defender','goalkeeper'].includes(pos):pos===k}).length]);if(!rows.length)return '';return '<div class="iv-position" translate="no"><h4>'+tr('보관 출전 포지션','Archived position distribution')+'</h4><div class="iv-segments">'+buckets.map(([label,count],i)=>'<i data-pos="'+i+'" style="width:'+100*count/rows.length+'%" title="'+esc(label+' '+count)+'"></i>').join('')+'</div><div class="iv-legend">'+buckets.filter(x=>x[1]).map(([label,count])=>'<span>'+esc(label)+' <b>'+count+'</b></span>').join('')+'</div><p class="iv-foot">'+tr('실제 포지션 확인 범위 · 전체 커리어 비중 아님','Recorded positions only · not full-career distribution')+'</p></div>'}
function metric(rows,keys){const xs=rows.map(p=>{for(const k of keys){const x=n(p[k]);if(x!==null)return x}return null});return xs.length&&xs.every(x=>x!==null)?xs.reduce((s,x)=>s+x,0):null}
function passRate(rows){let a=0,b=0;for(const p of rows){const x=metric([p],['passesMade','passesCompleted']),y=n(p.passAttempts);if(x===null||y===null||x>y)return null;a+=x;b+=y}return b>0?100*a/b:null}
function matchPairs(a,b){return [[tr('슈팅','Shots'),metric(a,['shots']),metric(b,['shots'])],[tr('유효슈팅','On target'),metric(a,['shotsOnTarget']),metric(b,['shotsOnTarget'])],[tr('패스 성공','Completed passes'),metric(a,['passesMade','passesCompleted']),metric(b,['passesMade','passesCompleted'])],[tr('태클 성공','Tackles won'),metric(a,['tacklesMade','tacklesWon']),metric(b,['tacklesMade','tacklesWon'])],[tr('인터셉트','Interceptions'),metric(a,['interceptions']),metric(b,['interceptions'])]]}
function profileRates(p){return rateRows([[tr('패스 성공률','Pass accuracy'),p.passSuccessRate],[tr('슈팅 성공률','Shot success'),p.shotSuccessRate],[tr('태클 성공률','Tackle success'),p.tackleSuccessRate],[tr('승률','Win rate'),p.winRate]])}

/* Advanced event counts already preserved in the club archive. Do not interpret
   directional aggregates as tracking coordinates, possession time or pass maps. */
const count=x=>{const y=n(x);return y!==null&&Number.isSafeInteger(y)?y:null};
const groups={direction:['Forward','Sideways','Backward','DirectionUnknown'],length:['Short','Medium','Long','Cross','LengthUnknown']};
function partition(rows,kind){
 const fields=groups[kind];if(!fields)return null;
 const out={ok:0,total:rows.length,completed:fields.map(()=>0),failed:fields.map(()=>0),matches:new Set()};
 for(const entry of rows){const p=entry.p||entry,ok=fields.map(k=>count(p['passesCompleted'+k])),fail=fields.map(k=>count(p['passesFailed'+k])),a=count(p.passesCompleted),b=count(p.passesFailed);
  if([...ok,...fail,a,b].some(x=>x===null)||ok.reduce((s,x)=>s+x,0)!==a||fail.reduce((s,x)=>s+x,0)!==b)continue;
  out.ok++;const mid=entry.m?.matchId||p.matchId;if(mid)out.matches.add(String(mid));for(let i=0;i<fields.length;i++){out.completed[i]+=ok[i];out.failed[i]+=fail[i]}
 }
 return {...out,matches:out.matches.size};
}
function zoneCounts(rows){const zones=['DefensiveThird','MiddleThird','AttackingThird'],out={ok:0,total:rows.length,won:[0,0,0],lost:[0,0,0],matches:new Set()};
 for(const entry of rows){const p=entry.p||entry,w=zones.map(k=>count(p['possessionWon'+k])),l=zones.map(k=>count(p['possessionLost'+k]));if([...w,...l].some(x=>x===null))continue;out.ok++;const mid=entry.m?.matchId||p.matchId;if(mid)out.matches.add(String(mid));for(let i=0;i<3;i++){out.won[i]+=w[i];out.lost[i]+=l[i]}}
 return {...out,matches:out.matches.size};
}
function eventSummary(rows,key){let total=0,ok=0;const ids=new Set();for(const entry of rows){const p=entry.p||entry,x=count(p[key]);if(x===null)continue;ok++;total+=x;const mid=entry.m?.matchId||p.matchId;if(mid)ids.add(String(mid))}return {value:ok?total:null,ok,totalRows:rows.length,matches:ids.size}}
const eligiblePlayer=p=>p&&Number.isSafeInteger(Number(p.playerId))&&Number(p.playerId)>0&&String(p.name||p.playerName||'').trim()&&!/^(AI|CPU|COM|BOT|VIRTUAL PRO AI|\d+)$/i.test(String(p.name||p.playerName||'').trim());
function advancedRows(data){return matches(data,Number.MAX_SAFE_INTEGER).flatMap(m=>{const seen=new Set(),out=[];for(const p of m.players||[]){if(!eligiblePlayer(p)||seen.has(String(p.playerId)))continue;if(p.clubId!=null&&String(p.clubId)!==String(data.clubId))continue;seen.add(String(p.playerId));out.push({m,p})}return out})}
const sample=s=>'<p class="iv-foot">'+tr('유효 선수·경기 기록 ','Valid player-match rows ')+s.ok+' / '+s.total+(s.matches?' · '+s.matches+tr('경기',' matches'):'')+'</p>';
function passPanel(s,kind){
 const labels=kind==='direction'?[tr('→ 전진','→ Forward'),tr('↕ 횡','↕ Sideways'),tr('← 후방','← Backward'),tr('방향 미확인','Unknown direction')]:[tr('짧은 패스','Short'),tr('중거리','Medium'),tr('롱패스','Long'),tr('크로스','Cross'),tr('거리 미확인','Unknown length')];
 if(!s?.ok)return '<p class="iv-foot">'+tr('유효한 세부 패스 분류 미수집','Valid detailed pass categories unavailable')+'</p>';
 const all=s.completed.reduce((a,b)=>a+b,0)+s.failed.reduce((a,b)=>a+b,0);
 const max=Math.max(1,...s.completed.map((v,i)=>v+s.failed[i]));
 return '<div class="iv-legend"><span><i></i>'+tr('성공','Completed')+'</span><span><i class="iv-red"></i>'+tr('실패','Failed')+'</span><span>'+tr('분류 합계','Classified total')+' <b>'+all+'</b></span></div><div class="iv-pass-stack">'+labels.map((l,i)=>{const a=s.completed[i],b=s.failed[i],t=a+b;return '<div class="iv-pass-row"><div><span>'+esc(l)+'</span><b>'+a+' / '+t+' · '+(t?show(a/t*100,1)+'%':'—')+'</b></div><div class="iv-pass-track" role="img" aria-label="'+esc(l+': '+a+'/'+t)+'"><i style="width:'+100*a/max+'%"></i><i class="iv-fail" style="width:'+100*b/max+'%"></i></div></div>'}).join('')+'</div>'+sample(s)
}
function zonePanel(s){if(!s.ok)return '<p class="iv-foot">'+tr('지역별 소유권 기록 미수집','Zone event counts unavailable')+'</p>';return '<div class="iv-pitch" role="group" aria-label="'+tr('지역별 소유권 획득 및 상실','Possession won and lost by third')+'">'+[tr('수비 지역','Defensive'),tr('중앙 지역','Middle'),tr('공격 지역','Attacking')].map((l,i)=>'<div><small>'+esc(l)+'</small><strong>+'+s.won[i]+'</strong><b>−'+s.lost[i]+'</b></div>').join('')+'</div><div class="iv-legend"><span><i></i>'+tr('획득','Won')+'</span><span><i class="iv-red"></i>'+tr('상실','Lost')+'</span><span>'+tr('공격 방향 →','Attack direction →')+'</span></div>'+sample(s)+'<p class="iv-foot">'+tr('이벤트 횟수 · 볼 점유율이나 실제 이동 경로가 아닙니다.','Event counts, not possession time or tracking coordinates.')+'</p>'}
function advancedPanel(rows,scope,open=false,other=null,personal=false){
 const d=partition(rows,'direction'),l=partition(rows,'length'),z=zoneCounts(rows);
 const specs=[[tr('스루패스','Through balls'),'throughPasses'],[tr('2차 도움','Second assists'),'secondAssists'],[tr('드리블 성공','Dribbles completed'),'dribblesCompleted'],[tr('수비 공중볼 승리','Defensive aerial wins'),'aerialDuelsWonDefending'],[tr('공격 공중볼 승리','Attacking aerial wins'),'aerialDuelsWonAttacking'],[tr('박스 안 유효슈팅','On target inside box'),'shotsOnTargetInsideBox'],[tr('박스 밖 유효슈팅','On target outside box'),'shotsOnTargetOutsideBox'],[tr('인터셉트','Interceptions'),'interceptions']];
 const events=specs.map(([name,key])=>[name,eventSummary(rows,key)]).filter(([,s])=>s.ok>0);
 if(!d.ok&&!l.ok&&!z.ok&&!events.length)return '<p class="iv-foot iv-advanced-empty" translate="no">'+tr('고급 경기 이벤트 미수집 · 누적 기록과 별개입니다.','Advanced match events unavailable; separate from cumulative totals.')+'</p>';
 const opponent=other?partition(other,'direction'):null,compare=opponent?.ok&&d.ok?'<h4>'+tr('상대팀 패스 방향 비교','Opponent pass direction comparison')+'</h4>'+pairs([[tr('전진 패스 시도','Forward attempts'),d.completed[0]+d.failed[0],opponent.completed[0]+opponent.failed[0]],[tr('횡 패스 시도','Sideways attempts'),d.completed[1]+d.failed[1],opponent.completed[1]+opponent.failed[1]],[tr('후방 패스 시도','Backward attempts'),d.completed[2]+d.failed[2],opponent.completed[2]+opponent.failed[2]]])+'<p class="iv-foot">'+tr('유효 표본: DFC ','Valid rows: DFC ')+d.ok+'/'+d.total+' · '+tr('상대 ','Opponent ')+opponent.ok+'/'+opponent.total+'</p>':'';
 return '<details class="iv-advanced" translate="no"'+(open?' open':'')+'><summary><span><small>PLAY / ANALYSIS</small><strong>'+tr('플레이 분석','Play analysis')+'</strong></span><span class="iv-advanced-scope">'+esc(scope)+'</span></summary><div class="iv-advanced-body"><p class="iv-foot">'+tr('보관 이벤트 기록만 사용 · 분류 합계가 맞지 않는 행은 제외 · AI 및 미수집 경기 제외','Archived events only · inconsistent pass partitions excluded · AI and unavailable games excluded')+'</p><h4>'+tr('패스 방향','Pass direction')+'</h4>'+passPanel(d,'direction')+'<h4>'+tr('패스 거리·유형','Pass length / type')+'</h4>'+passPanel(l,'length')+compare+'<h4>'+tr('지역별 볼 획득·상실','Ball recoveries / losses by third')+'</h4>'+(other?'<div class="iv-zone-side"><strong>DOKDO FC</strong>'+zonePanel(z)+'</div><div class="iv-zone-side"><strong>'+tr('상대팀','Opponent')+'</strong>'+zonePanel(zoneCounts(other))+'</div>':zonePanel(z))+(events.length?'<h4>'+tr('세부 플레이 기록','Detailed play events')+'</h4>'+eventCards(rows,specs,personal):'')+'<p class="iv-foot">'+tr('이벤트 명칭은 비공식 데이터 해석이며 전체 누적과 다릅니다. 출처와 표본 범위를 확인해 주세요.','Event labels are unofficial interpretations; not full-career totals. Review sources and coverage.')+' <a href="./legal.html'+(en()?'?lang=en':'')+'">'+tr('권리·데이터 안내','Rights & data')+'</a></p></div></details>';
}


/* Match-first overview. Rates are weighted across recorded human players only. */
function observedRate(rows,success,attempt){
 if(!rows.length)return {value:null,completed:null,attempted:null};
 let completed=0,attempted=0;
 for(const p of rows){const a=metric([p],success),b=metric([p],attempt);
  if(a===null||b===null||a>b)return {value:null,completed:null,attempted:null};
  completed+=a;attempted+=b;
 }
 return {value:attempted>0?100*completed/attempted:null,completed,attempted};
}
function reviewRates(sides){
 return [[tr('유효슈팅률','Shot accuracy'),['shotsOnTarget'],['shots']],[tr('패스 성공률','Pass accuracy'),['passesMade','passesCompleted'],['passAttempts']],[tr('태클 성공률','Tackle success'),['tacklesMade','tacklesWon'],['tackleAttempts']]].map(([label,a,b])=>({label,sides:sides.map(rows=>observedRate(rows,a,b))}));
}
function reviewOverview(m,sides,unavailable=false){
 const a=n(m.goals),b=n(m.goalsAgainst),valid=a!==null&&b!==null,flag=dnf(m),r=!valid?'U':a>b?'W':a<b?'L':'D';
 const result={W:tr('승리','WIN'),D:tr('무승부','DRAW'),L:tr('패배','LOSS'),U:tr('결과 미확인','RESULT UNKNOWN')}[r];
 const type={leagueMatch:tr('리그','League'),playoffMatch:tr('플레이오프','Playoffs'),friendlyMatch:tr('친선','Friendly')}[m.matchType]||tr('경기','Match');
 const head='<div class="iv-review-result"><div><small>01 / MATCH OVERVIEW</small><strong>'+tr('경기 종합 분석','Match overview')+'</strong></div><div><span class="iv-review-badge" data-r="'+r+'">'+result+'</span><small>'+esc(type)+(flag?' · DNF':'')+'</small></div></div>';
 if(unavailable)return head+'<p class="iv-review-note">'+tr('경기 결과만 확인됩니다. 세부 기록은 미수집되어 분석하지 않습니다.','Result only. Detailed match records unavailable.')+'</p>';
 const fmt=s=>s.value===null?'—':show(s.value,1)+'%',fraction=s=>s.attempted===null?'—':s.completed+' / '+s.attempted;
 return head+'<div class="iv-review-legend"><span><i></i> DOKDO FC</span><span><i></i> '+esc(m.opponentName||tr('상대팀','Opponent'))+'</span></div><div class="iv-review-rates">'+reviewRates(sides).map(({label,sides:[x,y]})=>'<article class="iv-review-rate"><h4>'+esc(label)+'</h4><div class="iv-review-rate-values"><div><b>'+fmt(x)+'</b><small>'+fraction(x)+'</small></div><div><b>'+fmt(y)+'</b><small>'+fraction(y)+'</small></div></div><div class="iv-review-rate-bars">'+[x,y].map(s=>'<div class="iv-rail'+(s.value===null?' iv-unknown':'')+'" role="img" aria-label="'+esc(label+' '+fmt(s))+'">'+(s.value===null?'':'<i style="width:'+s.value+'%"></i>')+'</div>').join('')+'</div></article>').join('')+'</div><p class="iv-review-note">'+tr('수집 선수 기준 · DFC ','Recorded human players · DFC ')+sides[0].length+tr('명 / 상대 ',' / opponent ')+sides[1].length+tr('명 · AI 제외 · — 미수집 또는 시도 없음',' · AI excluded · — unavailable or no attempts')+'</p>';
}


/* Player visuals use the exact existing category values and observed career fields. */
function rankRail(value,max,kind,cardText){
 if(kind==='cards'){
  const m=String(cardText||'').match(/🟨\s*(\d+)\s*·\s*🟥\s*(\d+)/u);
  if(!m)return '';
  const y=Number(m[1]),r=Number(m[2]),scale=Math.max(1,max,y+r);
  return '<div class="iv-rank-rail iv-card-rail" role="img" aria-label="'+esc(tr('경고 ','Yellow ')+y+' · '+tr('퇴장 ','Red ')+r)+'"><i style="width:'+100*y/scale+'%"></i><i style="width:'+100*r/scale+'%"></i></div>';
 }
 const x=n(value),m=n(max);
 return '<div class="iv-rank-rail'+(x===null?' iv-unknown':'')+'" role="img" aria-label="'+esc(x===null?tr('미수집','Unavailable'):x+' / '+m)+'">'+(x===null||!m?'':'<i style="width:'+Math.min(100,100*x/m)+'%"></i>')+'</div>';
}
function careerHero(p){
 const g=n(p.goals),a=n(p.assists),apps=n(p.gamesPlayed),mvp=n(p.manOfTheMatch),rating=n(p.ratingAve),sum=g!==null&&a!==null?g+a:null;
 const fraction=sum>0?100*g/sum:null;
 const role=({forward:'FW',midfielder:'MF',defender:'DF',goalkeeper:'GK'})[String(p.favoritePosition||p.position||'').toLowerCase()]||'DFC';
 return '<div class="iv-career-hero" translate="no"><div class="iv-career-id"><div class="iv-career-avatar" aria-hidden="true">'+esc(String(p.name||'D').slice(0,2).toUpperCase())+'</div><div><small>PLAYER / '+esc(role)+'</small><strong>'+esc(p.name||'')+(root.dokdoCountryFlag?.(p.name)||'')+'</strong><span>'+tr('EA 시즌 누적 기록','EA saved season totals')+'</span></div></div><div class="iv-career-main"><div><small>'+tr('공격 기여 (골 + 도움)','Goal contributions')+'</small><b>'+show(sum)+'</b><span>'+tr('경기당 ','Per game ')+(apps>0&&sum!==null?show(sum/apps,2):'—')+'</span></div><div class="iv-career-split"><div><small>'+tr('득점','Goals')+'</small><b>'+show(g)+'</b></div><div><small>'+tr('도움','Assists')+'</small><b>'+show(a)+'</b></div>'+(fraction===null?'<div class="iv-rank-rail iv-unknown"></div>':'<div class="iv-contribution-rail" role="img" aria-label="'+esc(tr('득점 ','Goals ')+g+' · '+tr('도움 ','Assists ')+a)+'"><i style="width:'+fraction+'%"></i><i style="width:'+(100-fraction)+'%"></i></div>')+'</div></div><div class="iv-career-minis"><div><small>'+tr('출전','Apps')+'</small><b>'+show(apps)+'</b></div><div><small>MVP</small><b>'+show(mvp)+'</b></div><div><small>'+tr('평균 평점','Avg rating')+'</small><b>'+show(rating>0&&rating<=10?rating:null,2)+'</b></div></div></div>';
}
function careerCoverage(apps,details,recent=null){
 return '<div class="iv-career-coverage" translate="no"><div><small>'+tr('시즌 누적 출전','Season appearances')+'</small><b>'+show(n(apps))+'</b></div><span aria-hidden="true">≠</span><div><small>'+tr('확인된 상세 출전','Recorded detailed apps')+'</small><b>'+show(n(details))+'</b></div></div><p class="iv-foot">'+(recent===null?tr('누적 출전과 경기별 원본의 집계 범위가 다릅니다.','Cumulative appearances and archived match details have different scopes.'):tr('집계 범위가 다릅니다. 아래 그래프는 확인된 최근 ','Different scopes. Chart below: last ')+recent+tr('회 출전만 표시합니다.',' recorded appearances.'))+'</p>';
}
function careerTrend(rows){
 if(!rows.length)return '';
 const rs=[...rows].slice(0,10).reverse().map(({m,p})=>({date:fmtDate(m.timestamp),g:n(p.goals),a:n(p.assists),r:n(p.rating)}));
 const peak=Math.max(1,...rs.flatMap(x=>[x.g??0,x.a??0]));
 const rates=rs.filter(x=>x.r>0&&x.r<=10);
 const avg=rates.length?rates.reduce((s,x)=>s+x.r,0)/rates.length:null;
 const w=320,h=64,x=i=>16+288*(i+.5)/rs.length,y=r=>58-50*r/10;
 const parts=[];let prev=null;
 rs.forEach((p,i)=>{if(!(p.r>0&&p.r<=10)){prev=null;return}const q=[x(i),y(p.r)];if(prev)parts.push('<line x1="'+prev[0]+'" y1="'+prev[1]+'" x2="'+q[0]+'" y2="'+q[1]+'" stroke="#c6f24d" stroke-width="2.4"/>');parts.push('<circle cx="'+q[0]+'" cy="'+q[1]+'" r="3.3" fill="#c6f24d"><title>'+esc(p.date+' · '+p.r)+'</title></circle>');prev=q});
 return '<div class="iv-career-trend" translate="no"><div class="iv-legend"><span><i></i>'+tr('득점','Goals')+'</span><span><i class="iv-blue"></i>'+tr('도움','Assists')+'</span></div><div class="iv-career-columns">'+rs.map(p=>'<div class="iv-career-col" title="'+esc(p.date+' · '+tr('득점 ','Goals ')+show(p.g)+' / '+tr('도움 ','Assists ')+show(p.a))+'"><div class="iv-columns">'+[p.g,p.a].map((z,i)=>'<span class="iv-column'+(i?' iv-away':'')+(z===null?' iv-col-missing':'')+'"><b>'+show(z)+'</b>'+(z===null?'':'<i style="height:'+100*z/peak+'%"></i>')+'</span>').join('')+'</div><small>'+esc(p.date)+'</small></div>').join('')+'</div><div class="iv-career-rating-head"><span>'+tr('최근 평점 흐름','Recent rating trend')+'</span><b>'+show(avg,2)+'</b><small>'+rates.length+'/'+rs.length+'</small></div><svg class="iv-career-rating" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(rs.map(p=>p.date+' '+(p.r>0&&p.r<=10?p.r:'—')).join(', '))+'"><path d="M16 8H304 M16 33H304 M16 58H304" stroke="#47616d" stroke-dasharray="3 4" fill="none"/>'+parts.join('')+'</svg><p class="iv-foot">'+tr('왼쪽 과거 → 오른쪽 최신 · — 미수집 · 평점 축 0–10','Oldest → newest · — unavailable · rating scale 0–10')+'</p></div>';
}
function milestoneDial(g,label){
 const p=n(g.percent),pc=p===null?0:Math.min(100,p),remaining=Math.max(0,g.next-g.current);
 return '<article class="iv-milestone" data-milestone-current="'+g.current+'" data-milestone-next="'+g.next+'"><svg viewBox="0 0 60 60" role="img" aria-label="'+esc(label+' '+show(pc,1)+'%')+'"><circle cx="30" cy="30" r="24" stroke="#304a55" stroke-width="5" fill="none"/><circle cx="30" cy="30" r="24" stroke="#c6f24d" stroke-width="5" fill="none" pathLength="100" stroke-dasharray="'+pc+' '+(100-pc)+'" transform="rotate(-90 30 30)" stroke-linecap="butt"/><text x="30" y="33.5" text-anchor="middle" fill="#e9f6e3" font-size="11" font-weight="800">'+(g.done?'✓':Math.round(pc)+'%')+'</text></svg><div><strong>'+esc(label)+'</strong><b>'+g.current+' / '+g.next+'</b><small>'+esc(g.done?tr('목표 달성','Target reached'):tr('다음 목표까지 ','To target ')+remaining)+'</small></div></article>';
}


/* Coverage is grouped only when the exact valid record masks match, not just counts. */
function eventGroups(rows,specs){
 const groups=new Map();
 for(const [label,key] of specs){
  const mask=rows.map((entry,i)=>count((entry.p||entry)[key])!==null?i:-1).filter(i=>i>=0);
  if(!mask.length)continue;
  const sig=mask.join(','),group=groups.get(sig)||{ok:mask.length,total:rows.length,items:[]};
  group.items.push({label,key,...eventSummary(rows,key)});groups.set(sig,group);
 }
 return [...groups.values()];
}
function eventCards(rows,specs,personal=false){
 const groups=eventGroups(rows,specs);
 return groups.map(g=>'<div class="iv-event-group"><div class="iv-event-coverage"><strong>'+g.ok+' / '+g.total+'</strong><span>'+ (personal?tr('상세 출전 기록','Detailed appearances'):tr('선수·경기 기록','Player-match records'))+' · '+(g.total-g.ok)+tr('건 미수집',' missing')+'</span></div><div class="iv-event-grid">'+g.items.map(s=>'<div><small>'+esc(s.label)+'</small><b>'+s.value+'</b>'+(personal?'<small>'+tr('경기당 ','Per appearance ')+show(s.value/s.ok,2)+'</small>':'<small>'+tr('선수 출전당 ','Per player appearance ')+show(s.value/s.ok,2)+'</small>')+'</div>').join('')+'</div></div>').join('');
}
function sessions(ms,gapMinutes=90){
 const rows=[...ms].sort((a,b)=>stamp(b.timestamp)-stamp(a.timestamp)),out=[];
 for(const m of rows){const t=stamp(m.timestamp);if(!Number.isFinite(t)||n(m.goals)===null||n(m.goalsAgainst)===null||dnf(m))continue;
  const last=out[out.length-1];if(!last||last.start-t>gapMinutes*60000)out.push({start:t,end:t,rows:[m]});else{last.rows.push(m);last.start=t}
 }
 return out;
}
function sessionStats(s){const ms=s.rows,nm=ms.length,w=ms.filter(m=>n(m.goals)>n(m.goalsAgainst)).length,d=ms.filter(m=>n(m.goals)===n(m.goalsAgainst)).length;return {n:nm,w,d,l:nm-w-d,gf:ms.reduce((a,m)=>a+n(m.goals),0),ga:ms.reduce((a,m)=>a+n(m.goalsAgainst),0)}}
function latestSessions(ms){
 const ss=sessions(ms).slice(0,3);if(!ss.length)return '';
 return '<details class="iv-advanced iv-sessions" translate="no"><summary><span><small>SESSION / REVIEW</small><strong>'+tr('최근 플레이 세션','Recent play sessions')+'</strong></span><span class="iv-advanced-scope">'+ss.length+tr('개 세션',' sessions')+'</span></summary><div class="iv-advanced-body">'+ss.map((s,i)=>{const t=sessionStats(s),dt=new Date(s.end).toLocaleString(en()?'en-GB':'ko-KR',{timeZone:'Asia/Seoul',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});return '<article class="iv-session"><div class="iv-session-head"><strong>'+esc(dt)+'</strong><small>'+t.n+tr('경기',' matches')+'</small></div><div class="iv-session-score"><b>'+t.w+'W '+t.d+'D '+t.l+'L</b><span>'+tr('득점 / 실점 ','GF / GA ')+t.gf+' / '+t.ga+'</span></div>'+wdl(t.w,t.d,t.l)+'</article>'}).join('')+'<p class="iv-foot">'+tr('보관 경기 종료 시각 간격 90분 초과 시 새 세션으로 구분합니다. 누락된 경기로 실제 세션과 다를 수 있습니다.','Sessions split at recorded match timestamp gaps over 90 minutes. Missing matches can affect grouping.')+'</p></div></details>';
}
function recentComparison(rows){
 if(rows.length<20)return '';
 const latest=rows.slice(0,10),prior=rows.slice(10,20);
 const avg=(rs,key,rating=false)=>{const a=rs.map(x=>n(x.p[key])).filter(x=>x!==null&&(!rating||x>0&&x<=10));return a.length===10?a.reduce((s,x)=>s+x,0)/10:null};
 const items=[[tr('경기당 득점','Goals/game'),'goals',false],[tr('경기당 도움','Assists/game'),'assists',false],[tr('평균 평점','Average rating'),'rating',true]].map(([l,k,r])=>[l,avg(latest,k,r),avg(prior,k,r)]).filter(x=>x[1]!==null||x[2]!==null);
 if(!items.length)return '';
 return '<div class="iv-trend-compare" translate="no"><h4>'+tr('최근 경기력 변화','Recent performance change')+'</h4><div class="iv-review-legend"><span><i></i>'+tr('최근 10경기','Latest 10')+'</span><span><i></i>'+tr('직전 10경기','Prior 10')+'</span></div>'+pairs(items)+'<p class="iv-foot">'+tr('확인된 출전 기준 · 각 10경기의 해당 지표가 모두 있어야 계산 · 역할·상대 강도 미보정','Recorded appearances only · each metric requires all 10 values · not role/opponent adjusted')+'</p></div>';
}

const api={n,matches,goalFlow,rateRows,pairs,wdl,positionMix,metric,passRate,matchPairs,profileRates,partition,zoneCounts,eventSummary,advancedRows,advancedPanel,observedRate,reviewRates,reviewOverview,rankRail,careerHero,careerCoverage,careerTrend,milestoneDial,eventGroups,eventCards,sessions,sessionStats,latestSessions,recentComparison};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.DokdoVisual=api;
})(typeof window!=='undefined'?window:globalThis);
