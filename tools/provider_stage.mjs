// Deterministic, offline provider staging. Only verified public facts may be submitted.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {prepareMatchDetails} from './provider_merge.mjs';
import {prepareAggregateReview} from './provider_aggregate.mjs';

export const digest=s=>createHash('sha256').update(s).digest('hex');
const json=v=>JSON.stringify(v,null,2)+'\n';
const fail=(ok,message)=>{if(!ok)throw Error(message)};
const matchKey=m=>m.matchType+':'+String(m.matchId);
export function stageProvider(dashboardText,historyText,submitted,expected={}){
  const baseline=digest(JSON.stringify([digest(dashboardText),digest(historyText)]));
  if(expected.baseline!==undefined)fail(expected.baseline===baseline,'Archive changed; repeat review');
  const original=JSON.parse(dashboardText), history=JSON.parse(historyText);
  fail(history.clubId===331042&&history.platform==='common-gen5'&&Array.isArray(history.changes)&&history.changes.length>0,'Missing or wrong history archive');
  const {candidate,report}=submitted.kind==='aggregate-snapshots'?prepareAggregateReview(original,submitted):prepareMatchDetails(original,submitted);
  // Never allow the external review to modify EA's access lock or claim a live EA success.
  fail(same(candidate.sync,original.sync),'EA sync state changed');
  fail(same(candidate.club,original.club)&&same(candidate.career,original.career)&&same(candidate.leagueAllTime,original.leagueAllTime),'Unexpected archive scope change');
  fail(Array.isArray(original.matches)&&Array.isArray(candidate.matches)&&Array.isArray(original.members)&&Array.isArray(candidate.members),'Invalid archive lists');
  const byKey=new Map(candidate.matches.map(m=>[matchKey(m),m]));
  fail(byKey.size===candidate.matches.length,'Duplicate match keys');
  for(const m of original.matches)fail(byKey.has(matchKey(m)),'Missing archived match');
  fail(candidate.members.length===original.members.length&&original.members.every((m,i)=>m.name===candidate.members[i].name),'Roster changed');
  const change={at:submitted.observedAt,kind:'provider-data-change',source:submitted.source};
  // Preserve old history entries exactly, append only the actual changed groups.
  for(const f of ['overall','league','aggregateProvenance'])if(!same(original[f],candidate[f]))change[f]=candidate[f];
  const oldMatches=new Map(original.matches.map(m=>[matchKey(m),m]));
  const matchChanges=candidate.matches.filter(m=>!same(oldMatches.get(matchKey(m)),m));
  const memberChanges=candidate.members.filter((m,i)=>!same(original.members[i],m));
  if(matchChanges.length)change.matches=matchChanges;
  if(memberChanges.length)change.members=memberChanges;
  // A rating trend from a different observation is not reliable after a rating change.
  if(original.overall?.skillRating!==candidate.overall?.skillRating){
    candidate.ratingTrend=null;
    const stamp=candidate.aggregateProvenance?.rating?.asOf;
    if(stamp)change.ratingAsOf=stamp;
  }
  const changed=!same(original,candidate);
  if(changed){
    fail(Object.keys(change).length>3,'Unexpected untracked archive change');
    history.changes.push(change);
  }
  const dashboardOut=changed?json(candidate):dashboardText;
  const historyOut=changed?json(history):historyText;
  const candidateDigest=digest(JSON.stringify([digest(dashboardOut),digest(historyOut)]));
  if(expected.candidate!==undefined)fail(expected.candidate===candidateDigest,'Review digest mismatch');
  return {dashboardOut,historyOut,baseline,candidateDigest,changed,report};
}
