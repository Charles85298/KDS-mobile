import { categories } from './catalog.mjs';
import { adminHtml, adminCss, adminJs } from './admin-ui.mjs';

const serviceMap=new Map(categories.flatMap(c=>c.items.map(x=>[x,c.id])));
serviceMap.set('Other / not sure','other');
const categoryIds=new Set([...categories.map(c=>c.id),'other']);
const requestStatuses=new Set(['new','contacted','scheduled','completed','closed']);
const videoStatuses=new Set(['draft','published','archived']);
const locations=new Set(['Home','Workplace','Roadside','Other']);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VIDEO_ID=/^[A-Za-z0-9_-]{11}$/;
class ApiError extends Error{constructor(status,message){super(message);this.status=status}}
const bad=(message)=>{throw new ApiError(400,message)};
const text=(v,max=100)=>typeof v==='string'?v.trim().slice(0,max):'';
const now=()=>new Date().toISOString();
function headers(type='application/json; charset=utf-8'){
 return new Headers({'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','X-Frame-Options':'DENY'});
}
function json(body,status=200,extra={}){const h=headers();for(const [k,v] of Object.entries(extra))h.set(k,v);return new Response(JSON.stringify(body),{status,headers:h})}
function response(content,type){const h=headers(type);h.set('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' https://i.ytimg.com; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");return new Response(content,{headers:h})}
function permittedOrigin(req,env){
 const origin=req.headers.get('Origin');if(!origin)return null;
 const allowed=[new URL(req.url).origin,...String(env.PUBLIC_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean)];
 return allowed.includes(origin)?origin:null;
}
function cors(req,env,res){
 const origin=permittedOrigin(req,env);if(!origin)return res;
 const h=new Headers(res.headers);h.set('Access-Control-Allow-Origin',origin);h.set('Vary','Origin');h.set('Access-Control-Allow-Methods','GET, POST, OPTIONS');h.set('Access-Control-Allow-Headers','Content-Type');h.set('Access-Control-Max-Age','600');return new Response(res.body,{status:res.status,headers:h});
}
async function bodyJson(req){
 if(!req.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))throw new ApiError(415,'Expected JSON.');
 const announced=Number(req.headers.get('Content-Length')||0);if(announced>16000)throw new ApiError(413,'Request is too large.');
 const raw=await req.text();if(raw.length>16000)throw new ApiError(413,'Request is too large.');
 try{const data=JSON.parse(raw);if(!data||typeof data!=='object'||Array.isArray(data))bad('Invalid request.');return data}catch(e){if(e instanceof ApiError)throw e;bad('Invalid JSON.')}
}
function validDate(v){if(!v)return true;if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return !Number.isNaN(+d)&&d.toISOString().slice(0,10)===v}
function validateRequest(data){
 if(data.website)bad('Unable to process the request.');
 const id=text(data.request_id,80),name=text(data.name,100),phone=text(data.phone,40),email=text(data.email,254),zip=text(data.zip,10),city=text(data.city,100),vehicle=text(data.vehicle,120),service=text(data.service,150),date=text(data.date,10),notes=text(data.notes,2000),location=text(data.location,20),contact=text(data.contact_method,10);
 const year=Number(data.year);
 if(!UUID.test(id))bad('Invalid request reference.');
 if(name.length<2)bad('Enter your full name.');
 if(!/^[+\d().\-\s]{7,40}$/.test(phone)||phone.replace(/\D/g,'').length<7)bad('Enter a valid phone number.');
 if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))bad('Enter a valid email address.');
 if(!/^\d{5}(-\d{4})?$/.test(zip))bad('Enter a valid ZIP code.');
 if(!Number.isInteger(year)||year<1900||year>new Date().getFullYear()+2||vehicle.length<2)bad('Enter the vehicle year, make, and model.');
 if(!serviceMap.has(service))bad('Select a valid service.');
 if(!locations.has(location)||!['phone','email'].includes(contact))bad('Select a contact method and service location.');
 if(contact==='email'&&!email)bad('Enter an email address for email contact.');
 if(!validDate(date)||(date&&date<new Date(Date.now()-86400000).toISOString().slice(0,10)))bad('Choose a valid future date.');
 if(data.consent!=='yes')bad('Please agree to be contacted about the service request.');
 return {id,name,phone,email:email||null,zip,city:city||null,year,vehicle,service,category:serviceMap.get(service),date:date||null,location,contact,notes:notes||null,token:text(data.turnstile_token,2048)};
}
async function verifyTurnstile(token,req,env){
 if(!env.TURNSTILE_SECRET)throw new ApiError(503,'Online requests are not configured yet. Please try again later.');
 if(!token)bad('Complete the security check.');
 const params=new URLSearchParams({secret:env.TURNSTILE_SECRET,response:token});
 const ip=req.headers.get('CF-Connecting-IP');if(ip)params.set('remoteip',ip);
 let result;try{const r=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:params});if(!r.ok)throw Error();result=await r.json()}catch{throw new ApiError(503,'Security verification is unavailable. Please try again.')}
 if(!result.success)bad('Security verification failed or expired. Please try again.');
 const expected=new URL(req.headers.get('Origin')||req.url).hostname;
 if(result.hostname!==expected)bad('Security verification does not match this website.');
}
async function submitRequest(req,env){
 if(!permittedOrigin(req,env))throw new ApiError(403,'Request origin not allowed.');
 const data=validateRequest(await bodyJson(req));
 await verifyTurnstile(data.token,req,env);
 // Client-selected UUID provides retry idempotency, and never contains customer data.
 const reference='KDS-'+data.id.replace(/-/g,'').slice(0,16).toUpperCase();
 await env.DB.prepare('INSERT INTO service_requests (id,reference,name,phone,email,zip,city,vehicle_year,vehicle,service,category,preferred_date,location,contact_method,notes,consent) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1) ON CONFLICT(id) DO NOTHING').bind(data.id,reference,data.name,data.phone,data.email,data.zip,data.city,data.year,data.vehicle,data.service,data.category,data.date,data.location,data.contact,data.notes).run();
 return json({ok:true,reference},201);
}
function fromBase64Url(x){const raw=atob(x.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(x.length/4)*4,'='));return Uint8Array.from(raw,c=>c.charCodeAt(0))}
function jsonPart(x){return JSON.parse(new TextDecoder().decode(fromBase64Url(x)))}
let keyCache={issuer:'',keys:[],expires:0};
async function getKeys(issuer,force=false){
 if(!force&&keyCache.issuer===issuer&&keyCache.expires>Date.now())return keyCache.keys;
 const r=await fetch(issuer+'/cdn-cgi/access/certs',{headers:{Accept:'application/json'}});
 if(!r.ok)throw Error('Key discovery failed');const j=await r.json();if(!Array.isArray(j.keys))throw Error('Invalid key response');
 keyCache={issuer,keys:j.keys,expires:Date.now()+300000};return j.keys;
}
async function adminIdentity(req,env){
 const issuer=String(env.ACCESS_TEAM_DOMAIN||'').replace(/\/+$/,'');
 const aud=String(env.ACCESS_AUD||'');
 const allowed=String(env.ADMIN_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
 if(!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/i.test(issuer)||!aud||!allowed.length)throw new ApiError(503,'Staff access has not been configured.');
 const token=req.headers.get('Cf-Access-Jwt-Assertion');
 if(!token||token.length>12000)throw new ApiError(401,'Sign in through Cloudflare Access.');
 try{
 const parts=token.split('.');if(parts.length!==3)throw Error();const h=jsonPart(parts[0]),p=jsonPart(parts[1]);const seconds=Date.now()/1000;
 if(h.alg!=='RS256'||typeof h.kid!=='string'||p.iss!==issuer||!(Array.isArray(p.aud)?p.aud.includes(aud):p.aud===aud)||!Number.isFinite(p.exp)||seconds>=p.exp||p.nbf&&seconds<p.nbf||p.iat&&seconds+60<p.iat)throw Error();
 let keys=await getKeys(issuer);let jwk=keys.find(k=>k.kid===h.kid&&k.kty==='RSA');if(!jwk){keys=await getKeys(issuer,true);jwk=keys.find(k=>k.kid===h.kid&&k.kty==='RSA')}
 if(!jwk)throw Error();
 const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,fromBase64Url(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1])))throw Error();
 const email=String(p.email||'').toLowerCase();if(!allowed.includes(email))throw Error();return email
 }catch{throw new ApiError(403,'Staff authentication failed.')}
}
function requireSameOrigin(req){if(req.headers.get('Origin')!==new URL(req.url).origin)throw new ApiError(403,'Invalid request origin.')}
function activity(env,actor,action,entity,id){return env.DB.prepare('INSERT INTO activity_log (actor,action,entity,entity_id) VALUES (?,?,?,?)').bind(actor,action,entity,id)}
function youtubeId(value){
 if(VIDEO_ID.test(value))return value;
 try{const u=new URL(value),host=u.hostname.toLowerCase();if(!['https:','http:'].includes(u.protocol))return null;let id;
 if(host==='youtu.be')id=u.pathname.split('/')[1];else if(['youtube.com','www.youtube.com','m.youtube.com','youtube-nocookie.com','www.youtube-nocookie.com'].includes(host)){const p=u.pathname.split('/');id=p[1]==='watch'?u.searchParams.get('v'):['shorts','embed','live'].includes(p[1])?p[2]:null}
 return VIDEO_ID.test(id||'')?id:null
 }catch{return null}
}
function validateVideo(data){
 const title=text(data.title,150),description=text(data.description,2000),category=text(data.category,40),type=text(data.type,10),status=text(data.status,12),youtube_id=youtubeId(text(data.youtube_url,500));
 if(!title||!youtube_id)bad('Enter a title and a valid YouTube link.');
 if(!['video','short'].includes(type)||!categoryIds.has(category)||!videoStatuses.has(status))bad('Select a valid category, video type, and status.');
 return {title,description,category,type,status,youtube_id}
}
async function adminApi(req,env,url,actor){
 const path=url.pathname;
 if(req.method!=='GET')requireSameOrigin(req);
 if(req.method==='GET'&&path==='/api/admin/requests'){
 const status=url.searchParams.get('status')||'all';if(status!=='all'&&!requestStatuses.has(status))bad('Invalid status.');
 const rawPage=Number(url.searchParams.get('page')||1),page=Number.isInteger(rawPage)?Math.max(1,Math.min(rawPage,10000)):1;
 const where=status==='all'?'':' WHERE status=?';const params=status==='all'?[]:[status];
 const result=await env.DB.prepare('SELECT * FROM service_requests'+where+' ORDER BY created_at DESC LIMIT 50 OFFSET ?').bind(...params,(page-1)*50).all();
 const count=await env.DB.prepare('SELECT COUNT(*) AS total FROM service_requests'+where).bind(...params).first();
 return json({requests:result.results||[],total:count.total,page});
 }
 if(req.method==='PATCH'&&/^\/api\/admin\/requests\/[0-9a-f-]+$/i.test(path)){
 const id=path.split('/').pop();if(!UUID.test(id))bad('Invalid request.');
 const data=await bodyJson(req);if(!requestStatuses.has(data.status))bad('Invalid status.');
 const exists=await env.DB.prepare('SELECT id FROM service_requests WHERE id=?').bind(id).first();if(!exists)throw new ApiError(404,'Request not found.');
 await env.DB.batch([env.DB.prepare('UPDATE service_requests SET status=?,updated_at=? WHERE id=?').bind(data.status,now(),id),activity(env,actor,'Updated status to '+data.status,'request',id)]);
 return json({ok:true})
 }
 if(req.method==='DELETE'&&/^\/api\/admin\/requests\/[0-9a-f-]+$/i.test(path)){
 const id=path.split('/').pop();if(!UUID.test(id))bad('Invalid request.');
 const exists=await env.DB.prepare('SELECT id FROM service_requests WHERE id=?').bind(id).first();if(!exists)throw new ApiError(404,'Request not found.');
 await env.DB.batch([env.DB.prepare('DELETE FROM service_requests WHERE id=?').bind(id),activity(env,actor,'Deleted request','request',id)]);
 return json({ok:true})
 }
 if(req.method==='GET'&&path==='/api/admin/videos'){
 const r=await env.DB.prepare('SELECT * FROM videos ORDER BY created_at DESC LIMIT 500').all();return json({videos:r.results||[]});
 }
 if(req.method==='POST'&&path==='/api/admin/videos'){
 const v=validateVideo(await bodyJson(req)),id=crypto.randomUUID();
 if(await env.DB.prepare('SELECT id FROM videos WHERE youtube_id=?').bind(v.youtube_id).first())throw new ApiError(409,'This YouTube video is already in the library.');
 await env.DB.batch([env.DB.prepare('INSERT INTO videos(id,title,description,youtube_id,type,category,status,published_at) VALUES(?,?,?,?,?,?,?,?)').bind(id,v.title,v.description,v.youtube_id,v.type,v.category,v.status,v.status==='published'?now():null),activity(env,actor,'Added '+v.status+' video','video',id)]);
 return json({ok:true,id},201)
 }
 if(/^\/api\/admin\/videos\/[0-9a-f-]+$/i.test(path)){
 const id=path.split('/').pop();if(!UUID.test(id))bad('Invalid video.');
 const old=await env.DB.prepare('SELECT id,status,published_at FROM videos WHERE id=?').bind(id).first();if(!old)throw new ApiError(404,'Video not found.');
 if(req.method==='PATCH'){
 const v=validateVideo(await bodyJson(req));if(await env.DB.prepare('SELECT id FROM videos WHERE youtube_id=? AND id<>?').bind(v.youtube_id,id).first())throw new ApiError(409,'This YouTube video is already in the library.');
 const published=v.status==='published'?(old.status==='published'?old.published_at:now()):null;
 await env.DB.batch([env.DB.prepare('UPDATE videos SET title=?,description=?,youtube_id=?,type=?,category=?,status=?,published_at=?,updated_at=? WHERE id=?').bind(v.title,v.description,v.youtube_id,v.type,v.category,v.status,published,now(),id),activity(env,actor,'Updated '+v.status+' video','video',id)]);return json({ok:true})
 }
 if(req.method==='DELETE'){
 await env.DB.batch([env.DB.prepare('DELETE FROM videos WHERE id=?').bind(id),activity(env,actor,'Deleted video','video',id)]);return json({ok:true})
 }
 }
 if(req.method==='GET'&&path==='/api/admin/activity'){
 const r=await env.DB.prepare('SELECT actor,action,entity,entity_id,created_at FROM activity_log ORDER BY id DESC LIMIT 100').all();return json({activity:r.results||[]})
 }
 if(req.method==='GET'&&path==='/api/admin/me')return json({email:actor,categories:categories.map(({id,title})=>({id,title}))});
 return json({error:'Not found.'},404)
}
async function handle(req,env){
 const url=new URL(req.url),path=url.pathname;
 const publicApi=path==='/api/requests'||path==='/api/videos';
 try{
 if(publicApi&&req.method==='OPTIONS'){if(!permittedOrigin(req,env))throw new ApiError(403,'Origin not permitted.');return cors(req,env,new Response(null,{status:204}))}
 if(req.method==='GET'&&path==='/api/videos'){
 const r=await env.DB.prepare("SELECT id,title,description,youtube_id,type,category,published_at FROM videos WHERE status='published' ORDER BY published_at DESC LIMIT 100").all();
 return cors(req,env,json({videos:r.results||[]}))
 }
 if(req.method==='POST'&&path==='/api/requests')return cors(req,env,await submitRequest(req,env));
 if(path==='/admin'||path.startsWith('/admin/')||path==='/api/admin'||path.startsWith('/api/admin/')){
 const actor=await adminIdentity(req,env);
 if(path.startsWith('/api/'))return await adminApi(req,env,url,actor);
 if(req.method!=='GET')throw new ApiError(405,'Method not allowed.');
 if(path==='/admin'||path==='/admin/')return response(adminHtml,'text/html; charset=utf-8');
 if(path==='/admin/style.css')return response(adminCss,'text/css; charset=utf-8');
 if(path==='/admin/app.js')return response(adminJs,'text/javascript; charset=utf-8');
 return json({error:'Not found.'},404)
 }
 if(path.startsWith('/api/'))return json({error:'Not found.'},404);
 if(env.ASSETS)return env.ASSETS.fetch(req);
 return json({error:'Not found.'},404);
 }catch(e){const res=json({error:e instanceof ApiError?e.message:'Unable to process the request. Please try again.'},e instanceof ApiError?e.status:500);return publicApi?cors(req,env,res):res}
}
export default {fetch:handle};
export {validateRequest,validateVideo,youtubeId,adminIdentity};
