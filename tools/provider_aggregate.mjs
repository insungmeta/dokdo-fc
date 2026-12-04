// Offline snapshot comparison; never fetch or publish data.
import {PROVIDERS} from "./provider_merge.mjs";

const groups={
  overall:{fields:["gamesPlayed","wins","ties","losses","goals","goalsAgainst"],cumulative:true},
  rating:{fields:["skillRating"]},
  division:{fields:["currentDivision"]},
  memberTotals:{fields:["gamesPlayed","goals","assists"],cumulative:true},
  memberRating:{fields:["averageRating","ratingAve"]},
};
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const object=v=>v&&typeof v==="object"&&!Array.isArray(v);
const int=v=>Number.isSafeInteger(v)&&v>=0;
const timestamp=v=>typeof v==="string"&&/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(v)&&Number.isFinite(Date.parse(v));
const equal=(a,b)=>a===b;
const norm=v=>String(v??"").trim().toLowerCase();

export function prepareAggregateReview(dashboard,input){
  check(object(dashboard)&&object(input),"Invalid objects");
  for(const d of [dashboard,input])check(d.clubId===331042&&d.platform==="common-gen5","Wrong club/platform");
  check(Object.hasOwn(PROVIDERS,input.source)&&PROVIDERS[input.source].status==="allowed-submitted-only","Provider permission pending or unknown");
  check(input.acquisition==="club-manager-submitted"&&input.approvedForPublication===true&&input.statDefinitionsVerified===true,"Explicit submission and equivalent definitions review required");
  check(typeof input.permissionReference==="string"&&input.permissionReference.trim(),"Permission reference missing");
  check(timestamp(input.observedAt)&&Date.parse(input.observedAt)<=Date.now(),"Invalid observation time");
  check(Array.isArray(input.snapshots)&&input.snapshots.length>0,"No snapshots");
  const next=JSON.parse(JSON.stringify(dashboard)),seen=new Set(),report=[];
  next.aggregateProvenance=next.aggregateProvenance||{};
  check(object(next.aggregateProvenance),"Invalid archive provenance");
  for(const item of input.snapshots){
    check(object(item)&&Object.hasOwn(groups,item.group),"Unknown snapshot group");
    check(item.scopeVerified===true&&item.baselineVerified===true,"Verify comparable season, scope and current baseline");
    check(timestamp(item.asOf)&&timestamp(item.baselineAsOf)&&Date.parse(item.asOf)<=Date.parse(input.observedAt)&&Date.parse(item.baselineAsOf)<=Date.parse(item.asOf),"Actual data and baseline timestamps required");
    const def=groups[item.group],fields=def.fields;
    let dest, key=item.group;
    if(item.group.startsWith("member")){
      check(item.identityVerified===true&&typeof item.name==="string"&&item.name.trim(),"Player identity not verified");
      const found=(next.members||[]).filter(p=>norm(p.name)===norm(item.name));
      check(found.length===1,"Unknown or ambiguous existing member");
      dest=found[0];key+=":"+norm(dest.name);
      if(dest.playerId!=null)check(String(item.playerId)===String(dest.playerId),"Player ID mismatch");
    }else if(item.group==="division"){
      check(item.divisionEncoding==="EA-raw-1-6","Explicit EA division encoding required");
      dest=next.league;
    }else dest=next.overall;
    check(object(dest),"Existing archive group missing");
    check(!seen.has(key),"Duplicate snapshot group");seen.add(key);
    check(object(item.values)&&object(item.baseline)&&Object.keys(item.values).length===fields.length&&Object.keys(item.baseline).length===fields.length,"Complete group and baseline required");
    for(const f of fields){
      check(Object.hasOwn(item.values,f)&&Object.hasOwn(item.baseline,f),"Missing "+f);
      const v=item.values[f],old=dest[f]??null;
      if(item.group==="division")check(int(v)&&v>=1&&v<=6,"Invalid division");
      else if(item.group==="memberRating")check(typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=10,"Invalid average rating");
      else check(int(v),"Invalid value "+f);
      check(item.baseline[f]===null||typeof item.baseline[f]==="number","Invalid baseline");
      if(def.cumulative&&old!==null)check(v>=old,"Cumulative counter decreased: "+f);
    }
    const v=item.values;
    if(item.group==="overall")check(v.gamesPlayed===v.wins+v.ties+v.losses,"WDL mismatch");
    if(item.group==="memberRating")check(v.averageRating===v.ratingAve,"Rating aliases differ");
    const prior=Object.hasOwn(next.aggregateProvenance,key)?next.aggregateProvenance[key]:null;
    const same=fields.every(f=>equal(dest[f]??null,v[f]));
    if(prior){
      check(timestamp(prior.asOf),"Invalid saved provenance");
      check(Date.parse(item.asOf)>=Date.parse(prior.asOf),"Stale snapshot");
      if(Date.parse(item.asOf)===Date.parse(prior.asOf)){
        check(same,"Conflicting values at same timestamp");
        report.push({group:key,state:"unchanged"});continue;
      }
      check(Date.parse(item.baselineAsOf)>=Date.parse(prior.asOf),"Baseline older than archive provenance");
    }
    check(fields.every(f=>equal(dest[f]??null,item.baseline[f])),"Baseline no longer matches archive");
    check(Date.parse(item.asOf)>Date.parse(item.baselineAsOf)||same,"New data must be newer than baseline");
    for(const f of fields)dest[f]=v[f];
    Object.defineProperty(next.aggregateProvenance,key,{enumerable:true,configurable:true,writable:true,value:{source:input.source,sourceUrl:PROVIDERS[input.source].url,asOf:item.asOf,observedAt:input.observedAt,acquisition:input.acquisition}});
    report.push({group:key,state:same?"confirmed":"updated"});
  }
  return {candidate:next,report:{mode:"review-only",snapshots:report,matchesUnchanged:true,rosterUnchanged:true,automaticPublication:false}};
}
