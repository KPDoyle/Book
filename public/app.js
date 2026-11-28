const el=id=>document.getElementById(id),params=new URLSearchParams(location.hash.slice(1)),shareOrigin=location.origin,artUrl='https://calendar-post-kevindoyle.vercel.app';
const recipient=params.get('calendar')||params.get('book'),role=params.has('admin')?'admin':'guest',headers={Authorization:'Bearer '+(recipient||(role==='admin'?'session':''))};
const street=document.querySelector('.street'),defaultCalendarScene='Midnight library';
const specialCovers={'Midnight library':'midnight','Botanical ivory':'botanical','Rose gold celebration':'rose','Ocean blue':'ocean'};
function coverUrl(name){return specialCovers[name]?'/covers/'+specialCovers[name]+'.svg':artUrl+'/hd/'+themeImage(name)+'.webp'}
function themeImage(name){return ({'Dickensian London':'carol','Victorian Christmas market':'market','Snowy coaching inn':'inn'})[name]||(name?'scenes/'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-'):'carol')}
function mediaUrl(media,thumb=false){return !media?'':media.scene?(specialCovers[media.scene]?coverUrl(media.scene):artUrl+'/'+themeImage(media.scene)+'.webp'):'https://media.giphy.com/media/'+encodeURIComponent(media.id)+(thumb?'/200w_s.gif':'/giphy.gif')}
let studioCalendarId='',studioPreviewKind='sample',pageCount=6,state={},page=0,seq=0,photoUrl='',touchX=0;
street.style.setProperty('--street','url("'+coverUrl(defaultCalendarScene)+'")');
const scenes=['Cotswold Christmas','Alpine chalets','Paris at Christmas','Victorian drawing room','Moonlit sleigh ride','Northern lights cabin'];
function setStudioPreview(kind,id,count=6){const n=Math.max(1,Math.min(25,count||6));if(id!==studioCalendarId||kind!==studioPreviewKind||n!==pageCount){page=0;studioCalendarId=id;studioPreviewKind=kind;pageCount=n;renderBook()}else if(page)showPage(page,false);else renderBook()}
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
function btn(text,cls,fn){const b=node('button',cls,text);b.type='button';b.onclick=fn;return b}
const val=(id,key)=>role==='admin'?el(id).value:state[key]||'';
function renderBook(){
 ++seq;if(photoUrl){URL.revokeObjectURL(photoUrl);photoUrl=''}
 const grid=el('grid');grid.replaceChildren();const shell=node('div','book-shell '+(pageCount===1?'card-shell':'')),object=node('div','book-object '+(page?'is-open':'is-closed'));
 const name=val('recipientName','recipientName'),sender=val('senderName','senderName'),message=val('dedication','dedication');
 if(!page){const cover=btn('','book-cover',()=>showPage(1));cover.setAttribute('aria-label',pageCount===1?'Open greeting card':'Open book');for(const c of ['tl','tr','bl','br'])cover.append(node('span','corner '+c,'✦'));const panel=node('span','cover-panel');panel.append(node('span','cover-kicker',pageCount===1?'A PERSONAL GREETING':'A PERSONAL COLLECTION'),node('span','cover-title',name?'For '+name:pageCount===1?'Especially for you':'A little book of joy'),node('span','ornament','❧'),node('span','cover-caption',sender||'Made especially for you'),node('span','cover-open',pageCount===1?'Open your card  →':'Open your book  →'));cover.append(panel);object.append(cover)}
 else{const spread=node('div','book-spread');spread.id='bookSpread';const left=node('section','book-leaf left-leaf'),right=node('section','book-leaf right-leaf');left.append(node('div','ornament','✧'),node('p','leaf-kicker',pageCount===1?'A LITTLE NOTE':'CHAPTER '+String(page).padStart(2,'0')),node('h2','leaf-heading',name?'For '+name:'Made for you'),node('p','leaf-message',message||'A little moment to make you smile.'),node('p','leaf-signature',sender),node('div','ornament','❧'));right.append(node('div','ornament','✧'),node('div','page-media'),node('p','page-note','Loading your surprise…'),node('span','page-number',pageCount===1?'':page+' / '+pageCount));spread.append(left,right);object.append(spread)}
 shell.append(object);const nav=node('nav','book-controls');nav.setAttribute('aria-label','Book navigation');const prev=btn(page===1?'← Cover':'← Previous','book-nav',()=>showPage(Math.max(0,page-1)));prev.disabled=!page;const count=node('span','book-counter',page?(pageCount===1?'Inside your card':'Page '+page+' of '+pageCount):(pageCount===1?'Greeting card':pageCount+' illustrated pages'));count.setAttribute('aria-live','polite');nav.append(prev,count,btn(!page?'Open →':page===pageCount?(pageCount===1?'Close card ↗':'Close book ↗'):'Next →','book-nav primary',()=>showPage(!page?1:page===pageCount?0:page+1)));shell.append(nav);
 if(page&&pageCount>1){const dots=node('div','page-dots');for(let i=1;i<=pageCount;i++){const b=btn(String(i),'page-dot',()=>showPage(i));b.setAttribute('aria-label','Page '+i);if(i===page)b.setAttribute('aria-current','page');dots.append(b)}shell.append(dots)}grid.append(shell);
}
function playPageTurn(spread,front,forward,oldPhoto){
 const sheet=node('div','turn-sheet '+(forward?'turn-left':'turn-right'));
 sheet.setAttribute('aria-hidden','true');sheet.inert=true;
 front.classList.add('turn-face','turn-front');
 const back=spread.querySelector(forward?'.left-leaf':'.right-leaf').cloneNode(true);
 back.classList.add('turn-face','turn-reverse');
 sheet.append(front,back);spread.append(sheet);
 let done=false;
 const finish=()=>{if(done)return;done=true;sheet.remove();if(oldPhoto)URL.revokeObjectURL(oldPhoto)};
 sheet.addEventListener('animationend',e=>{if(e.target===sheet)finish()});
 setTimeout(finish,1000);
}
async function showPage(n,animate=true){
 const previous=page,next=Math.max(0,Math.min(pageCount,n)),forward=next>previous;
 const motion=animate&&next!==previous&&next>0&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const source=motion?document.querySelector(previous===0?'.book-cover':forward?'.right-leaf:not(.turn-face)':'.left-leaf:not(.turn-face)'):null;
 const front=source?.cloneNode(true),oldPhoto=front?photoUrl:'';
 if(front)photoUrl='';
 page=next;renderBook();const spread=el('bookSpread');if(!spread)return;
 if(front)playPageTurn(spread,front,forward,oldPhoto);const request=seq,media=spread.querySelector('.page-media'),note=spread.querySelector('.page-note');if(!recipient&&!studioCalendarId){const img=node('img');img.src=artUrl+'/'+themeImage(scenes[(page-1)%scenes.length])+'.webp';img.alt='Illustrated scene';media.append(img);note.textContent='';return}
 const q=new URLSearchParams({day:String(page)});if(role==='admin')q.set('id',studioCalendarId);
 try{const [card,photo]=await Promise.all([fetch('/api/recipients?'+q+'&card=1',{headers,cache:'no-store'}),fetch('/api/recipients?'+q,{headers,cache:'no-store'})]);if(!card.ok)throw Error('This page could not load. Try again.');const data=await card.json();if(request!==seq)return;const img=node('img');img.alt=data.media?.title||'Your personalised picture';if(photo.ok){const blob=await photo.blob();if(request!==seq)return;photoUrl=URL.createObjectURL(blob);img.src=photoUrl}else img.src=mediaUrl(data.media);img.onerror=()=>{if(request===seq)media.replaceChildren(node('p','','Picture unavailable.'))};media.replaceChildren(img);note.textContent=data.note||''}catch(e){if(request===seq)note.textContent=e.message}
}
document.addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='ArrowRight'&&page<pageCount){e.preventDefault();showPage(page+1)}else if(e.key==='ArrowLeft'&&page>0){e.preventDefault();showPage(page-1)}});
el('grid').addEventListener('touchstart',e=>{touchX=e.changedTouches[0].clientX},{passive:true});el('grid').addEventListener('touchend',e=>{const d=e.changedTouches[0].clientX-touchX;if(d< -65&&page<pageCount)showPage(page+1);else if(d>65&&page>0)showPage(page-1)},{passive:true});
for(const id of ['recipientName','senderName','dedication'])el(id).addEventListener('input',()=>{if(page)showPage(page,false);else renderBook()});
async function start(){if(role==='admin'){const r=await fetch('/api/owner?action=status',{cache:'no-store'});if(!r.ok)throw Error('Book studio is not configured.');const s=await r.json();if(!s.loggedIn){location.replace('/owner.html');return}el('adminHome').hidden=false;el('adminHome').onclick=()=>location.assign('/');el('studioLogout').hidden=false;el('studioLogout').onclick=async()=>{const r=await fetch('/api/owner?action=logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(r.ok)location.replace('/owner.html')}}else if(recipient){const r=await fetch('/api/recipients',{headers,cache:'no-store'});if(!r.ok)throw Error('This invitation is unavailable or has been deleted.');state=await r.json();pageCount=state.unlocked||6;street.style.setProperty('--street','url("'+(state.customBackgroundUrl||coverUrl(state.background))+'")');document.querySelector('.mast h1').textContent=state.recipientName?'A gift for '+state.recipientName:'A gift for you';if(state.preview){el('adminHome').hidden=false;el('adminHome').onclick=()=>location.assign('/#admin=session&edit='+encodeURIComponent(recipient.split('.')[0]))}}else{el('samplePicker').hidden=false;const p=document.querySelector('.mast p');p.hidden=false;p.textContent='Create a beautifully illustrated book or animated greeting card, filled with the things they love.'}renderBook()}
renderBook();start().catch(e=>{el('hint').hidden=false;el('hint').textContent=e.message;el('grid').hidden=true});
