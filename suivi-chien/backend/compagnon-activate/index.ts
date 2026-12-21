import { createClient } from 'npm:@supabase/supabase-js@2.95.0';
const origin='https://adriendoespostrock.github.io';
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type, apikey','Cache-Control':'no-store','Vary':'Origin'};
function result(status:number,value:Record<string,unknown>){return new Response(JSON.stringify(value),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8'}})}
function hex(buf:ArrayBuffer){return Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,'0')).join('')}
Deno.serve(async(req)=>{
 if(req.headers.get('origin')!==origin)return result(403,{error:'Accès refusé.'});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return result(405,{error:'Méthode refusée.'});
 try{
  const {token,password}=await req.json();
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)||typeof password!=='string'||password.length<12||new TextEncoder().encode(password).length>72)return result(400,{error:'Invitation ou mot de passe invalide (12 caractères minimum, 72 octets maximum).'});
  const modern=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}');
  const key=modern.default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
  const client=createClient(Deno.env.get('SUPABASE_URL')||'',key,{auth:{persistSession:false,autoRefreshToken:false}});
  const hash=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)));
  const now=new Date().toISOString();
  // Réservation atomique du lien ; une seule requête peut obtenir l'invitation.
  const {data:invite,error:claimError}=await client.from('dog_med_invites').update({claimed_at:now}).eq('token_hash',hash).is('claimed_at',null).gt('expires_at',now).select('email,display_name').maybeSingle();
  if(claimError)return result(503,{error:'Service indisponible. Réessayez plus tard.'});
  if(!invite)return result(400,{error:'Cette invitation a expiré ou a déjà été utilisée.'});
  const unlock=()=>client.from('dog_med_invites').update({claimed_at:null}).eq('token_hash',hash).eq('claimed_at',now);
  const {data:created,error:createError}=await client.auth.admin.createUser({email:invite.email,password,email_confirm:true});
  if(createError||!created.user){await unlock();return result(400,{error:'Impossible d’activer ce compte. Choisissez un autre mot de passe ou contactez Adrien.'})}
  const {error:memberError}=await client.from('dog_med_members').insert({user_id:created.user.id,display_name:invite.display_name});
  if(memberError){
   const {error:rollbackError}=await client.auth.admin.deleteUser(created.user.id);
   if(!rollbackError)await unlock();
   return result(503,{error:'Activation interrompue. Réessayez ou contactez Adrien.'});
  }
  return result(200,{ok:true,email:invite.email});
 }catch{return result(400,{error:'Impossible de traiter cette activation.'});}
});