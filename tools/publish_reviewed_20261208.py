import json, hashlib, subprocess
from pathlib import Path
from datetime import datetime
root=Path(__file__).resolve().parents[1]
stage=json.loads((root/'data/reviewed/20261208-matches.json').read_text())
assert stage['clubId']==331042 and stage['platform']=='common-gen5'
def load(n):
 p=root/'data'/f'{n}.json'
 assert subprocess.check_output(['git','hash-object',str(p)],text=True).strip()==stage['baseline'][n], 'Baseline changed: '+n
 return p,json.loads(p.read_text())
dp,d=load('dashboard'); hp,h=load('history'); sp,s=load('status')
assert d['clubId']==h['clubId']==s['clubId']==331042
old_ids={str(m['matchId']) for m in d['matches']}
old_count=len(d['matches'])
new=stage['matches']
assert len(new)==10 and len({m['matchId'] for m in new})==10
names={}
for m in d['matches']:
 for p in m.get('players',[])+m.get('opponentPlayers',[]):
  if p.get('nameVerified') is True and p.get('name') and not p['name'].startswith('ID '):
   names.setdefault((str(p.get('clubId')),str(p.get('playerId'))),set()).add(p['name'])
def dt(t):return datetime.fromisoformat(t.replace('Z','+00:00'))
for m in new:
 assert m['matchId'].isdigit() and m['matchId'] not in old_ids
 assert m['clubId']==331042 and m['matchType']=='leagueMatch' and m['opponentId']!=331042 and m['opponentName']
 assert type(m['dnf']) is bool and dt(m['timestamp'])<=dt(stage['observedAt'])
 g,ga=m['goals'],m['goalsAgainst']
 assert type(g)==type(ga)==int and min(g,ga)>=0
 assert m['result']==('win' if g>ga else 'loss' if g<ga else 'draw')
 for key,cid in [('players',331042),('opponentPlayers',m['opponentId'])]:
  rows=m[key]
  assert 0<len(rows)<=11 and len({p['playerId'] for p in rows})==len(rows)
  for p in rows:
   assert p['clubId']==cid and p['matchId']==m['matchId'] and p['timestamp']==m['timestamp']
   if p['nameVerified']: assert names.get((str(cid),str(p['playerId'])))=={p['name']}
   else: assert p['name']=='ID '+str(p['playerId'])
   for k in ['goals','assists','shots','saves','secondsPlayed','minutesPlayed','passesMade','passAttempts','tacklesMade','tackleAttempts','interceptions','yellowCards','redCards','manOfTheMatch','cleanSheet','goalsConceded']:
    if k in p: assert isinstance(p[k],(int,float)) and p[k]>=0
   if 'rating' in p: assert 0<=p['rating']<=10
obs={'asOf':stage['observedAt'],'source':stage['source'],'added':len(new),'scope':stage['scope']}
d['matches'].extend(new)
assert len(d['matches'])==old_count+10
d['manualMatchObservation']=obs
h['changes'].append({'at':stage['observedAt'],'kind':'provider-data-change','source':stage['source'],'matches':new})
s['manualMatchObservation']=obs
def encode(x):return (json.dumps(x,ensure_ascii=False,indent=2)+'\n').encode()
from sync_archive_revision import synchronize
for p,b in [(dp,encode(d)),(hp,encode(h)),(sp,encode(s))]:p.write_bytes(b)
synchronize(dp.parent)
print(f'Verified archive: {old_count} -> {len(d["matches"])}; existing aggregates unchanged; {sum(len(m["players"])+len(m["opponentPlayers"]) for m in new)} player rows.')
