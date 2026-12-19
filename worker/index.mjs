import { categories } from './catalog.mjs';
import { adminHtml, adminCss, adminJs } from './admin-ui.mjs';

const categoryIds=new Set([...categories.map(c=>c.id),'other']);
const videoStatuses=new Set(['draft','published','archived']);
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
 const publicApi=path==='/api/videos';
 try{
 if(publicApi&&req.method==='OPTIONS'){if(!permittedOrigin(req,env))throw new ApiError(403,'Origin not permitted.');return cors(req,env,new Response(null,{status:204}))}
 if(req.method==='GET'&&path==='/api/videos'){
 const r=await env.DB.prepare("SELECT id,title,description,youtube_id,type,category,published_at FROM videos WHERE status='published' ORDER BY published_at DESC LIMIT 100").all();
 return cors(req,env,json({videos:r.results||[]}))
 }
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
export {validateVideo,youtubeId,adminIdentity};
