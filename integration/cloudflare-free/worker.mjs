// DOKDO FC free-plan preflight. Status-only and disabled by default.
// This is not an EA proxy or a mechanism to bypass a denied connection.
const ENDPOINT = "https://proclubs.ea.com/api/fc/members/stats?platform=common-gen5&clubId=331042";
const reply = (value,status=200)=>new Response(JSON.stringify(value),{
 status,headers:{"content-type":"application/json","cache-control":"no-store","x-robots-tag":"noindex, nofollow"}
});
export async function diagnose(request, env, upstream=fetch) {
 const url=new URL(request.url);
 if(url.pathname!=="/diagnostic"||request.method!=="POST")return reply({error:"not found"},404);
 if(env.DIAGNOSTIC_ENABLED!=="true"||!env.DIAGNOSTIC_TOKEN)return reply({error:"disabled"},403);
 if(request.headers.get("authorization")!=="Bearer "+env.DIAGNOSTIC_TOKEN)return reply({error:"unauthorized"},401);
 try{
  const r=await upstream(ENDPOINT,{method:"GET",redirect:"manual",signal:AbortSignal.timeout(10000)});
  const type=r.headers.get("content-type")||"";
  if(r.body)await r.body.cancel().catch(()=>{});
  return reply({clubId:331042,httpStatus:r.status,json:type.includes("application/json"),attempts:1,collectionEnabled:false,blocked:r.status===403||r.status===429});
 }catch(e){return reply({clubId:331042,httpStatus:null,error:"connection failed",attempts:1,collectionEnabled:false},502)}
}
export default {fetch(request, env) { return diagnose(request, env); }};
