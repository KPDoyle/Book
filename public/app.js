const el=id=>document.getElementById(id),params=new URLSearchParams(location.hash.slice(1)),shareOrigin=location.origin,artUrl='https://calendar-post-kevindoyle.vercel.app';
if(params.get('embed')==='1' && (params.get('book')||params.get('calendar')))document.body.classList.add('embedded-book');
const recipient=params.get('calendar')||params.get('book'),role=params.has('admin')?'admin':'guest',headers={Authorization:'Bearer '+(recipient||(role==='admin'?'session':''))};
const street=document.querySelector('.street'),defaultCalendarScene='Midnight library';
const specialCovers={'Midnight library':'midnight','Botanical ivory':'botanical','Rose gold celebration':'rose','Ocean blue':'ocean'};
function coverUrl(name){if(name==='Twelve Days of Christmas')return '/seasonal/twelve-days/cover.webp';return specialCovers[name]?'/covers/'+specialCovers[name]+'.svg':artUrl+'/hd/'+themeImage(name)+'.webp'}
function themeImage(name){return ({'Dickensian London':'carol','Victorian Christmas market':'market','Snowy coaching inn':'inn'})[name]||(name?'scenes/'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-'):'carol')}
function mediaUrl(media,thumb=false){return !media?'':media.scene?(specialCovers[media.scene]?coverUrl(media.scene):artUrl+'/'+themeImage(media.scene)+'.webp'):'https://media.giphy.com/media/'+encodeURIComponent(media.id)+(thumb?'/200w_s.gif':'/giphy.gif')}
let studioCalendarId='',studioPreviewKind='sample',pageCount=6,state={},page=0,seq=0,photoUrl='',touchX=0;
street.style.setProperty('--street','url("'+coverUrl(defaultCalendarScene)+'")');
const scenes=['Cotswold Christmas','Alpine chalets','Paris at Christmas','Victorian drawing room','Moonlit sleigh ride','Northern lights cabin'];
function setStudioPreview(kind,id,count=6){const n=Math.max(1,Math.min(25,count||6));if(id!==studioCalendarId||kind!==studioPreviewKind||n!==pageCount){page=0;studioCalendarId=id;studioPreviewKind=kind;pageCount=n;renderBook()}else if(page)showPage(page,false);else renderBook()}
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
function btn(text,cls,fn){const b=node('button',cls,text);b.type='button';b.onclick=fn;return b}
const val=(id,key)=>role==='admin'?el(id).value:state[key]||'';
const festiveTheme='Twelve Days of Christmas';
const festiveScenes=['village','woodland','market'].map(name=>'/seasonal/twelve-days/'+name+'.webp');
let festiveIndex=0,festiveTimer=0,festiveRequest=0;
function isFestive(){return !!recipient&&state.background===festiveTheme&&!state.customBackground}
const carolGifts=['A Partridge in a Pear Tree','Two Turtle Doves','Three French Hens','Four Calling Birds','Five Gold Rings','Six Geese a-Laying','Seven Swans a-Swimming','Eight Maids a-Milking','Nine Ladies Dancing','Ten Lords a-Leaping','Eleven Pipers Piping','Twelve Drummers Drumming'];
function isTwelveArt(){return !!recipient&&pageCount===12&&state.experience?.settings?.edition==='twelve-days-art'}
function isTwelveGiftPages(){return isTwelveArt()||(!!recipient&&pageCount===12&&state.experience?.settings?.edition==='twelve-days-pages')}
function carolMotif(day,extra=''){
 const symbol=node('span','carol-motif '+extra);symbol.setAttribute('aria-hidden','true');
 const i=day-1;symbol.style.setProperty('--motif-x',(i%4)*100/3+'%');symbol.style.setProperty('--motif-y',Math.floor(i/4)*50+'%');
 return symbol;
}
function setupCarolArt(){if(isTwelveArt())document.body.classList.add('twelve-art-edition')}
function artBackdropSelected(){return !!recipient&&state.experience?.settings?.backdrop==='frozen-river'}
function setupArtBackdrop(){
 if(state.experience?.settings?.backdrop==='uploaded-cover'&&state.customBackgroundUrl){
  document.body.classList.add('uploaded-art-backdrop');
  const stage=node('div','uploaded-backdrop-scene');stage.setAttribute('aria-hidden','true');
  stage.style.setProperty('--uploaded-book-art','url('+JSON.stringify(state.customBackgroundUrl)+')');
  document.body.prepend(stage);return;
 }
 if(!artBackdropSelected())return;
 document.body.classList.add('art-backdrop');
 const stage=node('div','art-backdrop-scene');stage.setAttribute('aria-hidden','true');document.body.prepend(stage);
 const footer=document.querySelector('footer');
 if(footer){
  const credit=node('a','art-backdrop-credit','Background: Aert van der Neer, Sports on a Frozen River (c. 1660) · The Met');
  credit.href='https://www.metmuseum.org/art/collection/search/437192';
  credit.target='_blank';credit.rel='noopener noreferrer';footer.prepend(credit);
 }
}
function setFestiveScene(index){
 if(!isFestive()||artBackdropSelected())return;
 const list=festiveScenes;
 festiveIndex=(index+list.length)%list.length;
 const url=list[festiveIndex],request=++festiveRequest;
 const preload=new Image();preload.onload=()=>{if(request!==festiveRequest)return;const stage=document.querySelector('.festive-scenery');if(stage){const active=stage.querySelector('.active'),next=stage.querySelector('.festive-layer:not(.active)');next.style.backgroundImage='linear-gradient(180deg,#08192b40,#08192b25),url("'+url+'")';next.classList.add('active');active.classList.remove('active')}};preload.src=url;
}
function setupFestive(){
 if(!isFestive()||artBackdropSelected())return;document.body.classList.add('festive-twelve');
 const stage=node('div','festive-scenery');stage.setAttribute('aria-hidden','true');stage.append(node('div','festive-layer active'),node('div','festive-layer'),node('div','festive-snow'));document.body.prepend(stage);
 setFestiveScene(0);
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)festiveTimer=setInterval(()=>{if(document.visibilityState==='visible'&&!activeTurn)setFestiveScene(festiveIndex+1)},9000);
}
function createCover(){const name=val('recipientName','recipientName'),sender=val('senderName','senderName');const cover=btn('','book-cover',()=>showPage(1));cover.setAttribute('aria-label',pageCount===1?'Open greeting card':'Open book');for(const c of ['tl','tr','bl','br'])cover.append(node('span','corner '+c,'✦'));const panel=node('span','cover-panel');
 if(isTwelveArt()){
  cover.classList.add('carol-cover');
  panel.append(node('span','cover-kicker','A WINTER ART COLLECTION'),carolMotif(1,'carol-cover-emblem'),node('span','cover-title','The Twelve Days of Christmas'),node('span','cover-caption',name?'For '+name:'Especially for you'),node('span','carol-cover-from',sender?'From '+sender:''),node('span','cover-open','Open your book →'));
  cover.append(panel);return cover;
 }
 const customTitle=recipient&&state.experience?.settings?.coverTitle;
 if(customTitle){
  cover.classList.add('custom-title-cover');if(state.experience?.settings?.weather==='snow')cover.classList.add('snow-cover');
  panel.append(node('span','cover-kicker','A CHRISTMAS STORY'),node('span','cover-title',customTitle),node('span','cover-caption',name?'For '+name:'Especially for you'),node('span','custom-cover-sender',sender),node('span','cover-open','Open your book →'));
  cover.append(panel);return cover;
 }
 panel.append(node('span','cover-kicker',isFestive()?'A CHRISTMAS STORY':pageCount===1?'A PERSONAL GREETING':'A PERSONAL COLLECTION'),node('span','cover-title',isFestive()?'The Twelve Days of Christmas':name?'For '+name:pageCount===1?'Especially for you':'A little book of joy'),node('span','ornament','❧'),node('span','cover-caption',isFestive()?(name?'For '+name:'Made especially for you'):sender||'Made especially for you'),node('span','cover-open',pageCount===1?'Open your card  →':'Open your book  →'));cover.append(panel);return cover}
function renderBook(){
 ++seq;if(photoUrl){URL.revokeObjectURL(photoUrl);photoUrl=''}
 const grid=el('grid');grid.replaceChildren();const shell=node('div','book-shell '+(pageCount===1?'card-shell':'')),object=node('div','book-object '+(page?'is-open':'is-closed'));
 const name=val('recipientName','recipientName'),sender=val('senderName','senderName'),message=val('dedication','dedication');
 if(!page){object.append(createCover())}
 else{const spread=node('div','book-spread');spread.id='bookSpread';const left=node('section','book-leaf left-leaf'),right=node('section','book-leaf right-leaf');
 if(isTwelveGiftPages()){
  left.classList.add('carol-leaf');
  left.append(node('p','leaf-kicker','DAY '+String(page).padStart(2,'0')+' OF CHRISTMAS'),carolMotif(page,'carol-page-emblem'),node('h2','leaf-heading carol-gift-title',carolGifts[page-1]),node('div','carol-rule','✦'),node('p','carol-personal-to',name?'For '+name:'Made for you'),node('p','leaf-message',message||'A little moment to make you smile.'),node('p','leaf-signature',sender));
 }else left.append(node('div','ornament','✧'),node('p','leaf-kicker',isFestive()?'DAY '+String(page).padStart(2,'0')+' OF CHRISTMAS':pageCount===1?'A LITTLE NOTE':'CHAPTER '+String(page).padStart(2,'0')),node('h2','leaf-heading',name?'For '+name:'Made for you'),node('p','leaf-message',message||'A little moment to make you smile.'),node('p','leaf-signature',sender),node('div','ornament','❧'));right.append(node('div','ornament','✧'),node('div','page-media'),node('p','page-note','Loading your surprise…'),node('span','page-number',pageCount===1?'':page+' / '+pageCount));spread.append(left,right);object.append(spread)}
 shell.append(object);const nav=node('nav','book-controls');nav.setAttribute('aria-label','Book navigation');const prev=btn(page===1?'← Cover':'← Previous','book-nav',()=>showPage(Math.max(0,page-1)));prev.disabled=!page;const count=node('span','book-counter',page?(pageCount===1?'Inside your card':'Page '+page+' of '+pageCount):(pageCount===1?'Greeting card':pageCount+(isTwelveArt()?' days · 12 paintings':isTwelveGiftPages()?' days · 12 illustrated pages':' illustrated pages')));count.setAttribute('aria-live','polite');nav.append(prev,count,btn(!page?'Open →':page===pageCount?(pageCount===1?'Close card ↗':'Close book ↗'):'Next →','book-nav primary',()=>showPage(!page?1:page===pageCount?0:page+1)));shell.append(nav);
 if(page&&pageCount>1){const dots=node('div','page-dots');for(let i=1;i<=pageCount;i++){const b=btn(String(i),'page-dot',()=>showPage(i));b.setAttribute('aria-label','Page '+i);if(i===page)b.setAttribute('aria-current','page');dots.append(b)}shell.append(dots)}grid.append(shell);
}
// A turning sheet is a small articulated 3D mesh. Each strip is a
// two-sided piece of the same page, with a moving bend and light.
let activeTurn=null;
const TURN_STRIPS=16;
function turnGeometry(progress,width,forward,hardcover=false){
 const p=Math.max(0,Math.min(1,progress)),sign=forward?-1:1;
 const eased=p*p*(3-2*p),bend=Math.sin(Math.PI*p)*(hardcover?0.10:0.64);
 const step=width/TURN_STRIPS,segments=[];
 let x=0,z=0;
 for(let i=0;i<TURN_STRIPS;i++){
  const t=(i+.5)/TURN_STRIPS;
  const angle=Math.max(0,Math.min(Math.PI,Math.PI*eased+bend*(2*t-0.72)));
  segments.push({x,z,angle:sign*angle,shade:Math.sin(angle),curl:Math.sin(Math.PI*p)*t});
  x+=(forward?1:-1)*step*Math.cos(angle);
  z+=step*Math.sin(angle);
 }
 return segments;
}
function playPageTurn(spread,front,forward,oldPhoto,{cover=false,closing=false,onDone}={}){
 if(activeTurn)activeTurn();
 const object=spread.closest('.book-object');
 const width=spread.clientWidth/2,height=spread.clientHeight;
 if(!width||!height){if(oldPhoto)URL.revokeObjectURL(oldPhoto);onDone?.();return}
 const sheet=node('div','turn-mesh '+(forward?'mesh-forward':'mesh-backward')+(cover?' mesh-cover':''));
 sheet.setAttribute('aria-hidden','true');sheet.inert=true;
 sheet.style.setProperty('--sheet-width',width+'px');
 const back=spread.querySelector(forward?'.left-leaf':'.right-leaf').cloneNode(true);
 const step=width/TURN_STRIPS;
 const source=front,reverse=back;
 const segments=[];
 function face(content,index,reverseSide){
  const wrapper=node('div','mesh-face '+(reverseSide?'mesh-reverse':'mesh-front'));
  const crop=content.cloneNode(true);
  crop.classList.add('mesh-content');
  crop.style.width=width+'px';crop.style.height=height+'px';
  crop.style.left=(-index*step)+'px';
  wrapper.append(crop,node('div','mesh-light'));
  return wrapper;
 }
 for(let i=0;i<TURN_STRIPS;i++){
  const slice=node('div','mesh-strip');slice.style.width=(step+.65)+'px';
  slice.append(face(source,forward?i:TURN_STRIPS-1-i,false),face(reverse,forward?TURN_STRIPS-1-i:i,true));
  sheet.append(slice);segments.push(slice);
 }
 const shadow=node('div','page-cast-shadow');shadow.setAttribute('aria-hidden','true');shadow.classList.add(forward?'shadow-forward':'shadow-backward');
 spread.append(shadow,sheet);spread.classList.add('is-turning');
 if(cover)object.classList.add(closing?'closing-cover':'opening-cover');
 let raf=0,done=false,start=null;
 const duration=cover?1200:950;
 const finish=()=>{if(done)return;done=true;cancelAnimationFrame(raf);sheet.remove();shadow.remove();spread.classList.remove('is-turning');object.classList.remove('opening-cover','closing-cover');object.style.removeProperty('--cover-shift');object.style.removeProperty('--cover-reveal');if(oldPhoto)URL.revokeObjectURL(oldPhoto);if(activeTurn===finish)activeTurn=null;onDone?.()};
 activeTurn=finish;
 function draw(now){
  if(done)return;if(!sheet.isConnected){finish();return}
  if(start===null)start=now;
  const elapsed=Math.min(1,(now-start)/duration),p=closing?1-elapsed:elapsed;
  const geometry=turnGeometry(p,width,forward,cover);
  for(let i=0;i<segments.length;i++){
   const g=geometry[i],slice=segments[i];
   slice.style.transform='translate3d('+g.x+'px,0,'+g.z+'px) rotateY('+g.angle+'rad)';
   slice.style.setProperty('--turn-shade',(.08+.23*g.shade+.12*g.curl).toFixed(3));
   slice.style.setProperty('--turn-glint',(.16*g.shade).toFixed(3));
  }
  shadow.style.opacity=String(.48*Math.sin(Math.PI*p));
  shadow.style.transform='scaleX('+(.25+.75*Math.sin(Math.PI*p))+')';
  if(cover){object.style.setProperty('--cover-shift',String(-25*(1-p))+'%');object.style.setProperty('--cover-reveal',String(Math.min(1,p*1.8)));}
  if(elapsed<1)raf=requestAnimationFrame(draw);else finish();
 }
 draw(performance.now());
}
async function showPage(n,animate=true){
 if(activeTurn&&animate)return;
 if(activeTurn)activeTurn();
 const previous=page,next=Math.max(0,Math.min(pageCount,n)),forward=next>previous;
 const motion=animate&&next!==previous&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(motion&&next===0){
  const spread=el('bookSpread');
  if(spread){const savedPage=page;
   // Build the closed cover in a detached tree without swapping the visible spread.
   const cover=createCover();
   playPageTurn(spread,cover,true,'',{cover:true,closing:true,onDone:()=>{if(page===savedPage){page=0;if(isFestive())setFestiveScene(0);renderBook()}}});return;}
 }
 const source=motion?document.querySelector(previous===0?'.book-object.is-closed .book-cover':forward?'.book-spread > .right-leaf':'.book-spread > .left-leaf'):null;
 const front=source?.cloneNode(true),oldPhoto=front?photoUrl:'';
 if(front)photoUrl='';
 page=next;if(isFestive())setFestiveScene(next?next-1:0);renderBook();const spread=el('bookSpread');if(!spread)return;
 if(front)playPageTurn(spread,front,forward,oldPhoto,{cover:previous===0});
 const day=page,request=seq,media=spread.querySelector('.page-media'),note=spread.querySelector('.page-note'),activityLeaf=spread.querySelector(':scope > .left-leaf');
 if(!recipient&&!studioCalendarId){const img=node('img');img.src=artUrl+'/'+themeImage(scenes[(day-1)%scenes.length])+'.webp';img.alt='Illustrated scene';media.append(img);note.textContent='';PostExperience.mount(activityLeaf,day,()=>img.src,undefined,{pagePlacement:true});return}
 await loadSavedPage({day,request,media,note,activityLeaf});

}
// Fetch the page's current metadata independently of its artwork. A slow or failed
// photo must never hide an otherwise valid saved quiz, memory game or recording.
async function loadSavedPage({day,request,media,note,activityLeaf}){
 const current=()=>request===seq,context={headers,id:role==='admin'?studioCalendarId:undefined,pagePlacement:true,pictureReady:false};
 const q=new URLSearchParams({day:String(day)});if(context.id)q.set('id',context.id);
 const options={headers,cache:'no-store'};
 const base='/api/recipients?'+q;
 const photoPromise=fetch(base,options).then(r=>r.ok?r.blob():null).catch(()=>null);
 let data;
 try{
  const card=await fetch(base+'&card=1',options);
  if(!card.ok)throw Error('This page could not load. Try again.');
  data=await card.json();
  if(!current())return;
 }catch(error){
  if(!current())return;
  note.textContent='This page could not load.';
  const retry=btn('Retry page','book-nav primary',()=>showPage(day,false));media.replaceChildren(retry);
  return;
 }
 note.textContent=data.note||'';
 const fallback=mediaUrl(data.media),source=()=>media.querySelector('img')?.src||'';
 const experience=data.experience??(recipient?state.experience:{})??{};
 const actions=PostExperience.mount(activityLeaf,day,source,experience,context);
 // The controls are present as soon as metadata is available. Only the picture
 // puzzle waits for its own image; the other activities are immediately playable.
 const img=node('img');img.alt=data.media?.title||'Your personalised picture';
 let triedFallback=false;
 function showImage(url){
  if(!current())return;
  if(!url){media.replaceChildren(node('p','','Picture unavailable.'));actions?.setPictureReady(false,true);return}
  img.onload=()=>{if(current())actions?.setPictureReady(true)};
  img.onerror=()=>{if(!current())return;if(!triedFallback&&fallback&&img.src!==fallback){triedFallback=true;showImage(fallback)}else{media.replaceChildren(node('p','','Picture unavailable.'));actions?.setPictureReady(false,true)}};
  media.replaceChildren(img);img.src=url;
 }
 const photo=await photoPromise;if(!current())return;
 if(photo){photoUrl=URL.createObjectURL(photo);showImage(photoUrl)}
 else{triedFallback=true;showImage(fallback)}
}
document.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]')||(role==='admin'&&document.querySelector('.street-scroll').hidden)||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='ArrowRight'&&page<pageCount){e.preventDefault();showPage(page+1)}else if(e.key==='ArrowLeft'&&page>0){e.preventDefault();showPage(page-1)}});
el('grid').addEventListener('touchstart',e=>{touchX=e.changedTouches[0].clientX},{passive:true});el('grid').addEventListener('touchend',e=>{const d=e.changedTouches[0].clientX-touchX;if(d< -45&&page<pageCount)showPage(page+1);else if(d>45&&page>0)showPage(page-1)},{passive:true});
for(const id of ['recipientName','senderName','dedication'])el(id).addEventListener('input',()=>{if(page)showPage(page,false);else renderBook()});
async function start(){if(role==='admin'){const r=await fetch('/api/owner?action=status',{cache:'no-store'});if(!r.ok)throw Error('Book studio is not configured.');const s=await r.json();if(!s.loggedIn){location.replace('/owner.html');return}el('adminHome').hidden=false;el('adminHome').onclick=()=>location.assign('/');el('studioLogout').hidden=false;el('studioLogout').onclick=async()=>{const r=await fetch('/api/owner?action=logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(r.ok)location.replace('/owner.html')}}else if(recipient){const r=await fetch('/api/recipients',{headers,cache:'no-store'});if(!r.ok)throw Error('This invitation is unavailable or has been deleted.');state=await r.json();pageCount=state.unlocked||6;street.style.setProperty('--street','url("'+(state.customBackgroundUrl||coverUrl(state.background))+'")');setupArtBackdrop();setupFestive();setupCarolArt();PostExperience.setup(state,{headers,preview:state.preview,key:recipient});document.querySelector('.mast h1').textContent=state.recipientName?'A gift for '+state.recipientName:'A gift for you';if(state.preview&&params.get('embed')!=='1'){el('adminHome').hidden=false;el('adminHome').onclick=()=>location.assign('/#admin=session&edit='+encodeURIComponent(recipient.split('.')[0]))}}else{el('samplePicker').hidden=false;PostExperience.addSample();const p=document.querySelector('.mast p');p.hidden=false;p.textContent='Create a beautifully illustrated book or animated greeting card, filled with the things they love.'}renderBook()}
renderBook();start().catch(e=>{el('hint').hidden=false;el('hint').textContent=e.message;el('grid').hidden=true});

