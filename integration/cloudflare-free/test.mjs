import assert from "node:assert/strict";
import {diagnose} from "./worker.mjs";
const req=(path="/diagnostic",method="POST",auth="Bearer fixture-only")=>new Request("https://test.invalid"+path,{method,headers:{authorization:auth}});
const enabled={DIAGNOSTIC_ENABLED:"true",DIAGNOSTIC_TOKEN:"fixture-only"};
let calls=0;
const fake=status=>async (url,options)=>{
 calls++;assert.equal(url,"https://proclubs.ea.com/api/fc/members/stats?platform=common-gen5&clubId=331042");assert.equal(options.method,"GET");assert.equal(options.redirect,"manual");
 return new Response(status===200?"{}":"denied",{status,headers:{"content-type":"application/json"}});
};
assert.equal((await diagnose(req(),{},fake(200))).status,403);
assert.equal((await diagnose(req("/diagnostic","POST","Bearer wrong"),enabled,fake(200))).status,401);
assert.equal((await diagnose(req("/other"),enabled,fake(200))).status,404);
assert.equal((await diagnose(req("/diagnostic","GET"),enabled,fake(200))).status,404);
assert.equal(calls,0);
for(const status of [200,403,429,503,302]){
 const x=await(await diagnose(req(),enabled,fake(status))).json();assert.equal(x.httpStatus,status);assert.equal(x.attempts,1);assert.equal(x.collectionEnabled,false);assert.equal(x.blocked,[403,429].includes(status));
}
assert.equal(calls,5);
const x=await diagnose(req(),enabled,async()=>{throw Error("timeout")});assert.equal(x.status,502);
console.log("FREE_PREFLIGHT_OK: disabled defaults, authorization, fixed destination, one attempt, no redirects, no body persistence, no automatic collection");
