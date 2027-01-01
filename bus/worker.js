/**
 * Worker for /bus/ on adriendoespostrock.github.io
 * Cloudflare secrets required: IDFM_API_KEY and APP_ACCESS_CODE.
 * Do not commit secret values to GitHub.
 */
const STOPS = {
  cosmo: {
    monitoringRef: "STIF:StopArea:SP:63147:",
    lineRefs: {
      "199": "STIF:Line::C01218:",
      "4503": "STIF:Line::C00691:",
      "4613": "STIF:Line::C00676:",
      "4614": "STIF:Line::C00075:"
    }
  },
  massy: {
    monitoringRef: "STIF:StopArea:SP:63244:",
    lineRefs: {
      "199": "STIF:Line::C01218:",
      "4503": "STIF:Line::C00691:",
      "4613": "STIF:Line::C00676:",
      "4614": "STIF:Line::C00075:"
    }
  }
};
let rateLimitedUntil = 0;
const cors = {
  "Access-Control-Allow-Origin": "https://adriendoespostrock.github.io",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-App-Code",
  "Vary": "Origin"
};
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}})}
function walk(obj,out=[]){if(!obj||typeof obj!=="object")return out;if(Array.isArray(obj)){for(const x of obj)walk(x,out);return out}if(obj.MonitoredCall||obj.MonitoredVehicleJourney||obj.MonitoredStopVisit)out.push(obj);for(const [k,v] of Object.entries(obj))if(k!=="Extensions")walk(v,out);return out}
function extract(data){
 const output=[],seen=new Set()
 for(const visit of walk(data)){
   const journey=visit.MonitoredVehicleJourney
   if(!journey)continue
   const call=journey.MonitoredCall||visit.MonitoredCall||{}
   if(/cancel/i.test(call.DepartureStatus||call.ArrivalStatus||''))continue
   const when=call.ExpectedDepartureTime||call.ExpectedArrivalTime||call.AimedDepartureTime||call.AimedArrivalTime
   const date=new Date(when)
   if(!when||!Number.isFinite(+date)||+date<Date.now()-30000)continue
   const text=x=>[x].flat().map(i=>typeof i==='string'?i:i?.value||'').join(' ').trim()
   const destination=text(journey.DestinationName)||text(journey.DirectionName)||text(journey.JourneyNote)
   const key=date.toISOString()+destination
   if(seen.has(key))continue
   seen.add(key)
   output.push({minutes:Math.max(0,Math.round((+date-Date.now())/60000)),realtime:!!call.ExpectedDepartureTime||!!call.ExpectedArrivalTime,time:date.toISOString(),destination})
 }
 return output.sort((a,b)=>a.time.localeCompare(b.time))
}
function servesDirection(stop,line,destination){
 const d=destination.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ')
 if(stop==='cosmo')return /\bmassy\b/.test(d)||(line==='199'&&d.includes('hopital paris saclay'))
 const targets={'199':['rocade','picasso'],'4503':['porte d etampes'],'4613':['gravigny','la creusiere'],'4614':['polytechnique','vauve']}
 return (targets[line]||[]).some(x=>d.includes(x))
}
export default {async fetch(request,env){
  if(request.method==="OPTIONS")return new Response(null,{headers:cors});
  const url=new URL(request.url);if(url.pathname!=="/api/departures"||request.method!=="GET")return json({error:"Not found"},404);
  if(!env.IDFM_API_KEY||!env.APP_ACCESS_CODE)return json({error:"Configure IDFM_API_KEY et APP_ACCESS_CODE comme secrets Cloudflare."},503);
  if(request.headers.get("X-App-Code")!==env.APP_ACCESS_CODE)return json({error:"Code d’accès incorrect."},401);
  const stopKey=url.searchParams.get("stop"),stop=STOPS[stopKey];if(!Object.hasOwn(STOPS,stopKey))return json({error:"Arrêt inconnu."},400);
  const now=new Date();
  const timeLabel=new Intl.DateTimeFormat("fr-FR",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Paris"}).format(now);
  if(Date.now()<rateLimitedUntil)return json({updated:timeLabel,error:"IDFM limite temporairement les requêtes (429). Réessaie dans environ une minute.",lines:{}});
  const results=[];
  let limited=false;
  for(const [line,lineRef] of Object.entries(stop.lineRefs)){
    if(limited){results.push([line,{error:"En pause après une limitation temporaire d’IDFM (429)."}]);continue}
    try{
      const api=new URL("https://prim.iledefrance-mobilites.fr/marketplace/stop-monitoring");api.searchParams.set("MonitoringRef",stop.monitoringRef);api.searchParams.set("LineRef",lineRef);
      const res=await fetch(api,{headers:{apikey:env.IDFM_API_KEY,Accept:"application/json"}});
      if(res.status===429){
        rateLimitedUntil=Date.now()+60_000;
        limited=true;
        results.push([line,{error:"IDFM limite temporairement les requêtes (429). Réessaie dans environ une minute."}]);
      }else if(!res.ok){
        results.push([line,{error:"Erreur IDFM ("+res.status+")."}]);
      }else{
        const body=await res.json();const deliveries=[body?.Siri?.ServiceDelivery?.StopMonitoringDelivery||[]].flat();const visits=extract(body);const next=visits.filter(x=>servesDirection(stopKey,line,x.destination)).slice(0,3);
        results.push([line,next.length?{minutes:next[0].minutes,realtime:next[0].realtime,destination:next[0].destination,next:next.map(x=>new Intl.DateTimeFormat("fr-FR",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Paris"}).format(new Date(x.time)))}:{error:deliveries.some(v=>v?.ErrorCondition||v?.Status===false)?"Requête refusée par IDFM.":visits.length?"Passages reçus, aucun sens correspondant identifié.":!deliveries.length?"Format IDFM non reconnu.":"Aucun passage à venir annoncé par IDFM."}]);
      }
    }catch{results.push([line,{error:"Impossible de contacter IDFM."}]);}
    await new Promise(resolve=>setTimeout(resolve,750));
  }
  return json({updated:timeLabel,lines:Object.fromEntries(results)});
}};
