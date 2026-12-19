import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker,{validateVideo,youtubeId} from '../worker/index.mjs';
import {categories} from '../worker/catalog.mjs';

const sqlite=new DatabaseSync(':memory:');
const schema=readFileSync(new URL('../migrations/0001_initial.sql',import.meta.url),'utf8');
sqlite.exec(schema); sqlite.exec(schema); // The dashboard initialization is safe to rerun.
class Stmt {
 constructor(sql,args=[]){this.sql=sql;this.args=args}
 bind(...args){return new Stmt(this.sql,args)}
 async run(){return sqlite.prepare(this.sql).run(...this.args)}
 async first(){return sqlite.prepare(this.sql).get(...this.args)||null}
 async all(){return {results:sqlite.prepare(this.sql).all(...this.args)}}
}
const DB={prepare:sql=>new Stmt(sql),async batch(stmts){sqlite.exec('BEGIN');try{const r=[];for(const s of stmts)r.push(await s.run());sqlite.exec('COMMIT');return r}catch(e){sqlite.exec('ROLLBACK');throw e}}};
const env={DB,ACCESS_TEAM_DOMAIN:'https://example.cloudflareaccess.com',ACCESS_AUD:'test-audience',ADMIN_EMAILS:'staff@example.com',PUBLIC_ORIGINS:'https://preview.example.com'};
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
 if(String(url).includes('/cdn-cgi/access/certs'))return Response.json({keys:[publicJwk]});
 throw Error('Unexpected network call in test: '+url)
 }
});
after(()=>{globalThis.fetch=originalFetch;sqlite.close()});
function req(path,method='GET',body,auth=false,origin=host){
 const headers={};if(origin)headers.Origin=origin;if(auth)headers['Cf-Access-Jwt-Assertion']=token;if(body!==undefined)headers['Content-Type']='application/json';
 return worker.fetch(new Request(host+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)}),env)
}
let videoId;
test('YouTube URL validation supports regular links, Shorts, and short links',()=>{assert.equal(youtubeId('https://www.youtube.com/watch?v=abcdefghijk'),'abcdefghijk');assert.equal(youtubeId('https://youtube.com/shorts/abcdefghijk'),'abcdefghijk');assert.equal(youtubeId('https://youtu.be/abcdefghijk?t=10'),'abcdefghijk');assert.equal(youtubeId('https://youtube.com.attacker.test/watch?v=abcdefghijk'),null)});
test('staff can publish a video; public list excludes drafts and archives',async()=>{const v={title:'Demo repair',description:'Sample',youtube_url:'https://www.youtube.com/watch?v=abcdefghijk',category:'brakes',type:'video',status:'draft'};let r=await req('/api/admin/videos','POST',v,true);assert.equal(r.status,201);videoId=(await r.json()).id;assert.equal((await (await req('/api/videos')).json()).videos.length,0);r=await req('/api/admin/videos/'+videoId,'PATCH',{...v,status:'published'},true);assert.equal(r.status,200);let list=await (await req('/api/videos')).json();assert.equal(list.videos.length,1);assert.equal(list.videos[0].youtube_id,'abcdefghijk');assert.equal((await req('/api/admin/videos/'+videoId,'PATCH',{...v,status:'archived'},true)).status,200);assert.equal((await (await req('/api/videos')).json()).videos.length,0);assert.equal((await req('/api/admin/videos/'+videoId,'DELETE',undefined,true)).status,200)});
test('admin portal HTML and scripts are guarded and valid',async()=>{const html=await req('/admin','GET',undefined,true);assert.equal(html.status,200);assert.match(await html.text(),/KDS Mobile 23/);const js=await req('/admin/app.js','GET',undefined,true);assert.equal(js.status,200);new Function(await js.text())});

test('all admin and write operations deny access before configuration or valid authentication',async()=>{
 for(const path of ['/admin','/admin/app.js','/api/admin/videos','/api/admin/activity']){
   assert.equal((await req(path)).status,401);
   assert.equal((await worker.fetch(new Request(host+path,{headers:{'Cf-Access-Jwt-Assertion':token}}),{...env,ACCESS_AUD:''})).status,503);
 }
 assert.equal((await req('/api/admin/videos','POST',{},false)).status,401);
 const forged=token.split('.').slice(0,2).join('.')+'.invalid';
 assert.equal((await worker.fetch(new Request(host+'/api/admin/videos',{headers:{'Cf-Access-Jwt-Assertion':forged}}),env)).status,403);
 assert.equal((await worker.fetch(new Request(host+'/admin',{headers:{'Cf-Access-Jwt-Assertion':token}}),{...env,ADMIN_EMAILS:'someone@example.com'})).status,403);
 assert.equal((await req('/api/admin/videos','POST',{},true,'https://bad.example')).status,403);
});
test('duplicate video detection, invalid link rejection, Shorts, and activity logs',async()=>{
 const v={title:'A/C repair',description:'',youtube_url:'https://youtube.com/shorts/1234567890a',category:'ac',type:'short',status:'published'};
 assert.equal((await req('/api/admin/videos','POST',{...v,youtube_url:'https://example.com/video'},true)).status,400);
 const res=await req('/api/admin/videos','POST',v,true);assert.equal(res.status,201);
 const {id}=await res.json();
 assert.equal((await req('/api/admin/videos','POST',v,true)).status,409);
 const publicList=await (await req('/api/videos')).json();
 assert.equal(publicList.videos.length,1);assert.equal(publicList.videos[0].type,'short');
 const log=await (await req('/api/admin/activity','GET',undefined,true)).json();
 assert.equal(log.activity[0].actor,'staff@example.com');
 assert.equal(log.activity[0].entity_id,id);
 assert.equal((await req('/api/admin/videos/'+id,'DELETE',undefined,true)).status,200);
 assert.equal((await (await req('/api/videos')).json()).videos.length,0);
});
test('public homepage and assets stay available; no customer database routes are introduced',async()=>{
 const mock={...env,ASSETS:{fetch:async request=>new Response('static '+new URL(request.url).pathname)}};
 assert.equal(await (await worker.fetch(new Request(host+'/'),mock)).text(),'static /');
 assert.equal(await (await worker.fetch(new Request(host+'/assets/logo-mark.png'),mock)).text(),'static /assets/logo-mark.png');
 assert.equal((await req('/api/requests','POST',{})).status,404);
 assert.equal((await req('/api/admin/requests','GET',undefined,true)).status,404);
});
test('video-only portal does not expose unused customer request UI',async()=>{
 const html=await (await req('/admin','GET',undefined,true)).text();
 assert.match(html,/Video Library/);assert.match(html,/YouTube link/);assert.doesNotMatch(html,/Service Requests/);
 const js=await (await req('/admin/app.js','GET',undefined,true)).text();
 assert.doesNotMatch(js,/loadRequests|request-dialog/);
 new Function(js);
});
