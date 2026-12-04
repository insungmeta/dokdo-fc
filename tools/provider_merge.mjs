// Offline review only. No remote access or production writes.
export const PROVIDERS=Object.freeze({
  OurProClub:Object.freeze({status:"allowed-submitted-only",url:"https://ourproclub.app/"}),
  "team-owned":Object.freeze({status:"allowed-submitted-only",url:null}),
  "FCClub.gg":Object.freeze({status:"pending-permission",url:"https://fcclub.gg/"}),
  ProClubsTracker:Object.freeze({status:"pending-permission",url:"https://proclubstracker.com/"}),
});
export function prepareMatchDetails(dashboard, input) {
  const check=(ok,msg)=>{if(!ok)throw new Error(msg)};
  const isObj=v=>v&&typeof v==="object"&&!Array.isArray(v);
  const integer=v=>Number.isSafeInteger(v)&&v>=0;
  const id=v=>typeof v==="string"?/^[1-9][0-9]*$/.test(v):Number.isSafeInteger(v)&&v>0;
  const key=m=>`${m.matchType}:${m.matchId}`;
  const types=["leagueMatch","friendlyMatch","playoffMatch"];
  const counters=["goals","assists","shots","passesMade","passAttempts","tacklesMade","tackleAttempts","saves","interceptions","yellowCards","redCards","secondsPlayed"];
  check(isObj(dashboard)&&isObj(input),"Invalid JSON objects");
  for(const d of [dashboard,input])check(d.clubId===331042&&d.platform==="common-gen5","Club/platform mismatch");
  check(Object.hasOwn(PROVIDERS,input.source),"Unsupported source");
  const provider=PROVIDERS[input.source];
  check(provider.status==="allowed-submitted-only","Provider permission pending");
  check(input.acquisition==="club-manager-submitted","Only explicitly submitted records accepted");
  check(input.statDefinitionsVerified===true,"Equivalent stat definitions must be reviewed");
  check(input.approvedForPublication===true,"Explicit review required");
  check(typeof input.permissionReference==="string"&&input.permissionReference.trim(),"Permission reference required");
  check(typeof input.observedAt==="string"&&/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(input.observedAt)&&Number.isFinite(Date.parse(input.observedAt))&&Date.parse(input.observedAt)<=Date.now(),"Invalid observation time");
  check(Array.isArray(dashboard.matches)&&Array.isArray(input.matches)&&input.matches.length>0,"Missing match list");
  const next=JSON.parse(JSON.stringify(dashboard)), lookup=new Map(), identities=new Map();
  for(const m of next.matches){
    const k=key(m);check(!lookup.has(k),"Duplicate archived match: "+k);lookup.set(k,m);
    for(const p of m.players||[]){if(id(p.playerId)&&typeof p.name==="string"&&p.name.trim()){
      const ident=String(p.playerId), set=identities.get(ident)||new Set();set.add(p.name.toLowerCase());identities.set(ident,set);
    }}
  }
  const used=new Set(), report=[];
  for(const patch of input.matches){
    check(isObj(patch)&&types.includes(patch.matchType)&&id(patch.matchId),"Invalid match identity");
    const k=key(patch);check(!used.has(k),"Duplicate input match: "+k);used.add(k);
    const m=lookup.get(k);check(m,"Unmatched archive match: "+k);
    check(typeof patch.opponentName==="string"&&patch.opponentName.trim().toLowerCase()===String(m.opponentName).trim().toLowerCase(),"Opponent mismatch: "+k);
    for(const field of ["goals","goalsAgainst"])check(integer(patch[field])&&patch[field]===m[field],"Score mismatch: "+k);
    check(Array.isArray(patch.players)&&patch.players.length>0,"No explicit player details: "+k);
    check(patch.players.length<=11,"Too many players: "+k);
    if(patch.timestamp!==undefined){
      check(typeof patch.timestamp==="string"&&/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(patch.timestamp)&&Number.isFinite(Date.parse(patch.timestamp))&&Date.parse(patch.timestamp)<=Date.parse(input.observedAt),"Invalid match timestamp: "+k);
      check(!m.timestamp||Date.parse(m.timestamp)===Date.parse(patch.timestamp),"Timestamp conflict: "+k);
      if(!m.timestamp)m.timestamp=patch.timestamp;
    }
    m.players=m.players||[];const existing=new Map(m.players.map(p=>[String(p.playerId),p])), playersSeen=new Set();let fields=0;
    for(const p of patch.players){
      check(isObj(p)&&id(p.playerId)&&typeof p.name==="string"&&p.name.trim(),"Unverified player: "+k);
      const pid=String(p.playerId);check(!playersSeen.has(pid),"Duplicate player: "+k);playersSeen.add(pid);
      check(identities.get(pid)?.has(p.name.toLowerCase()),"Player ID/name not verified in archive: "+pid);
      let dest=existing.get(pid);
      if(dest)check(String(dest.name).toLowerCase()===p.name.toLowerCase(),"Player name conflict: "+pid);
      else{dest={matchId:m.matchId,clubId:331042,playerId:p.playerId,name:p.name};if(m.timestamp)dest.timestamp=m.timestamp;m.players.push(dest);existing.set(pid,dest);}
      let supplied=0;
      for(const field of [...counters,"rating","position"]){
        if(!Object.prototype.hasOwnProperty.call(p,field))continue;
        const v=p[field];
        check(field==="position"?["forward","midfielder","defender","goalkeeper"].includes(v):field==="rating"?typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=10:integer(v),"Invalid "+field+": "+pid);
        check(dest[field]===undefined||dest[field]===null||dest[field]===v,"Existing statistic conflicts: "+pid+"/"+field);
        if(dest[field]===undefined||dest[field]===null){dest[field]=v;fields++;}
        supplied++;
      }
      check(supplied>0,"No usable stats: "+pid);
      for(const [a,b] of [["passesMade","passAttempts"],["tacklesMade","tackleAttempts"],["goals","shots"]])if(dest[a]!=null&&dest[b]!=null)check(dest[a]<=dest[b],"Inconsistent counts: "+pid);
    }
    m.detailProvenance=m.detailProvenance||[];
    const provenance={source:input.source,observedAt:input.observedAt,sourceUrl:provider.url,acquisition:input.acquisition};
    if(!m.detailProvenance.some(x=>JSON.stringify(x)===JSON.stringify(provenance)))m.detailProvenance.push(provenance);
    report.push({match:k,players:patch.players.length,newFields:fields});
  }
  return {candidate:next,report:{mode:"review-only",matches:report,overallUnchanged:true,membersUnchanged:true,automaticPublication:false}};
}
