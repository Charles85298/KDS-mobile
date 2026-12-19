'use strict';
const icons={
 phone:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2 18.7 18.7 0 0 1-8.2-2.9 18.5 18.5 0 0 1-5.7-5.7A18.7 18.7 0 0 1 3 5.1 2 2 0 0 1 5 3h3a2 2 0 0 1 2 1.7l.6 3a2 2 0 0 1-.6 2l-1.3 1.2a15 15 0 0 0 4.4 4.4l1.2-1.3a2 2 0 0 1 2-.6l3 .6a2 2 0 0 1 1.7 2z"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M7 14h2m3 0h2m3 0h1M7 17h2m3 0h2"/>',
 pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Z" fill="currentColor" stroke="none"/><circle cx="12" cy="10" r="3" fill="#111b24" stroke="none"/>',
 gear:'<path d="m10 2-1 3-2 1-3-.3L2 9l2 2v2l-2 2 2 3.3 3-.3 2 1 1 3h4l1-3 2-1 3 .3L22 15l-2-2v-2l2-2-2-3.3-3 .3-2-1-1-3Z" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="4" fill="#111b24" stroke="none"/>',
 shield:'<path d="M12 22s8-3.8 8-10V5l-8-3-8 3v7c0 6.2 8 10 8 10Z"/><path d="m8.5 12 2.5 2.6 5-5.2"/>',
 wrench:'<path d="M14.6 6.2a6 6 0 0 0-7.1 7.2l-5.2 5.2a2.2 2.2 0 1 0 3.1 3.1l5.2-5.2a6 6 0 0 0 7.2-7.1L14 13l-3-3 3.6-3.8Z" fill="currentColor" stroke="none"/>',
 check:'<path d="m5 12 4 4L19 6"/>',
 map:'<path d="m3 7 6-3 6 3 6-3v16l-6 3-6-3-6 3Z"/><path d="M9 4v16m6-13v16"/><path d="M16 7c0 2.7-4 6.3-4 6.3S8 9.7 8 7a4 4 0 1 1 8 0Z" fill="currentColor" stroke="white"/><circle cx="12" cy="7" r="1" fill="white" stroke="none"/>',
 mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
 chevron:'<path d="m6 9 6 6 6-6"/>',
 x:'<path d="m6 6 12 12M18 6 6 18"/>',
 menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
 copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
};
function drawIcons(root=document){root.querySelectorAll('[data-icon]').forEach(el=>{let k=el.dataset.icon;if(!icons[k])return;el.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg>';});}
const grid=document.querySelector('#service-grid'),menu=document.querySelector('#services-menu'),select=document.querySelector('#booking-service');
for(const cat of categories){
 const card=document.createElement('button');card.type='button';card.className='service-card';card.setAttribute('aria-label','View '+cat.full+' services');card.innerHTML='<img src="assets/'+cat.id+'.png" alt=""><h3>'+cat.title+'</h3><p>'+cat.summary+'</p>';card.addEventListener('click',()=>renderDetails(cat));grid.append(card);
 const item=document.createElement('button');item.type='button';item.textContent=cat.full;item.addEventListener('click',()=>{closeMenu();closeMobile();renderDetails(cat);});menu.append(item);
}
const repairOptions=Object.freeze([
 'Air conditioner',
 'Brake pads and rotors',
 'Alternator replacement',
 'Starter replacement',
 'Spark plug replacement',
 'Check engine light diagnostics',
 'Battery replacement',
 'Serpentine belt replacement',
 'Pre-purchase vehicle inspection',
 'Oil and filter change',
 'Ignition coil replacement',
 'Other or Unknown Issue'
]);
for(const repair of repairOptions){
 const option=document.createElement('option');option.value=repair;option.textContent=repair;select.append(option);
}
// Keep the email selections literal; translate changed labels for the existing D1 API.
const legacyRepairLabels={'Air conditioner':'AC system diagnostics','Brake pads and rotors':'Brake pad and rotor replacement','Other or Unknown Issue':'Other / not sure'};
function matchingRepairOption(repair,categoryId){
 if(repairOptions.includes(repair))return repair;
 if(categoryId==='ac')return 'Air conditioner';
 if(repair==='Brake pad replacement'||repair==='Brake pad and rotor replacement')return 'Brake pads and rotors';
 if(repair==='Emergency battery replacement')return 'Battery replacement';
 return 'Other or Unknown Issue';
}
let autoRepairNote='';
function preselectRepair(repair,categoryId){
 const notes=document.querySelector('#booking-form textarea[name="notes"]');
 if(autoRepairNote&&notes.value.startsWith(autoRepairNote+'\n'))notes.value=notes.value.slice(autoRepairNote.length+1);
 else if(autoRepairNote&&notes.value===autoRepairNote)notes.value='';
 autoRepairNote='';
 const choice=matchingRepairOption(repair,categoryId);
 select.value=choice;
 if(choice!==repair){
  const note='Specific repair: '+repair;
  if(note.length+(notes.value?1+notes.value.length:0)<=notes.maxLength){
   autoRepairNote=note;
   notes.value=note+(notes.value?'\n'+notes.value:'');
  }
 }
}
const allMenu=document.createElement('button');allMenu.textContent='All services';allMenu.addEventListener('click',()=>{closeMenu();closeMobile();renderDetails(null)});menu.append(allMenu);
const details=document.getElementById('service-dialog'),booking=document.getElementById('booking-dialog'),contact=document.getElementById('contact'),area=document.getElementById('area-dialog');
let activeTrigger=null;
function openDialog(dialog){
 const current=document.querySelector('dialog[open]');if(!current)activeTrigger=document.activeElement;
 if(current&&current!==dialog)current.close();
 if(!dialog.open)dialog.showModal();
 dialog.focus({preventScroll:true});
}
function closeDialog(dialog){dialog.close();if(activeTrigger&&activeTrigger.isConnected)activeTrigger.focus({preventScroll:true});activeTrigger=null;}
function repairsHtml(cat){return '<ul class="repair-list">'+cat.items.map((name,i)=>'<li><span data-icon="check"></span><button type="button" data-repair="'+cat.id+':'+i+'">'+name+'</button></li>').join('')+'</ul>'}
function renderDetails(cat){
 const title=document.querySelector('#detail-title'),content=document.querySelector('#detail-content');
 if(cat){title.textContent=cat.full;content.innerHTML='<div class="detail-lead"><img src="assets/'+cat.id+'.png" alt=""><p>'+cat.description+'</p></div><h3>Services Offered</h3>'+repairsHtml(cat)+(cat.note?'<p class="detail-note">'+cat.note+'</p>':'')+'<p class="detail-note">Service availability depends on vehicle make, model, condition, and safe access. Estimates are confirmed before work begins.</p><button type="button" class="btn primary full-btn" data-book-category="'+cat.id+'"><span data-icon="calendar"></span> Request a Service</button>'}
 else{title.textContent='Complete Service List';content.innerHTML='<p>Explore all available repair categories. Select any individual service to prepare a request.</p>'+categories.map(c=>'<section class="category-group"><h3><img src="assets/'+c.id+'.png" alt="">'+c.full+'</h3>'+repairsHtml(c)+(c.note?'<p class="detail-note">'+c.note+'</p>':'')+'</section>').join('')+'<button class="btn primary full-btn" data-open="book"><span data-icon="calendar"></span> Book a Service Online</button>'}
 drawIcons(content);content.scrollTop=0;details.scrollTop=0;openDialog(details)
}
const form=document.getElementById('booking-form'),result=document.getElementById('request-result'),status=document.getElementById('booking-status');
function openBooking(repair,categoryId){if(repair)preselectRepair(repair,categoryId);form.hidden=false;result.hidden=true;status.textContent='';status.hidden=true;booking.scrollTop=0;openDialog(booking);if(cfg.serviceRequestMode==='d1')initTurnstile();}
function openContact(){
 window.location.hash='contact';
 contact.focus({preventScroll:true});
 contact.scrollIntoView({block:'start'});
}
const floatingContact=document.getElementById('floating-contact');
if('IntersectionObserver' in window){
 const contactObserver=new IntersectionObserver(entries=>{
  // Hide the shortcut while the contact card itself is visible.
  floatingContact.hidden=entries[0].isIntersecting;
 },{threshold:0});
 contactObserver.observe(contact);
}
document.addEventListener('click',e=>{
 const close=e.target.closest('[data-close]');if(close){closeDialog(close.closest('dialog'));return}
 const rep=e.target.closest('[data-repair]');if(rep){const [id,index]=rep.dataset.repair.split(':');const cat=categories.find(c=>c.id===id);openBooking(cat.items[Number(index)],cat.id);return}
 const cat=e.target.closest('[data-book-category]');if(cat){openBooking();return}
 const opener=e.target.closest('[data-open]');if(opener){closeMenu();closeMobile();if(opener.dataset.open==='book')openBooking();if(opener.dataset.open==='contact')openContact();if(opener.dataset.open==='area')openDialog(area);if(opener.dataset.open==='privacy')openDialog(document.getElementById('privacy-dialog'))}
});
for(const dialog of document.querySelectorAll('dialog')){dialog.addEventListener('click',e=>{if(e.target===dialog){const rect=dialog.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)closeDialog(dialog)}});dialog.addEventListener('cancel',e=>{e.preventDefault();closeDialog(dialog)})}
document.querySelector('#view-all').addEventListener('click',()=>renderDetails(null));
const serviceToggle=document.querySelector('.service-toggle'),mobileToggle=document.querySelector('.menu-toggle'),nav=document.querySelector('#main-nav');
function closeMenu(){menu.hidden=true;serviceToggle.setAttribute('aria-expanded','false')}
function closeMobile(){nav.classList.remove('open');mobileToggle.setAttribute('aria-expanded','false')}
serviceToggle.addEventListener('click',()=>{const open=menu.hidden;menu.hidden=!open;serviceToggle.setAttribute('aria-expanded',String(open))});
mobileToggle.addEventListener('click',()=>{let open=nav.classList.toggle('open');mobileToggle.setAttribute('aria-expanded',String(open));if(!open)closeMenu()});
nav.addEventListener('click',e=>{const link=e.target.closest('a');if(link){nav.querySelectorAll('a').forEach(a=>a.classList.toggle('active',a===link));closeMenu();closeMobile()}});
document.addEventListener('click',e=>{if(!e.target.closest('.service-nav'))closeMenu();if(!e.target.closest('.header-inner'))closeMobile()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')){closeMenu();closeMobile()}});
const today=new Date();document.getElementById('preferred-date').min=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
document.querySelector('#year').textContent=today.getFullYear();
const cfg=window.KDS_CONFIG||{};
const base=String(cfg.apiBase||'').replace(/\/+$/,'');
const api=(path)=>base+path;
function showStatus(message,kind='error'){status.hidden=false;status.textContent=message;status.dataset.kind=kind;}
function configureContact(){
 if(cfg.businessPhone){document.querySelectorAll('[data-business-phone]').forEach(el=>{el.textContent=cfg.businessPhone;if(el.tagName==='A')el.href='tel:'+cfg.businessPhone.replace(/[^+0-9]/g,'')});document.querySelectorAll('[data-business-call]').forEach(el=>el.textContent='Call '+cfg.businessPhone);document.querySelectorAll('.header-phone, .hero-actions .phone').forEach(el=>{el.removeAttribute('data-open');el.addEventListener('click',()=>{window.location.href='tel:'+cfg.businessPhone.replace(/[^+0-9]/g,'')})})}
 if(cfg.businessEmail)document.querySelectorAll('[data-business-email]').forEach(el=>{el.textContent=cfg.businessEmail;if(el.tagName==='A')el.href='mailto:'+cfg.businessEmail});
 if(cfg.serviceArea){document.querySelectorAll('[data-business-area], [data-business-area-short]').forEach(el=>el.textContent=cfg.serviceArea)}
 if(cfg.youtubeChannel){try{const u=new URL(cfg.youtubeChannel);if(['www.youtube.com','youtube.com','m.youtube.com'].includes(u.hostname)&&u.protocol==='https:'){document.getElementById('youtube-channel').href=u.href;document.getElementById('channel-row').hidden=false}}catch{}}
}
let turnstileWidget=null,turnstileLoading=false;
function initTurnstile(){
 if(!cfg.turnstileSiteKey||turnstileWidget!==null||turnstileLoading)return;
 function render(){if(window.turnstile&&turnstileWidget===null){turnstileWidget=window.turnstile.render('#turnstile-widget',{sitekey:cfg.turnstileSiteKey,theme:'light',callback:()=>{status.hidden=true},'error-callback':()=>showStatus('Security check could not load. Please refresh and try again.')});turnstileLoading=false}}
 if(window.turnstile){render();return}
 turnstileLoading=true;
 const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;script.defer=true;script.onload=()=>window.turnstile.ready(render);script.onerror=()=>{turnstileLoading=false;showStatus('Security check could not load. Please refresh and try again.')};document.head.append(script);
}
let requestId=null;
function newId(){if(crypto.randomUUID)return crypto.randomUUID();const v=crypto.getRandomValues(new Uint8Array(16));v[6]=(v[6]&15)|64;v[8]=(v[8]&63)|128;const x=Array.from(v,b=>b.toString(16).padStart(2,'0')).join('');return x.slice(0,8)+'-'+x.slice(8,12)+'-'+x.slice(12,16)+'-'+x.slice(16,20)+'-'+x.slice(20)}
// Formspree accepts multipart files on eligible paid plans. D1 currently accepts text only.
const attachmentInput=document.getElementById('booking-attachments');
const attachmentField=document.getElementById('booking-attachments-field');
const attachmentSummary=document.getElementById('attachment-summary');
const clearAttachments=document.getElementById('clear-attachments');
const MAX_ATTACHMENTS=5, MAX_ATTACHMENT_BYTES=10*1000*1000, MAX_ATTACHMENT_TOTAL=20*1000*1000;
const supportedAttachmentExtension=/\.(jpe?g|png|webp|heic|heif|pdf)$/i;
const supportedAttachmentMime=new Set(['image/jpeg','image/png','image/webp','image/heic','image/heif','image/heic-sequence','image/heif-sequence','application/pdf']);
function attachmentsAvailable(){
 return cfg.serviceRequestMode!=='d1'&&cfg.formspreeAttachmentsEnabled!==false;
}
function selectedAttachments(){
 return attachmentsAvailable()&&attachmentInput&&!attachmentInput.disabled?Array.from(attachmentInput.files||[]):[];
}
function validateAttachments(files){
 if(files.length>MAX_ATTACHMENTS)return 'Please choose no more than 5 attachments.';
 let total=0;
 for(const file of files){
  if(!supportedAttachmentExtension.test(file.name)||(file.type&&!supportedAttachmentMime.has(file.type)))return 'Please attach JPG, PNG, WebP, HEIC/HEIF images or PDF documents only.';
  if(file.size<=0)return 'One of the selected files is empty. Please remove it and try again.';
  if(file.size>MAX_ATTACHMENT_BYTES)return 'Each attachment must be 10 MB or smaller.';
  total+=file.size;
 }
 if(total>MAX_ATTACHMENT_TOTAL)return 'Attachments must be 20 MB or smaller in total.';
 return '';
}
function refreshAttachmentSelection(){
 if(!attachmentInput)return '';
 const files=selectedAttachments(),error=validateAttachments(files);
 attachmentInput.setCustomValidity(error);
 if(attachmentSummary){
  attachmentSummary.hidden=!files.length;
  attachmentSummary.textContent=error||files.map(f=>f.name).join(', ');
 }
 if(clearAttachments)clearAttachments.hidden=!files.length;
 return error;
}
function configureAttachments(){
 if(!attachmentInput||!attachmentField)return;
 const available=attachmentsAvailable();
 attachmentField.hidden=!available;attachmentInput.disabled=!available;
 if(!available){attachmentInput.value='';}
 attachmentInput.addEventListener('change',refreshAttachmentSelection);
 if(clearAttachments)clearAttachments.addEventListener('click',()=>{
  attachmentInput.value='';refreshAttachmentSelection();attachmentInput.focus();
 });
 refreshAttachmentSelection();
}
async function sendFormspree(source,subject,type){
 const endpoint=String(cfg.formspreeEndpoint||'');
 if(!/^https:\/\/formspree\.io\/f\/[A-Za-z0-9]+$/.test(endpoint))throw new Error('Online forms are not configured yet. Please call or email us.');
 const payload=new FormData(source);
 const files=selectedAttachments(),attachmentError=validateAttachments(files);
 if(attachmentError)throw new Error(attachmentError);
 // FormData may emit a zero-length File for an empty input. Never send it.
 payload.delete('attachment');
 for(const file of files)payload.append('attachment',file,file.name);
 payload.set('_gotcha',String(payload.get('website')||''));
 payload.delete('website');
 payload.set('_subject',subject);
 payload.set('inquiry_type',type);
 let response;
 try{
  response=await fetch(endpoint,{method:'POST',headers:{Accept:'application/json'},body:payload});
 }catch{
  throw new Error(files.length?'The upload could not be confirmed. Check your connection or contact us before retrying.':'Your submission could not be confirmed. Please try again or call 559-314-5844.');
 }
 const data=await response.json().catch(()=>null);
 if(!response.ok||!data||data.ok!==true){
  if(files.length)throw new Error('The attachment upload could not be confirmed. You can remove the files and retry, or contact us at '+(cfg.businessEmail||'kdsmobile23@gmail.com')+' for help.');
  throw new Error('Your submission could not be confirmed. Please try again or call 559-314-5844.');
 }
}
function bookingSuccess(reference){
 document.getElementById('request-reference-box').hidden=!reference;
 document.getElementById('request-reference').textContent=reference||'';
 form.reset();refreshAttachmentSelection();autoRepairNote='';form.hidden=true;result.hidden=false;booking.scrollTop=0;requestId=null;
 result.querySelector('button').focus();
}
form.addEventListener('submit',async e=>{
 e.preventDefault();refreshAttachmentSelection();if(!form.reportValidity())return;
 const f=Object.fromEntries(new FormData(form));delete f.attachment;
 if(f.contact_method==='email'&&!f.email){showStatus('Please enter your email address or select Phone / text.');return}
 const d1=cfg.serviceRequestMode==='d1';
 let token='';
 if(d1){
  if(!cfg.turnstileSiteKey){showStatus('The secure request service is not configured yet. Please call or email us.');return}
  token=turnstileWidget!==null?window.turnstile.getResponse(turnstileWidget):'';
  if(!token){showStatus('Please complete the security check before submitting.');return}
 }
 const submit=document.getElementById('submit-request');if(submit.disabled)return;
 submit.disabled=true;submit.textContent=selectedAttachments().length?'Uploading & submitting…':'Submitting…';status.hidden=true;
 try{
  if(d1){
   if(!requestId)requestId=newId();
   const res=await fetch(api('/api/requests'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...f,service:legacyRepairLabels[f.service]||f.service,request_id:requestId,turnstile_token:token})});
   const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||'Unable to submit the request. Please try again.');
   if(!data.reference)throw new Error('The server did not confirm your request. Please try again.');
   bookingSuccess(data.reference);
  }else{
   await sendFormspree(form,'KDS Mobile 23 — New Service Request','Service request');
   bookingSuccess('');
  }
 }catch(err){showStatus(err.message||'Unable to submit the request. Your details have been retained.')}
 finally{submit.disabled=false;submit.innerHTML='<span data-icon="calendar"></span> Submit Service Request';drawIcons(submit);if(d1&&turnstileWidget!==null)window.turnstile.reset(turnstileWidget)}
});
const workGrid=document.querySelector('#work-grid'),videoCategory=document.getElementById('video-category');
let videoFilter='all',videoData=[],videoError=false;
categories.forEach(c=>{const o=document.createElement('option');o.value=c.id;o.textContent=c.title;videoCategory.append(o)});
function renderVideos(){
 workGrid.replaceChildren();const list=videoData.filter(v=>(videoFilter==='all'||v.type===videoFilter)&&(videoCategory.value==='all'||v.category===videoCategory.value));
 if(!list.length){const empty=document.createElement('div');empty.className='work-empty';const icon=document.createElement('span');icon.dataset.icon='wrench';const h=document.createElement('h3'),p=document.createElement('p');h.textContent=videoError?'Repair videos coming soon':videoData.length?'No videos match these filters':'Repair videos coming soon';p.textContent=videoData.length?'Try another category or video type.':'Check back for the latest work from KDS Mobile 23.';empty.append(icon,h,p);workGrid.append(empty);drawIcons(empty);return}
 for(const v of list){
 if(!/^[A-Za-z0-9_-]{11}$/.test(v.youtube_id))continue;
 const card=document.createElement('button');card.type='button';card.className='work-card'+(v.type==='short'?' short-card':'');card.setAttribute('aria-label','Play '+v.title);
 const photo=document.createElement('div');photo.className='work-thumb';
 const img=document.createElement('img');img.src='https://i.ytimg.com/vi/'+v.youtube_id+'/hqdefault.jpg';img.alt='';img.loading='lazy';
 const play=document.createElement('span');play.className='play-mark';play.textContent='▶';
 photo.append(img,play);
 const content=document.createElement('div');content.className='work-card-content';const tag=document.createElement('span');tag.className='video-type';tag.textContent=v.type==='short'?'YOUTUBE SHORT':'REPAIR VIDEO';const title=document.createElement('h3');title.textContent=v.title;const desc=document.createElement('p');desc.textContent=v.description||'';content.append(tag,title,desc);card.append(photo,content);card.onclick=()=>watchVideo(v);workGrid.append(card)
 }
}
function watchVideo(v){
 const d=document.querySelector('#video-dialog'),container=document.querySelector('#player-container');
 const iframe=document.createElement('iframe');iframe.src='https://www.youtube-nocookie.com/embed/'+v.youtube_id+'?rel=0';iframe.title=v.title;iframe.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';iframe.allowFullscreen=true;iframe.referrerPolicy='strict-origin-when-cross-origin';container.replaceChildren(iframe);container.className=v.type==='short'?'vertical-player':'horizontal-player';
 document.querySelector('#video-title').textContent=v.title;document.querySelector('#video-description').textContent=v.description||'';document.querySelector('#watch-youtube').href='https://www.youtube.com/watch?v='+v.youtube_id;openDialog(d)
}
document.querySelector('#video-dialog').addEventListener('close',()=>document.querySelector('#player-container').replaceChildren());
document.querySelectorAll('[data-video-filter]').forEach(b=>b.onclick=()=>{videoFilter=b.dataset.videoFilter;document.querySelectorAll('[data-video-filter]').forEach(c=>{c.classList.toggle('selected',c===b);c.setAttribute('aria-pressed',String(c===b))});renderVideos()});
videoCategory.addEventListener('change',renderVideos);
fetch(api('/api/videos'),{headers:{Accept:'application/json'}}).then(res=>{if(!res.ok)throw Error();return res.json()}).then(data=>{if(!Array.isArray(data.videos))throw Error();videoData=data.videos;renderVideos()}).catch(()=>{videoError=true;renderVideos()});
configureContact();configureAttachments();drawIcons();
