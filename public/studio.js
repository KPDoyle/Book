(()=>{
if(!params.has('admin'))return;
document.addEventListener('click',event=>{
  const button=event.target.closest?.('#studio button,#editor button,#adminHome');
  if(button && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    button.animate([{transform:'translateY(2px)'},{transform:'translateY(0)'}],{duration:180,easing:'ease-out'});
  }
},true);
const studio=el('studio'),status=el('studioStatus');
const previewScene=document.querySelector('.street-scroll');
el('studioPreviewHeading').hidden=true;
previewScene.hidden=true;
previewScene.setAttribute('role','region');
previewScene.setAttribute('aria-labelledby','studioPreviewTitle');
previewScene.removeAttribute('aria-label');
// Owner account / Microsoft 365 sender notice for admins.
fetch('/api/owner?action=status',{credentials:'same-origin'}).then(r=>r.ok?r.json():null).then(s=>{
  if(!s)return;
  const note=document.createElement('p');note.id='ownerNotice';note.setAttribute('role','status');
  const link=(text)=>{const a=document.createElement('a');a.href='/owner.html';a.textContent=text;return a};
  let warn=false;
  if(params.get('admin')==='session'&&!s.loggedIn){note.append('Your owner session has ended. ',link('Sign in again'));warn=true}
  else if(s.setupRequired){note.append('No owner login yet. ',link('Set your owner password'));warn=true}
  else if(s.loggedIn&&s.sender&&!s.sender.connected){note.append('Password-reset emails cannot be sent: the Microsoft 365 sender is not connected. ',link('Connect it in owner settings'));warn=true}
  else note.append(link(s.loggedIn?'Owner settings':'Owner sign-in'));
  if(warn)note.style.cssText='background:#fff3cd;color:#5a4300;border:1px solid #c79100;padding:.6rem;border-radius:.3rem';
  if(warn)studio.prepend(note);else el('accountSettings').append(note);
}).catch(()=>{});
let current=null,busy=false,activeDay=1,pendingBackgroundFile=null,pendingBackgroundUrl='';
let creatingCalendar=false,templateSource=null,clearTemplateCover=false,clearSavedCover=false,sharePreviewLink='';
function clearPendingBackground(){
  pendingBackgroundFile=null;
  if(pendingBackgroundUrl)URL.revokeObjectURL(pendingBackgroundUrl);
  pendingBackgroundUrl='';el('customBackgroundFile').value='';
}
function updatePreviewContext(){
  const drafting=!current && (creatingCalendar || (calendarBaseline && calendarChanged()));
  const kind=(current||templateSource)?'saved':drafting?'draft':'sample';
  // The full recipient canvas is shown only at Preview & Share, as in Calendar Post.
  setStudioPreview(kind,current?.id||templateSource?.id||'',Number(el('pageCount').value));
  el('studioPreviewTitle').textContent='Book Preview';
}
el('recipientForm').addEventListener('input',()=>{updatePreviewContext();updateBookEditStatus()});
el('recipientForm').addEventListener('change',()=>{updatePreviewContext();updateBookEditStatus()});
let activeSection='recipientForm';
const sectionButtons=Array.from(el('studioSections').querySelectorAll('button'));
function showSection(id){
  if(id!=='recipientForm'&&!current)id='recipientForm';
  activeSection=id;
  const labels={recipientForm:'Recipient & style',windowSection:'Pages',shareSection:'Preview & share'};
  const index=sectionButtons.findIndex(button=>button.dataset.section===id);
  el('stepProgress').hidden=false;
  el('stepProgress').textContent='Step '+(index+1)+' of 3 · '+labels[id];
  for(const button of sectionButtons){
    const selected=button.dataset.section===id;
    el(button.dataset.section).hidden=!selected;
    button.disabled=!current&&button.dataset.section!=='recipientForm';
    if(selected)button.setAttribute('aria-current','step');
    else button.removeAttribute('aria-current');
  }
  creativeVisibility();
  if(id==='shareSection'&&sharePreviewLink&&el('sharePreviewFrame').getAttribute('src')!==sharePreviewLink)el('sharePreviewFrame').src=sharePreviewLink;
}
function navigateTo(id){
  if(id===activeSection)return;
  if(focusPendingExperience())return;
  if(current&&(calendarChanged()||clearSavedCover||pendingBackgroundFile)){
    status.textContent='Save your book details before moving to another step.';
    showSection('recipientForm');requestAnimationFrame(()=>el('build').focus());return;
  }
  if(drafts.size){
    status.textContent='Save your changed pages before moving to another step.';
    showSection('windowSection');el('editDay').value=String([...drafts.keys()].sort((a,b)=>a-b)[0]);door();requestAnimationFrame(()=>el('saveNote').focus());return;
  }
  status.textContent='';showSection(id);
}
for(const button of sectionButtons)button.onclick=()=>navigateTo(button.dataset.section);
el('continueToShare').onclick=()=>{navigateTo('shareSection');if(activeSection==='shareSection')requestAnimationFrame(()=>el('inviteHeading').focus())};
const drafts=new Map();
const windowFields=['dayNote'];
const calendarFields=['recipientEmail','categories','calBg','recipientName','senderName','dedication','pageCount'];
let calendarBaseline='';
const values=fields=>fields.map(id=>el(id).value);
const applyValues=(fields,data)=>fields.forEach((id,i)=>{el(id).value=data[i]});
const calendarChanged=()=>JSON.stringify(values(calendarFields))!==calendarBaseline;
function trackWindow(){
  if(!current)return;
  const d=current.doors[activeDay-1], data=values(windowFields);
  if(JSON.stringify(data)===JSON.stringify([d.note||'']))drafts.delete(activeDay);
  else drafts.set(activeDay,data);
  updatePageSaveButton();
  updateDraftStatus();
}
function updateDraftStatus(){
  el('draftStatus').textContent=drafts.size?'Unsaved pages: '+[...drafts.keys()].sort((a,b)=>a-b).join(', ')+'. Select a page and use Save page changes.':'';
}
el('doorForm').addEventListener('input',event=>{if(windowFields.includes(event.target.id))trackWindow()});
function updateBookEditStatus(){
  const dirty=Boolean(current&&(calendarChanged()||clearSavedCover||pendingBackgroundFile));
  el('bookEditStatus').hidden=!dirty;
  el('bookEditStatus').textContent=dirty?'Unsaved book details. Save them before moving to another step.':'';
}
function hasEdits(){return Boolean(PostExperienceStudio.firstDraft(current?.id))||drafts.size>0||Boolean(pendingBackgroundFile||clearTemplateCover||clearSavedCover)||(calendarBaseline&&calendarChanged())}
window.addEventListener('beforeunload',event=>{if(hasEdits()){event.preventDefault();event.returnValue=''}});

async function api(id,options={},day,extra={}){
  const q=new URLSearchParams();
  if(id)q.set('id',id);if(day)q.set('day',day);
  for(const [key,value] of Object.entries(extra))q.set(key,value);
  const r=await fetch('/api/recipients?'+q,{...options,headers:{...headers,...options.headers}});
  if(!r.ok)throw Error((await r.text()).slice(0,180)||'Unable to open book.');
  return r.json();
}
const post=data=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
function formatInterests(values){
  return values.map(value=>/[",\n]/.test(value)?'"'+value.replace(/"/g,'""')+'"':value).join(', ');
}
function parseInterests(input){
  const groups=[];let part='',quoted=false;
  for(let i=0;i<input.length;i++){
    const ch=input[i];
    if(ch==='"' && (quoted || !part.trim())){
      if(quoted && input[i+1]==='"'){part+='"';i++}
      else quoted=!quoted;
    }else if(!quoted && (ch===','||ch==='\n')){
      if(part.trim())groups.push(part.trim());
      part='';
    }else part+=ch;
  }
  if(quoted)throw Error('Close the quotation mark around your search.');
  if(part.trim())groups.push(part.trim());
  return groups;
}
function previewLetter(){
  const name=el('recipientName').value.trim(),sender=el('senderName').value.trim(),message=el('dedication').value.trim();
  el('studioPreviewLetter').hidden=!(name||sender||message);
  el('previewTo').textContent=name?'To '+name:'';
  el('previewMessage').textContent=message;
  el('previewFrom').textContent=sender;
}
for(const id of ['recipientName','senderName','dedication'])el(id).addEventListener('input',previewLetter);
function previewArt(){
  previewLetter();
  const selected=el('calBg').value;
  if(!selected)return;
  const theme=themeImage(selected);
  const templateCover=templateSource?.customBackground&&selected===templateSource.background&&!clearTemplateCover;
  const savedCover=current?.customBackground&&!clearSavedCover;
  const custom=Boolean(pendingBackgroundUrl||savedCover||templateCover);
  const imageUrl=pendingBackgroundUrl||(savedCover&&current.customBackgroundUrl)||(templateCover&&templateSource.customBackgroundUrl)||coverUrl(selected);
  street.style.setProperty('--street','url("'+imageUrl+'")');
  street.dataset.theme=custom?'custom':theme;
  el('calendarArt').src=imageUrl;
  el('calendarArt').alt=custom?'Your uploaded background':selected;
  if(current){
    el('clearCustomBackground').hidden=!(pendingBackgroundFile||savedCover);
    if(!pendingBackgroundFile)el('customBackgroundStatus').textContent=savedCover?'Your uploaded background is being used.':clearSavedCover?'Save book changes to use the selected cover.':'';
  }else{
    el('clearCustomBackground').hidden=!(pendingBackgroundFile||templateCover);
    el('customBackgroundStatus').textContent=pendingBackgroundFile?'Your image will be uploaded when you create the book.':templateCover?'The template’s uploaded cover will be copied.':'';
  }
}
el('calBg').addEventListener('change',()=>{
  if(current?.customBackground)clearSavedCover=el('calBg').value!==current.background;
  previewArt();updateBookEditStatus();
});
el('animationMode').onclick=()=>{
  clearChoices();
  el('animationMode').setAttribute('aria-expanded','true');
  el('animationResults').hidden=false;
  el('animationFeedback').textContent='';
  el('saveAnimation').hidden=true;
  const query=el('animationQuery');
  query.value=current.doors[activeDay-1].category;
  query.focus();query.select();
};
el('searchAnimations').onclick=browseAnimations;
el('animationQuery').onkeydown=event=>{
  if(event.key==='Enter'&&!event.isComposing){event.preventDefault();browseAnimations()}
};
el('cancelAnimation').onclick=()=>{clearChoices();el('animationMode').focus()};
for(const [id,step] of [['prevDay',-1],['nextDay',1]]){
  el(id).onclick=()=>{el('editDay').value=String(activeDay+step);door()};
}
let photoRequest=0;
let previewUrl='';
function showPhoto(blob){
  const preview=el('savedPhotoPreview');
  if(previewUrl)URL.revokeObjectURL(previewUrl);
  previewUrl=blob?URL.createObjectURL(blob):'';
  preview.hidden=!blob;
  if(blob)preview.src=previewUrl;
  else preview.removeAttribute('src');
}
async function loadPhoto(id,day){
  const request=++photoRequest;
  showPhoto(null);
  const door=current.doors[day-1];
  const preview=el('savedPhotoPreview');
  preview.src=mediaUrl(door.media);
  preview.hidden=false;
  const caption=el('recipientFilename');
  if(door.preferAnimation||(Array.isArray(current.filled)&&!current.filled.includes(day))){caption.textContent='';return}
  caption.textContent='Checking for a saved photo…';
  try{
    const response=await fetch('/api/recipients?id='+encodeURIComponent(id)+'&day='+day,{headers,cache:'no-store'});
    if(request!==photoRequest)return;
    if(response.status===404){caption.textContent='';return}
    if(!response.ok)throw Error();
    const blob=await response.blob();
    if(request!==photoRequest)return;
    showPhoto(blob);
    caption.textContent='Saved photo for page '+day;
  }catch{if(request===photoRequest)caption.textContent='Saved photo preview unavailable.'}
}
function door(){
  clearChoices();
  el('recipientFilename').textContent='';
  if(!current)return;
  activeDay=Math.max(1,Math.min(current.doors.length,Number(el('editDay').value)||1));
  el('prevDay').disabled=activeDay===1;
  el('nextDay').disabled=activeDay===current.doors.length;
  el('mediaHeading').textContent='Page '+activeDay+' · Page content';
  updatePageSaveButton();
  renderPageExperience();
  const d=current.doors[activeDay-1];
  loadPhoto(current.id,activeDay);
  el('dayNote').value=d.note||'';
  if(drafts.has(activeDay))applyValues(windowFields,drafts.get(activeDay));
  previewArt();
}
const doorPhotos=new Map(),checkedGridPhotos=new Set();
let gridRevision=0;
async function loadGridPhotos(){
  if(!current||!el('matches').open)return;
  const revision=++gridRevision,id=current.id;
  const days=current.doors.map((d,i)=>i+1).filter(day=>!current.doors[day-1].preferAnimation&&(!Array.isArray(current.filled)||current.filled.includes(day))&&!doorPhotos.has(day)&&!checkedGridPhotos.has(day));
  async function worker(){
    while(days.length&&revision===gridRevision&&el('matches').open){
      const day=days.shift();
      try{
        const response=await fetch('/api/recipients?id='+encodeURIComponent(id)+'&day='+day,{headers,cache:'no-store'});
        if(revision!==gridRevision)return;
        if(response.status===404){checkedGridPhotos.add(day);continue}
        if(!response.ok)continue;
        const blob=await response.blob();
        if(revision===gridRevision&&!doorPhotos.has(day))updatePhotoTile(day,URL.createObjectURL(blob));
      }catch{/* Leave the artwork in place; retry on reopening. */}
    }
  }
  await Promise.all(Array.from({length:Math.min(4,days.length)},worker));
}
el('matches').addEventListener('toggle',()=>{if(el('matches').open)loadGridPhotos();else gridRevision++});
function updatePhotoTile(day,src){
  const previous=doorPhotos.get(day);
  if(previous!==src&&previous?.startsWith('blob:'))URL.revokeObjectURL(previous);
  doorPhotos.set(day,src);
  for(const tile of [el('door-'+day),el('matchGrid').children[day-1]]){
    if(!tile)continue;
    if(tile.classList.contains('matchTile'))tile.querySelector('img').src=src;
    else tile.style.setProperty('--uploaded-photo','url("'+src+'")');
  }
}
// Experience changes must not reset the note, photo selection, or cover drafts.
function updatePageSaveButton(){
  const dirty=!!current&&(drafts.has(activeDay)||PostExperienceStudio.hasDraft(current.id,activeDay));
  el('saveNote').disabled=!dirty;
}
function refreshActivityIndicators(){
  if(!current)return;
  Array.from(el('matchGrid').children).forEach((tile,i)=>{
    let badge=tile.querySelector('.page-activity-badge');
    const activity=current.experience?.activities?.[i+1];
    if(!activity){badge?.remove();return}
    if(!badge){badge=document.createElement('small');badge.className='page-activity-badge';tile.append(badge)}
    badge.textContent='Activity: '+PostExperienceStudio.activityName(activity);
  });
}
function syncPageExperience(updated){
  if(!current||updated.id!==current.id)throw Error('Reopen the saved book and try again.');
  current={...updated,filled:updated.filled||current.filled};
  const url='/?v='+encodeURIComponent(current.version||'')+'#book='+current.test+'&preview=1';
  el('previewInvite').href=url;el('openStudioPreview').href=url;sharePreviewLink=url+'&embed=1';
  if(activeSection==='shareSection')el('sharePreviewFrame').src=sharePreviewLink;
  else el('sharePreviewFrame').removeAttribute('src');
  refreshActivityIndicators();
  return current;
}
function focusPendingExperience(){
  const day=PostExperienceStudio.firstDraft(current?.id);
  if(!day)return false;
  showSection('windowSection');el('editDay').value=String(day);door();
  status.textContent='Save the pending activity before moving to another step.';
  requestAnimationFrame(()=>el('pageExperienceEditor').querySelector('.post-exp-inline-save')?.focus());
  return true;
}
function renderPageExperience(){
  if(!current)return;
  const id=current.id,day=activeDay;
  const source=()=>el('savedPhotoPreview').src||mediaUrl(current.doors[day-1].media);
  PostExperienceStudio.mountPage({container:el('pageExperienceEditor'),gift:current,product:'book',day,source,headers,
    save:async activity=>{
      if(busy||current?.id!==id||activeDay!==day)throw Error('Please reopen this page and try again.');
      busy=true;studio.inert=true;
      try{
        const saved=await api(id,post({activities:{[day]:activity},version:current.version}),undefined,{experience:'1'});
        return syncPageExperience(saved);
      }finally{studio.inert=false;busy=false}
    },
    onDirty:updatePageSaveButton,
    onRecordings:()=>openExperience('recordings',true)
  });
}
function openExperience(tab,onlyPage=false){
  if(!current||busy)return;
  if(!onlyPage&&hasEdits()){status.textContent='Save your current details and notes before editing whole-book experiences.';return}
  PostExperienceStudio.open({gift:current,product:'book',day:activeDay,tab,onlyPage,onSaved:updated=>{
    if(onlyPage){syncPageExperience(updated);renderPageExperience()}
    else display(updated);
    status.textContent='Experience saved.';
  }});
}
el('experienceOpen').onclick=()=>openExperience('activities');
function display(c){
  el('experienceEntry').hidden=!c;

  gridRevision++;
  if(current?.id!==(c?.id||undefined)){
    photoRequest++;showPhoto(null);
    for(const url of doorPhotos.values())if(url.startsWith('blob:'))URL.revokeObjectURL(url);
    doorPhotos.clear();checkedGridPhotos.clear();
    document.querySelectorAll('.street .door').forEach(tile=>tile.style.removeProperty('--uploaded-photo'));
  }
  const backgroundsMenu=el('calBg');
  backgroundsMenu.querySelector('option[data-legacy]')?.remove();
  if(c && !Array.from(backgroundsMenu.options).some(o=>o.value===c.background)){
    const legacy=new Option(c.background+' (previous selection)',c.background);
    legacy.hidden=true;legacy.dataset.legacy='true';backgroundsMenu.add(legacy);
  }
  if(!c||current?.id!==c.id){PostExperienceStudio.discardDrafts(current?.id);drafts.clear()}
  updateDraftStatus();
  for(const field of ['recipientName','senderName','dedication'])el(field).value=c?.[field]||'';
  el('deleteCalendar').hidden=!c;
  el('clearCustomBackground').hidden=!c?.customBackground;
  el('customBackgroundStatus').textContent=c?.customBackground?'Your uploaded background is being used.':'';
  el('openStudioPreview').hidden=!c;
  current=c;templateSource=null;clearTemplateCover=false;clearSavedCover=false;sharePreviewLink='';el('sharePreviewFrame').removeAttribute('src');el('templateDraftNotice').hidden=true;el('categories').disabled=false;el('pageCount').value=String(c?.doors.length||6);el('pageCount').disabled=!!c;el('editDay').replaceChildren(...Array.from({length:c?.doors.length||6},(_,i)=>new Option('Page '+(i+1),String(i+1))));el('editDay').value=String(Math.min(activeDay,c?.doors.length||6));el('recipientEmail').value=c?.email||'';el('categories').value=formatInterests(c?.interests||[]);
  backgroundsMenu.value=defaultCalendarScene;
  el('studioSections').hidden=false;
  showSection(c?activeSection:'recipientForm');
  el('delivery').hidden=!c;el('library').value=c?.id||'';
  el('build').textContent=c?'Save book changes':'Create book or card';
  if(!c){calendarBaseline=JSON.stringify(values(calendarFields));updatePreviewContext();updateBookEditStatus();previewArt();return;}
  el('calBg').value=c.background;
  updatePreviewContext();
  calendarBaseline=JSON.stringify(values(calendarFields));updateBookEditStatus();
  el('overviewSummary').textContent=c.doors.length===1?'View page':'View all '+c.doors.length+' pages';
  el('matchGrid').replaceChildren(...c.doors.map((d,i)=>{
    const tile=document.createElement('button');tile.type='button';tile.className='matchTile';
    const personalNote=String(d.note||'').trim(),topic=String(d.category||'').trim()||'Illustration';
    const snippet=personalNote?(personalNote.length>100?personalNote.slice(0,99).trimEnd()+'…':personalNote):topic;
    const image=new Image();image.loading='lazy';image.alt=snippet;image.src=mediaUrl(d.media,true);
    const name=document.createElement('span');name.textContent='Page '+(i+1)+' · '+snippet;
    tile.append(image,name);
    if(!personalNote){
      if(d.media?.matchType){const label=document.createElement('small');label.textContent=({full:'Full interest match',related:'Related interest',festive:'Illustrated artwork'})[d.media.matchType];tile.append(label)}
      if(d.media?.matched?.length){const tags=document.createElement('small');tags.textContent='Matched: '+d.media.matched.join(', ');tile.append(tags)}
    }
    tile.onclick=()=>{el('editDay').value=String(i+1);door();el('matches').open=false;el('editDay').focus()};
    return tile;
  }));
  refreshActivityIndicators();
  for(const [day,src] of doorPhotos)updatePhotoTile(day,src);
  loadGridPhotos();
  const url=shareOrigin+'/#book='+c.invite;
  el('inviteUrl').value=url;el('previewInvite').href='/?v='+encodeURIComponent(c.version||'')+'#book='+c.test+'&preview=1';
  sharePreviewLink='/?v='+encodeURIComponent(c.version||'')+'#book='+c.test+'&preview=1&embed=1';
  if(activeSection==='shareSection')el('sharePreviewFrame').src=sharePreviewLink;
  el('openStudioPreview').href=el('previewInvite').href;
  el('previewInvite').target='_blank';el('previewInvite').rel='noopener';
  el('mailInvite').href='mailto:'+encodeURIComponent(c.email)+'?subject='+encodeURIComponent('A personal Book Post gift for you')+'&body='+encodeURIComponent('A little book of surprises, made especially for you.\n\n'+url);
  addBookOption(c);el('library').value=c.id;door();
}
async function work(action){
  if(busy)return;busy=true;studio.inert=true;status.textContent='Working…';
  try{await action()}catch(e){status.textContent=e.message}
  finally{studio.inert=false;busy=false}
}
function bookLabel(c){
  const n=c.pageCount??c.doors?.length;
  return (c.recipientName?c.recipientName+' · ':'')+c.email+(n?' · '+(n===1?'Card':n+' pages'):'')+' · '+c.id.slice(-6);
}
function addBookOption(c){
  for(const menu of [el('library'),el('templateLibrary')]){
    let option=Array.from(menu.options).find(o=>o.value===c.id);
    if(!option){option=new Option('',c.id);menu.add(option)}
    option.textContent=bookLabel(c);
  }
  refreshChoices();
}
function refreshChoices(){
  const hasBooks=el('library').options.length>1;
  el('noOpenBooks').hidden=el('noTemplateBooks').hidden=hasBooks;
  el('library').disabled=el('templateLibrary').disabled=!hasBooks;
  el('openBook').disabled=!el('library').value;
  el('duplicateTemplate').disabled=!el('templateLibrary').value;
}
function showChoices(panel=''){
  el('experienceEntry').hidden=true;
  el('backToBookOptions').hidden=true;
  el('bookStart').hidden=Boolean(panel);
  el('openBookPanel').hidden=panel!=='open';
  el('templateBookPanel').hidden=panel!=='template';
  el('recipientForm').hidden=true;
  el('delivery').hidden=true;
  el('deleteCalendar').hidden=true;
  el('studioSections').hidden=true;
  creativeVisibility();
  el('stepProgress').hidden=true;el('bookEditStatus').hidden=true;
  el('studioPreviewHeading').hidden=true;
  previewScene.hidden=true;
  status.textContent='';
  refreshChoices();
}
function showEditor(){
  el('backToBookOptions').hidden=false;
  el('bookStart').hidden=el('openBookPanel').hidden=el('templateBookPanel').hidden=true;
  el('studioSections').hidden=false;
  el('studioPreviewHeading').hidden=true;
  previewScene.hidden=true;
}
function resetDraft(){
  clearPendingBackground();
  creatingCalendar=false;drafts.clear();activeDay=1;activeSection='recipientForm';
  display(null);
}
function goToChoices(panel=''){
  if(hasEdits()&&!confirm('Discard your unsaved edits and return to the book options?'))return;
  resetDraft();showChoices(panel);
  requestAnimationFrame(()=>el(panel==='template'?'templateLibrary':panel==='open'?'library':'bookStartTitle').focus());
}
el('backToBookOptions').onclick=()=>goToChoices();
el('startNewBook').onclick=()=>{
  resetDraft();creatingCalendar=true;showEditor();showSection('recipientForm');updatePreviewContext();
  requestAnimationFrame(()=>el('recipientEmail').focus());
};
el('startOpenBook').onclick=()=>{el('library').value='';showChoices('open');el('library').focus()};
el('startFromTemplate').onclick=()=>{el('templateLibrary').value='';showChoices('template');el('templateLibrary').focus()};
document.querySelectorAll('.choiceBack').forEach(button=>button.onclick=()=>{showChoices();el('bookStartTitle').focus()});
el('changeTemplate').onclick=()=>goToChoices('template');
el('cancelTemplate').onclick=()=>goToChoices();
el('createAnotherBook').onclick=()=>goToChoices();
el('library').onchange=el('templateLibrary').onchange=refreshChoices;
async function open(id){
  if(!id)return;
  const c=await api(id);
  resetDraft();activeSection='recipientForm';display(c);showEditor();status.textContent='';
  requestAnimationFrame(()=>el('recipientEmail').focus());
}
el('openBook').onclick=()=>work(()=>open(el('library').value));
el('duplicateTemplate').onclick=()=>work(async()=>{
  const id=el('templateLibrary').value;
  if(!id)throw Error('Choose a saved book as a template.');
  const source=await api(id);
  resetDraft();creatingCalendar=true;templateSource=source;
  el('recipientEmail').value=el('recipientName').value=el('senderName').value=el('dedication').value='';
  el('categories').value=formatInterests(source.interests||[]);el('categories').disabled=false;
  el('pageCount').value=String(source.doors.length);el('pageCount').disabled=true;
  const menu=el('calBg');
  if(!Array.from(menu.options).some(o=>o.value===source.background)){
    const legacy=new Option(source.background,source.background);legacy.dataset.legacy='true';menu.add(legacy);
  }
  menu.value=source.background;
  calendarBaseline=JSON.stringify(values(calendarFields));
  showEditor();showSection('recipientForm');
  el('templateDraftNotice').hidden=false;
  el('templateDraftMessage').textContent='You’re creating a separate book from “'+bookLabel(source)+'”. The original will stay unchanged.';
  el('build').textContent='Create book from template';
  updatePreviewContext();previewArt();
  status.textContent='Enter the new recipient details and save to create the copy.';
  requestAnimationFrame(()=>el('recipientEmail').focus());
});
el('deleteCalendar').onclick=()=>{
  const selected=current;
  if(!selected||busy)return;
  if(!confirm('Delete the book for '+selected.email+' ('+selected.id.slice(-6)+') and its uploaded photos? Both shared links will stop working.'))return;
  work(async()=>{
    await api(selected.id,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:selected.version})});
    for(const menu of [el('library'),el('templateLibrary')])Array.from(menu.options).find(option=>option.value===selected.id)?.remove();
    resetDraft();showChoices();
    status.textContent='Book deleted for '+selected.email+'.';
  });
};
async function uploadCustomBackground(file){
  const source=URL.createObjectURL(file);
  try{
    const image=new Image();image.src=source;await image.decode();
    const scale=Math.min(1,2000/Math.max(image.width,image.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
    const encoded=canvas.toDataURL('image/jpeg',.82).split(',')[1];
    if(encoded.length>3400000)throw Error('This image is too large. Choose a smaller image.');
    return api(current.id,post({backgroundPhoto:encoded,version:current.version}),undefined,{background:'1'});
  }finally{URL.revokeObjectURL(source)}
}
el('customBackgroundFile').onchange=event=>{
  const file=event.target.files?.[0];if(!file)return;
  clearSavedCover=false;clearTemplateCover=false;
  pendingBackgroundFile=file;
  if(pendingBackgroundUrl)URL.revokeObjectURL(pendingBackgroundUrl);
  pendingBackgroundUrl=URL.createObjectURL(file);
  previewArt();
  el('customBackgroundStatus').textContent=current?'Uploading your background…':'Your image will upload when you create the book.';
  if(current)work(async()=>{
    const pendingDetails=calendarChanged()?values(calendarFields):null;
    const saved=await uploadCustomBackground(file);
    clearPendingBackground();display(saved);
    if(pendingDetails)applyValues(calendarFields,pendingDetails);
    previewArt();updateBookEditStatus();
  });
};
el('clearCustomBackground').onclick=()=>work(async()=>{
  clearPendingBackground();
  if(!current){if(templateSource)clearTemplateCover=true;previewArt();status.textContent='Using the selected cover.';return}
  clearSavedCover=true;previewArt();updateBookEditStatus();status.textContent='Save your book changes to use the selected cover.';
});
el('recipientForm').onsubmit=e=>{e.preventDefault();work(async()=>{
  status.textContent=templateSource?'Copying the template pages and artwork…':'Finding content and preparing the book…';
  const data={recipientName:el('recipientName').value,senderName:el('senderName').value,dedication:el('dedication').value,email:el('recipientEmail').value,interests:parseInterests(el('categories').value),background:el('calBg').value,version:current?.version,pageCount:Number(el('pageCount').value)};
  const creating=!current;
  const shouldClear=Boolean(current?.customBackground&&clearSavedCover&&!pendingBackgroundFile);
  let saved=templateSource?await api(templateSource.id,post({...data,version:templateSource.version,clearCustomBackground:clearTemplateCover||Boolean(pendingBackgroundFile)}),undefined,{clone:'1'}):await api(current?.id,post(data));
  display(saved);
  if(shouldClear&&saved.customBackground){
    try{saved=await api(saved.id,post({clearCustomBackground:true,version:saved.version}),undefined,{background:'1'});display(saved)}
    catch{clearSavedCover=true;previewArt();updateBookEditStatus();throw Error('Book details were saved, but the uploaded cover could not be cleared. Save again to retry.')}
  }
  if(pendingBackgroundFile){
    el('customBackgroundStatus').textContent='Uploading your background…';
    const uploaded=await uploadCustomBackground(pendingBackgroundFile);
    clearPendingBackground();display(uploaded);
  }
  if(creating){showSection('windowSection');requestAnimationFrame(()=>el('editDay').focus())}
  status.textContent='Book saved. Your private invitation is ready.';
})};
el('editDay').onchange=door;
let options=[],selectedOption=null,resultsTopic='';
function clearChoices(){
  options=[];selectedOption=null;
  el('savedView').hidden=false;
  el('animationMode').setAttribute('aria-expanded','false');
  el('animationResults').hidden=true;
  el('animationChoices').replaceChildren();
  el('candidatePreview').hidden=true;
  el('candidatePreview').removeAttribute('src');
  el('saveAnimation').disabled=true;
}
function browseAnimations(){
  const topic=el('animationQuery').value.trim();
  clearChoices();
  el('animationResults').hidden=false;
  el('animationMode').setAttribute('aria-expanded','true');
  el('saveAnimation').hidden=true;
  if(!topic){el('animationFeedback').textContent='Enter a topic to search.';el('animationQuery').focus();return}
  el('animationFeedback').textContent='Searching…';
  work(async()=>{
    status.textContent='Finding animations…';
    let result;
    try{result=await api(current.id,post({browse:true,category:topic,version:current.version}),activeDay)}
    catch(error){el('animationFeedback').textContent=error.message;status.textContent='';return}
    resultsTopic=topic;
    options=result.options;
    el('animationMode').setAttribute('aria-expanded','true');
    el('animationResults').hidden=false;
    el('animationFeedback').textContent=options.length?'Choose an animation for “'+topic+'”.':'No matches for “'+topic+'”. Try another topic.';
    el('saveAnimation').hidden=!options.length;
    el('animationChoices').replaceChildren(...options.map((option,index)=>{
      const label=document.createElement('label');
      const radio=document.createElement('input');
      radio.type='radio';radio.name='animationChoice';
      radio.setAttribute('aria-label',(index+1)+'. '+(option.media.title||topic));
      const img=new Image();img.alt='';img.loading='lazy';img.src=mediaUrl(option.media,true);
      radio.onchange=()=>{
        selectedOption=option;
        el('savedView').hidden=true;
        el('candidatePreview').src=mediaUrl(option.media);
        el('candidatePreview').hidden=false;
        el('saveAnimation').disabled=false;
        el('animationFeedback').textContent='Previewing animation '+(index+1)+' of '+options.length;
        label.scrollIntoView({block:'nearest',inline:'nearest'});
      };
      label.append(radio,img);return label;
    }));
    status.textContent='';
  });
}
function saveWindow(selection){
  return work(async()=>{
    const door=current.doors[activeDay-1];
    const category=selection?resultsTopic:door.category;
    const data={note:selection?door.note:el('dayNote').value,category,background:door.background,selection,version:current.version};
    const pendingCalendar=calendarChanged()?values(calendarFields):null;
    const day=activeDay,id=current.id,activityChanged=!selection&&PostExperienceStudio.hasDraft(id,day),noteChanged=!selection&&drafts.has(day);
    const saved=activityChanged
      ?await api(id,post({version:current.version,activities:{[day]:PostExperienceStudio.getDraft(id,day)},...(noteChanged?{notes:{[day]:el('dayNote').value}}:{})}),undefined,{experience:'1'})
      :await api(id,post(data),day);
    if(selection)updatePhotoTile(day,mediaUrl(saved.doors[day-1].media));
    else {drafts.delete(day);if(activityChanged)PostExperienceStudio.clearDraft(id,day)}
    display({...saved,filled:saved.filled||current.filled});
    if(pendingCalendar){applyValues(calendarFields,pendingCalendar);previewArt();updateBookEditStatus()}
    status.textContent=selection?'Selected animation saved to this page.':activityChanged?'Page '+day+' changes saved. The recipient will see its saved activity.':'Personal note saved.';
  });
}
el('doorForm').onsubmit=e=>{e.preventDefault();saveWindow(null)};
el('saveAnimation').onclick=()=>{if(selectedOption)saveWindow(selectedOption)};
el('copyInvite').onclick=async()=>{try{await navigator.clipboard.writeText(el('inviteUrl').value);status.textContent='Invitation copied.'}catch{el('inviteUrl').select();status.textContent='Copy the selected invitation.'}};
el('recipientPhoto').onchange=e=>{const file=e.target.files[0];if(!file)return;clearChoices();++photoRequest;showPhoto(file);el('recipientFilename').textContent='Uploading '+file.name+'…';work(async()=>{
  const src=URL.createObjectURL(file);
  try{
    const animated=['image/gif','image/webp'].includes(file.type)||/\.(gif|webp)$/i.test(file.name);
    const mime=animated?(file.type==='image/gif'||/\.gif$/i.test(file.name)?'image/gif':'image/webp'):'image/jpeg';
    let uploadData,previewImage;
    if(animated){
      if(file.size>3000000)throw Error('Choose an animated GIF or WebP under 3 MB.');
      const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file)});
      uploadData=String(dataUrl).split(',')[1];
      previewImage=new Image();previewImage.src=src;await previewImage.decode();
    }else{
      const img=new Image();img.src=src;await img.decode();
      const scale=Math.min(1,1600/Math.max(img.width,img.height));
      const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(img.width*scale));cv.height=Math.max(1,Math.round(img.height*scale));
      cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);uploadData=cv.toDataURL('image/jpeg',.83).split(',')[1];previewImage=cv;
    }
    if(uploadData.length>4000000)throw Error('Choose a smaller image (under 3 MB after resizing).');
    const result=await api(current.id,post({photo:uploadData,photoType:mime,version:current.version}),activeDay);
    if(result.version)current.version=result.version;
    current.doors[activeDay-1].preferAnimation=false;
    current.doors[activeDay-1].custom=true;
    if(Array.isArray(current.filled)&&!current.filled.includes(activeDay))current.filled.push(activeDay);
    checkedGridPhotos.delete(activeDay);gridRevision++;
    if(animated)updatePhotoTile(activeDay,URL.createObjectURL(file));
    else{
      const thumb=document.createElement('canvas');thumb.width=160;thumb.height=Math.max(1,Math.round(160*previewImage.height/previewImage.width));
      if(thumb.height>160){thumb.width=Math.max(1,Math.round(160*previewImage.width/previewImage.height));thumb.height=160}
      thumb.getContext('2d').drawImage(previewImage,0,0,thumb.width,thumb.height);
      updatePhotoTile(activeDay,thumb.toDataURL('image/jpeg',.8));
    }
    sharePreviewLink='/?v='+encodeURIComponent(current.version||'')+'#book='+current.test+'&preview=1&embed=1';
    el('sharePreviewFrame').removeAttribute('src');
    el('recipientFilename').textContent='Saved: '+file.name;status.textContent='';
  }catch(error){await loadPhoto(current.id,activeDay);el('recipientFilename').textContent='Upload failed. Choose the photo again to retry.';throw error}finally{URL.revokeObjectURL(src);el('recipientPhoto').value=''}
})};
// Owner-only creative trial. Drafts are browser-local and never auto-saved.
let creativeEnabled=false,creativeRunning=false,creativeStop=false,creativeItems=[],creativeSnapshot=null,creativeDirection='',creativeRequest=null;
const creativeDialog=el('creativeDialog');
const creativeStatus=el('creativeStatus');
function creativeVisibility(){
  const visible=creativeEnabled&&!!current&&!el('studioSections').hidden;
  for(const id of ['creativeEntry','creativeCoverButton','creativePageButton'])el(id).hidden=!visible;
}
async function creativeCall(action,data){
  const response=await fetch('/api/creative?action='+action,{...(data?post(data):{}),headers:{...headers,...(data?{'Content-Type':'application/json'}:{})},cache:'no-store'});
  if(!response.ok)throw Error((await response.text()).slice(0,300)||'AI request failed. Please retry.');
  return action==='image'?response.blob():response.json();
}
async function creativeQuota(){
  try{
    const q=await creativeCall('status');
    creativeEnabled=q.enabled;creativeVisibility();
    el('creativeQuota').textContent=q.configured?q.imagesRemaining+' of '+q.limits.image+' image requests and '+q.plansRemaining+' of '+q.limits.plan+' writing requests remaining today (UTC).':'AI Gateway is not configured. Contact the owner.';
    if(!q.configured)el('creativeGenerate').disabled=true;
  }catch{creativeEnabled=false;creativeVisibility()}
}
function clearCreative(){
  for(const item of creativeItems)if(item.url)URL.revokeObjectURL(item.url);
  creativeItems=[];creativeSnapshot=null;creativeDirection='';creativeRequest=null;el('creativeCards').replaceChildren();el('creativeResults').hidden=true;
}
function openCreative(scope){
  if(!current||busy)return;
  if(hasEdits()){status.textContent='Save your book details and page notes before opening AI Creative Studio.';return}
  clearCreative();
  creativeSnapshot={id:current.id,version:current.version};
  el('creativeScope').replaceChildren(new Option('All '+current.doors.length+' pages','all'),...current.doors.map((_,i)=>new Option('Page '+(i+1),String(i+1))),new Option('Cover only','cover'));
  el('creativeScope').value=scope==='page'?String(activeDay):scope==='cover'?'cover':'all';
  el('creativeCover').checked=scope!=='page';el('creativeImages').checked=scope!=='cover';el('creativeNotes').checked=scope!=='cover';
  el('creativeBrief').value='';el('creativeStyle').value='Classic storybook';creativeStatus.textContent='';el('creativeGenerate').disabled=false;
  creativeDialog.showModal();creativeQuota();el('creativeBrief').focus();
}
el('creativeOpen').onclick=()=>openCreative('all');
el('creativeCoverButton').onclick=()=>openCreative('cover');
el('creativePageButton').onclick=()=>openCreative('page');
el('creativeScope').onchange=()=>{
  const cover=el('creativeScope').value==='cover';
  el('creativeCover').checked=cover||el('creativeScope').value==='all';
  el('creativeImages').checked=!cover;el('creativeNotes').checked=!cover;
};
function closeCreative(){
  if(creativeRunning)return;
  if(creativeItems.some(i=>i.blob||i.note)&&!confirm('Discard unapplied AI drafts?'))return;
  clearCreative();creativeDialog.close();
}
el('creativeClose').onclick=closeCreative;
creativeDialog.addEventListener('cancel',e=>{e.preventDefault();closeCreative()});
function setCreativeRunning(value,stoppable=false){
  creativeRunning=value;
  el('creativeClose').disabled=value;el('creativeGenerate').disabled=value;
  for(const input of document.querySelectorAll('.creative-controls select,.creative-controls textarea,.creative-controls input'))input.disabled=value;
  el('creativeStop').hidden=!value||!stoppable;el('creativeStop').disabled=false;
  for(const button of el('creativeCards').querySelectorAll('button'))button.disabled=value;
  updateCreativeSelection();
}
function updateCreativeSelection(){
  let count=0;
  for(const i of creativeItems){if(i.blob&&i.imageAccept?.checked)count++;if(i.noteInput?.value.trim()&&i.noteAccept?.checked)count++}
  el('creativeSelection').textContent=count+' item'+(count===1?'':'s')+' selected';
  el('creativeApply').disabled=creativeRunning||count===0;
}
function makeCreativeItem({page,prompt,note}){
  const item={page,prompt,note,blob:null,url:''};
  creativeItems.push(item);
  const card=document.createElement('article');card.className='creative-card';card.dataset.cover=String(page===0);
  const heading=document.createElement('h4');heading.textContent=page?'Page '+page:'Cover & background';card.append(heading);
  if(prompt){
    const picture=document.createElement('div');picture.className='creative-image';picture.textContent='Not generated yet';item.picture=picture;card.append(picture);
    const label=document.createElement('label');label.className='creative-accept';
    const check=document.createElement('input');check.type='checkbox';check.disabled=true;check.onchange=updateCreativeSelection;item.imageAccept=check;label.append(check,' Apply illustration');card.append(label);
    const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Edit illustration description';details.append(summary);
    const promptBox=document.createElement('textarea');promptBox.value=prompt;promptBox.rows=3;promptBox.maxLength=2500;promptBox.setAttribute('aria-label','Illustration description');item.promptInput=promptBox;details.append(promptBox);card.append(details);
    const retry=document.createElement('button');retry.type='button';retry.className='creative-secondary';retry.textContent='Generate / regenerate image';
    retry.onclick=async()=>{if(creativeRunning)return;setCreativeRunning(true);try{await generateCreativeImage(item);creativeStatus.textContent='Illustration ready for review.'}catch(e){creativeStatus.textContent=e.message}finally{setCreativeRunning(false);creativeQuota()}};
    card.append(retry);
  }
  if(note){
    const label=document.createElement('label');label.textContent='Personal note';const notes=document.createElement('textarea');notes.rows=3;notes.maxLength=320;notes.value=note;notes.oninput=updateCreativeSelection;item.noteInput=notes;label.append(notes);card.append(label);
    const noteLabel=document.createElement('label');noteLabel.className='creative-accept';const check=document.createElement('input');check.type='checkbox';check.checked=true;check.onchange=updateCreativeSelection;item.noteAccept=check;noteLabel.append(check,' Apply note');card.append(noteLabel);
    const retry=document.createElement('button');retry.type='button';retry.className='creative-secondary';retry.textContent='Rewrite note';
    retry.onclick=async()=>{if(creativeRunning)return;setCreativeRunning(true);creativeStatus.textContent='Writing a new note…';try{
      const plan=await creativeCall('plan',{brief:creativeRequest.brief+'\nOffer a fresh alternative note to: '+notes.value,style:creativeRequest.style,cover:false,images:false,notes:true,pages:[page]});
      notes.value=plan.pages[0].note;item.note=notes.value;check.checked=true;creativeStatus.textContent='New note ready for review.';
    }catch(e){creativeStatus.textContent=e.message}finally{setCreativeRunning(false);creativeQuota()}};
    card.append(retry);
  }
  el('creativeCards').append(card);return item;
}
async function generateCreativeImage(item){
  const prompt=item.promptInput.value.trim();
  if(!prompt)throw Error('Enter an illustration description.');
  creativeStatus.textContent='Generating '+(item.page?'page '+item.page:'the cover')+'…';
  try{
    const blob=await creativeCall('image',{prompt,direction:creativeDirection,cover:item.page===0});
    const url=URL.createObjectURL(blob);
    const img=new Image();img.alt=item.page?'AI draft illustration for page '+item.page:'AI draft cover';
    img.src=url;try{await img.decode()}catch{URL.revokeObjectURL(url);throw Error('The image could not be decoded. Please try again.')}
    if(item.url)URL.revokeObjectURL(item.url);
    item.url=url;item.blob=blob;item.picture.replaceChildren(img);item.imageAccept.disabled=false;item.imageAccept.checked=true;
  }catch(e){if(!item.blob)item.picture.textContent='Generation failed — use regenerate to retry.';throw e}
}
el('creativeStop').onclick=()=>{creativeStop=true;el('creativeStop').disabled=true;creativeStatus.textContent='Stopping after the current request…'};
el('creativeGenerate').onclick=async()=>{
  if(creativeRunning)return;
  const brief=el('creativeBrief').value.trim(),style=el('creativeStyle').value,scope=el('creativeScope').value;
  const cover=el('creativeCover').checked,images=scope!=='cover'&&el('creativeImages').checked,notes=scope!=='cover'&&el('creativeNotes').checked;
  const pages=scope==='cover'||(!images&&!notes)?[]:scope==='all'?current.doors.map((_,i)=>i+1):[Number(scope)];
  if(!brief){creativeStatus.textContent='Enter a creative brief first.';el('creativeBrief').focus();return}
  if(!cover&&(!pages.length||(!images&&!notes))){creativeStatus.textContent='Choose a cover, page illustrations or notes.';return}
  if(creativeItems.length&&!confirm('Replace your current unapplied draft?'))return;
  const count=(cover?1:0)+(images?pages.length:0);
  if(count>3&&!confirm('Generate '+count+' new images? This may take several minutes and incur AI usage charges. You can stop after any image.'))return;
  const snapshot=creativeSnapshot;clearCreative();creativeSnapshot=snapshot;
  creativeRequest={brief,style,cover,images,notes,pages};creativeStop=false;setCreativeRunning(true,true);
  try{
    creativeStatus.textContent='Planning your book and writing the notes…';
    const plan=await creativeCall('plan',creativeRequest);creativeDirection=plan.visualDirection;
    el('creativeDirection').textContent=creativeDirection;el('creativeResults').hidden=false;
    if(cover)makeCreativeItem({page:0,prompt:plan.coverPrompt});
    for(const page of plan.pages)makeCreativeItem({page:page.page,prompt:page.imagePrompt,note:page.note});
    setCreativeRunning(true,true);
    let made=0,failures=0,stopMessage='';
    for(const item of creativeItems.filter(i=>i.prompt)){
      if(creativeStop)break;
      try{await generateCreativeImage(item);made++}catch(e){failures++;stopMessage=e.message;break}
    }
    creativeStatus.textContent=creativeStop?'Stopped. Review completed drafts or generate individual images.':failures?'Generated '+made+' of '+count+' images. '+stopMessage+' Review completed drafts or retry individual images.':'Draft ready. Review the illustrations and notes, then apply the items you want.';
  }catch(e){creativeStatus.textContent=e.message}
  finally{setCreativeRunning(false);creativeQuota()}
};
async function creativeJpeg(item){
  const image=new Image();image.src=item.url;await image.decode();
  const scale=Math.min(1,(item.page?1600:2000)/Math.max(image.width,image.height)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
  for(const quality of [.85,.7,.5]){const encoded=canvas.toDataURL('image/jpeg',quality).split(',')[1];if(encoded.length<3200000)return encoded}
  throw Error('This image is too large to save. Regenerate it first.');
}
el('creativeApply').onclick=async()=>{
  if(creativeRunning||!current)return;
  if(current.id!==creativeSnapshot?.id||current.version!==creativeSnapshot?.version||hasEdits()){creativeStatus.textContent='The book has changed since this draft was created. Close the studio and reopen the book before trying again.';return}
  const selected=creativeItems.filter(i=>(i.blob&&i.imageAccept?.checked)||(i.noteInput?.value.trim()&&i.noteAccept?.checked));
  if(!selected.length||!confirm('Replace only the selected illustrations and notes in this saved book? This cannot be undone automatically.'))return;
  setCreativeRunning(true);let savedCount=0,failed=false;
  try{
    const latest=await api(current.id);
    if(latest.version!==creativeSnapshot.version)throw Error('The saved book changed in another tab. Close the studio and reopen the book.');
    current=latest;
    for(const item of selected){
      creativeStatus.textContent='Saving '+(item.page?'page '+item.page:'cover')+'…';
      if(item.blob&&item.imageAccept?.checked){
        const image=await creativeJpeg(item);
        if(item.page){
          const result=await api(current.id,post({photo:image,photoType:'image/jpeg',version:current.version}),item.page);
          current.version=result.version;current.doors[item.page-1].preferAnimation=false;current.doors[item.page-1].custom=true;
          checkedGridPhotos.delete(item.page);const old=doorPhotos.get(item.page);if(old?.startsWith('blob:'))URL.revokeObjectURL(old);doorPhotos.delete(item.page);
        }else current=await api(current.id,post({backgroundPhoto:image,version:current.version}),undefined,{background:'1'});
        item.imageAccept.checked=false;savedCount++;
      }
      if(item.noteInput?.value.trim()&&item.noteAccept?.checked){
        const door=current.doors[item.page-1];
        current=await api(current.id,post({note:item.noteInput.value,category:door.category,background:door.background,version:current.version}),item.page);
        item.noteAccept.checked=false;savedCount++;
      }
      creativeSnapshot.version=current.version;
    }
    display(await api(current.id));creativeSnapshot.version=current.version;
    creativeStatus.textContent=savedCount+' selected items saved. You can close AI Creative Studio and preview your book.';
    status.textContent='AI-generated content saved to your book.';
  }catch(e){
    failed=true;creativeStatus.textContent=(savedCount?savedCount+' items saved before the error. ':'')+e.message+' Reopen the book before applying any remaining changes.';
    try{display(await api(current.id))}catch{}
    creativeSnapshot=null;
  }finally{setCreativeRunning(false);if(failed)el('creativeApply').disabled=true;creativeQuota()}
};
creativeQuota();

api().then(async data=>{
  studio.hidden=false;
  el('calBg').replaceChildren(...Object.entries(data.backgroundGroups).map(([label,scenes])=>{
    const group=document.createElement('optgroup');group.label=label;
    group.append(...scenes.map(scene=>new Option(scene,scene)));return group;
  }));
  
  for(const c of data.calendars)addBookOption(c);
  const edit=params.get('edit');
  if(edit && data.calendars.some(c=>c.id===edit))await open(edit);else{resetDraft();showChoices()}
}).catch(e=>{studio.hidden=false;status.textContent=e.message});
})();
