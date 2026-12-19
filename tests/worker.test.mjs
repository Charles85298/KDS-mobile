import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker,{validateRequest,youtubeId} from '../worker/index.mjs';
import {categories} from '../worker/catalog.mjs';

const sqlite=new DatabaseSync(':memory:');
sqlite.exec(readFileSync(new URL('../migrations/0001_initial.sql',import.meta.url),'utf8'));
class Stmt {
 constructor(sql,args=[]){this.sql=sql;this.args=args}
 bind(...args){return new Stmt(this.sql,args)}
 async run(){return sqlite.prepare(this.sql).run(...this.args)}
 async first(){return sqlite.prepare(this.sql).get(...this.args)||null}
 async all(){return {results:sqlite.prepare(this.sql).all(...this.args)}}
}
const DB={prepare:sql=>new Stmt(sql),async batch(stmts){sqlite.exec('BEGIN');try{const r=[];for(const s of stmts)r.push(await s.run());sqlite.exec('COMMIT');return r}catch(e){sqlite.exec('ROLLBACK');throw e}}};
const env={DB,TURNSTILE_SECRET:'test-secret',ACCESS_TEAM_DOMAIN:'https://example.cloudflareaccess.com',ACCESS_AUD:'test-audience',ADMIN_EMAILS:'staff@example.com',PUBLIC_ORIGINS:'https://preview.example.com'};
const host='https://kds.example.com';
const originalFetch=globalThis.fetch;
let token,publicJwk;
const b64=x=>Buffer.from(typeof x==='string'?x:JSON.stringify(x)).toString('base64url');
before(async()=>{
 const key=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 publicJwk=await crypto.subtle.exportKey('jwk',key.publicKey);publicJwk.kid='key1';
 const p1=b64({alg:'RS256',kid:'key1'}),p2=b64({iss:env.ACCESS_TEAM_DOMAIN,aud:[env.ACCESS_AUD],email:'staff@example.com',exp:Math.floor(Date.now()/1000)+600,iat:Math.floor(Date.now()/1000)});
 const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key.privateKey,new TextEncoder().encode(p1+'.'+p2));token=p1+'.'+p2+'.'+Buffer.from(sig).toString('base64url');
 globalThis.fetch=async(url,options)=>{
 if(String(url).includes('siteverify'))return Response.json({success:options.body.get('response')==='valid-token',hostname:'kds.example.com'});
 if(String(url).includes('/cdn-cgi/access/certs'))return Response.json({keys:[publicJwk]});
 throw Error('Unexpected network call in test: '+url)
 }
});
after(()=>{globalThis.fetch=originalFetch;sqlite.close()});
function req(path,method='GET',body,auth=false,origin=host){
 const headers={};if(origin)headers.Origin=origin;if(auth)headers['Cf-Access-Jwt-Assertion']=token;if(body!==undefined)headers['Content-Type']='application/json';
 return worker.fetch(new Request(host+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)}),env)
}
const sample={request_id:'42527172-30cf-4e3c-9d71-d32a7e2a77eb',name:'Test Customer',phone:'555-010-1234',email:'test@example.com',zip:'85001',city:'Phoenix',year:'2020',vehicle:'Toyota Camry',service:'Brake pad and rotor replacement',date:'',location:'Home',contact_method:'phone',notes:'Sample only',consent:'yes',website:'',turnstile_token:'valid-token'};
let videoId;
test('69 services and eight categories are retained',()=>{assert.equal(categories.length,8);assert.equal(categories.flatMap(c=>c.items).length,69);assert.equal(validateRequest(sample).category,'brakes')});
test('invalid service request rejected',async()=>{const res=await req('/api/requests','POST',{...sample,service:'not-a-real-service'});assert.equal(res.status,400)});
test('unapproved origin and invalid Turnstile rejected',async()=>{assert.equal((await req('/api/requests','POST',sample,false,'https://bad.example')).status,403);assert.equal((await req('/api/requests','POST',{...sample,turnstile_token:'invalid'})).status,400)});
test('valid request persists, returns same reference on retry',async()=>{let r=await req('/api/requests','POST',sample);assert.equal(r.status,201);const a=await r.json();assert.match(a.reference,/^KDS-/);r=await req('/api/requests','POST',sample);assert.equal(r.status,201);assert.equal((await r.json()).reference,a.reference);assert.equal(sqlite.prepare('SELECT count(*) AS n FROM service_requests').get().n,1)});
test('requests are not available without Access token',async()=>{assert.equal((await req('/api/admin/requests')).status,401);assert.equal((await req('/admin')).status,401);assert.equal((await req('/api/requests')).status,404)});
test('authorized staff loads requests, updates status, and records activity',async()=>{const list=await req('/api/admin/requests','GET',undefined,true);assert.equal(list.status,200);assert.equal((await list.json()).requests[0].name,'Test Customer');assert.equal((await req('/api/admin/requests/'+sample.request_id,'PATCH',{status:'scheduled'},true)).status,200);assert.equal(sqlite.prepare('SELECT status FROM service_requests WHERE id=?').get(sample.request_id).status,'scheduled');assert.equal(sqlite.prepare('SELECT * FROM activity_log').all().length,1)});
test('cross-origin staff writes are blocked',async()=>{assert.equal((await req('/api/admin/requests/'+sample.request_id,'PATCH',{status:'closed'},true,'https://bad.example')).status,403)});
test('YouTube URL validation supports regular links, Shorts, and short links',()=>{assert.equal(youtubeId('https://www.youtube.com/watch?v=abcdefghijk'),'abcdefghijk');assert.equal(youtubeId('https://youtube.com/shorts/abcdefghijk'),'abcdefghijk');assert.equal(youtubeId('https://youtu.be/abcdefghijk?t=10'),'abcdefghijk');assert.equal(youtubeId('https://youtube.com.attacker.test/watch?v=abcdefghijk'),null)});
test('staff can publish a video; public list excludes drafts and archives',async()=>{const v={title:'Demo repair',description:'Sample',youtube_url:'https://www.youtube.com/watch?v=abcdefghijk',category:'brakes',type:'video',status:'draft'};let r=await req('/api/admin/videos','POST',v,true);assert.equal(r.status,201);videoId=(await r.json()).id;assert.equal((await (await req('/api/videos')).json()).videos.length,0);r=await req('/api/admin/videos/'+videoId,'PATCH',{...v,status:'published'},true);assert.equal(r.status,200);let list=await (await req('/api/videos')).json();assert.equal(list.videos.length,1);assert.equal(list.videos[0].youtube_id,'abcdefghijk');assert.equal((await req('/api/admin/videos/'+videoId,'PATCH',{...v,status:'archived'},true)).status,200);assert.equal((await (await req('/api/videos')).json()).videos.length,0);assert.equal((await req('/api/admin/videos/'+videoId,'DELETE',undefined,true)).status,200)});
test('staff can remove a customer request',async()=>{assert.equal((await req('/api/admin/requests/'+sample.request_id,'DELETE',undefined,true)).status,200);assert.equal(sqlite.prepare('SELECT count(*) AS n FROM service_requests').get().n,0)});
test('admin portal HTML and scripts are guarded and valid',async()=>{const html=await req('/admin','GET',undefined,true);assert.equal(html.status,200);assert.match(await html.text(),/KDS Mobile 23/);const js=await req('/admin/app.js','GET',undefined,true);assert.equal(js.status,200);new Function(await js.text())});
test('unconfigured anti-spam and auth block use',async()=>{const r=await worker.fetch(new Request(host+'/api/requests',{method:'POST',headers:{Origin:host,'Content-Type':'application/json'},body:JSON.stringify(sample)}),{...env,TURNSTILE_SECRET:''});assert.equal(r.status,503);const unauthorized=await worker.fetch(new Request(host+'/admin'),{...env,ACCESS_AUD:''});assert.equal(unauthorized.status,503)});
