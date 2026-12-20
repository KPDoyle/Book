import {config} from '../lib/owner/config.js';
import {get,put,list,del} from '@vercel/blob';
import {randomBytes,createHmac} from 'node:crypto';
import {findGifs,chooseDoorMedia} from '../lib/discovery.js';

import {backgrounds,calendarBackgrounds,backgroundGroups,rotationFor} from '../lib/backgrounds.js';
import {accountSession} from '../lib/owner/session.js';
import {applyExperience,publicExperience,cloneExperience,defaultExperience,checkMedia,mediaLabel,pageExperience,targetDays,unreferencedMediaPaths} from '../lib/experience.js';
const experiencePrefix=id=>'bookpost/experience/'+id+'/';
const prefix='bookpost/books/';
const pathFor=id=>prefix+id+'.json';
const photoTypes={jpeg:{ext:'jpg',mime:'image/jpeg'},gif:{ext:'gif',mime:'image/gif'},webp:{ext:'webp',mime:'image/webp'}};
const photoPrefix=id=>'bookpost/photos/'+id+'/';
const photoPath=(id,day,type)=>photoPrefix(id)+day+'.'+type.ext;
const validPhotoName=/^(\d{1,2})\.(jpg|gif|webp)$/;
async function savedPhotoDays(c){
  const {blobs}=await list({prefix:photoPrefix(c.id),limit:100});
  return [...new Set(blobs.flatMap(blob=>{
    const match=validPhotoName.exec(blob.pathname.slice(photoPrefix(c.id).length));
    const day=match&&Number(match[1]);
    return day&&day<=c.doors.length&&!c.doors[day-1].preferAnimation?[day]:[];
  }))].sort((a,b)=>a-b);
}
const signature=(id,role)=>createHmac('sha256',process.env.CALENDAR_KEY).update('bookpost/'+role+'/'+id).digest('base64url');
function backgroundUrl(c){
  return c.backgroundPath?'/api/recipients?background='+encodeURIComponent(c.id+'.'+signature(c.id,'background'))+'&v='+encodeURIComponent(c.version||''):'';
}
function view(c){
  return {...c,customBackground:Boolean(c.backgroundPath),customBackgroundUrl:backgroundUrl(c),invite:c.id+'.'+signature(c.id,'invite'),test:c.id+'.'+signature(c.id,'preview')};
}
async function read(path){
  const b=await get(path,{access:'private',useCache:false});
  return b?.statusCode===200?new Response(b.stream).json():null;
}
const bad=message=>Object.assign(new Error(message),{status:400});
function requireChoice(value,options){
  if(!options.includes(value))throw bad('Choose a listed background.');
  return value;
}
function personalText(value,max){
  if(value==null)return '';
  if(typeof value!=='string'||value.trim().length>max)throw bad('Personal message exceeds '+max+' characters.');
  return value.trim();
}
function categories(value){
  if(!Array.isArray(value)||!value.length||value.length>8||value.some(s=>typeof s!=='string'||!s.trim()||s.length>200))throw bad('Enter one to eight interests, up to 200 characters each.');
  if(value.some(s=>s.split(/\band\b/i).some(part=>!part.trim())))throw bad('Add an interest on each side of “and”.');
  return [...new Set(value.map(s=>s.trim()))];
}
async function populate(doors,indexes){
  const groups=new Map();
  for(const i of indexes){
    const d=doors[i],key=d.category;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(i);
  }
  const used=new Set(doors.filter((_,i)=>!indexes.includes(i)).map(d=>d.media?.id));
  await Promise.all([...groups].map(async ([,slots])=>{
    const first=doors[slots[0]];
    const found=await findGifs(first.category,{needed:slots.length,exclude:used});
    for(const i of slots){
      const clip=chooseDoorMedia(found,used,i);
      doors[i].media=clip;used.add(clip.id);
    }
  }));
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  if(!process.env.CALENDAR_KEY)return res.status(503).end();
  const backgroundToken=String(req.query.background||'');
  if(req.method==='GET'&&backgroundToken&&backgroundToken!=='1'){
    const [backgroundId,backgroundSig]=backgroundToken.split('.');
    if(!/^[a-f0-9]{32}$/.test(backgroundId||'')||backgroundSig!==signature(backgroundId,'background'))return res.status(403).end();
    const calendar=await read(pathFor(backgroundId));
    if(!calendar?.backgroundPath)return res.status(404).end();
    const image=await get(calendar.backgroundPath,{access:'private',useCache:false});
    if(image?.statusCode!==200||!image.stream)return res.status(404).end();
    res.setHeader('Content-Type','image/jpeg');res.setHeader('Cache-Control','private, no-store');
    return res.send(Buffer.from(await new Response(image.stream).arrayBuffer()));
  }
  const auth=req.headers.authorization?.replace(/^Bearer /,'')||'';
  const session=auth==='session'?await accountSession(req):null;
  const admin=Boolean(session);
  const owns=c=>c&&(c.organiser||config().ownerEmail)===session?.account.email;
  const [linkId,sig]=auth.split('.');
  const id=admin?req.query.id:linkId;
  const validId=typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
  const test=!admin&&validId&&sig===signature(id,'preview');
  if(!admin&&(!validId||(!test&&sig!==signature(id,'invite'))))return res.status(403).end();
  try{
    if(id&&!validId)throw bad('Invalid calendar.');
    if(req.method==='GET'&&admin&&!id){
      let cursor;const calendars=[];
      do{
        const batch=await list({prefix,limit:100,cursor});
        const items=await Promise.all(batch.blobs.map(b=>read(b.pathname)));
        calendars.push(...items.filter(owns).map(c=>({id:c.id,email:c.email,recipientName:c.recipientName||'',pageCount:c.doors.length})));
        cursor=batch.hasMore?batch.cursor:null;
      }while(cursor);
      return res.json({calendars,backgrounds,calendarBackgrounds,backgroundGroups});
    }
    const c=id?await read(pathFor(id)):null;
    if(admin&&c&&!owns(c))return res.status(404).send('Calendar not found.');
    if(req.method==='DELETE'){
      if(!admin)return res.status(403).end();
      if(!validId||req.query.day)throw bad('Select a saved calendar.');
      if(!c)return res.json({deleted:true});
      if(c.version!==req.body?.version)return res.status(409).send('Calendar changed. Reopen it before deleting.');
      const photos=await list({prefix:'bookpost/photos/'+id+'/',limit:100});
      if(photos.blobs.length)await del(photos.blobs.map(photo=>photo.url));
      if(c.backgroundPath)await del(c.backgroundPath);
      const extra=await list({prefix:experiencePrefix(id),limit:100});
      if(extra.blobs.length)await del(extra.blobs.map(b=>b.url));
      await del(pathFor(id));
      return res.json({deleted:true});
    }
    if(id&&!c)return res.status(404).send('Calendar not found.');
    const day=Number(req.query.day);
    if(req.query.day&&(!Number.isInteger(day)||day<1||day>(c?.doors.length||0)))throw bad('Invalid door.');
    const unlocked=c?.doors.length||0;
    // Optional interactive gift features use the same owner/recipient authorization as photos.
    if(req.query.experienceViewed==='1'){
      if(!c||req.method!=='POST'||admin||test||!c.experience?.settings?.trackViews)return res.status(403).end();
      const receipt=experiencePrefix(id)+'viewed.json';
      if(!await read(receipt))await put(receipt,JSON.stringify({viewedAt:new Date().toISOString()}),{access:'private',allowOverwrite:true,contentType:'application/json'});
      return res.json({ok:true});
    }
    if(req.query.experienceStatus==='1'){
      if(!admin||!c||req.method!=='GET')return res.status(403).end();
      const receipt=await read(experiencePrefix(id)+'viewed.json');
      return res.json({viewedAt:receipt?.viewedAt||null});
    }
    if(req.query.experienceMedia==='1'){
      if(!c||!day)throw bad('Choose a page or window.');
      const old=c.experience?.media?.[day];
      if(req.method==='GET'){
        if(!old?.path||!old.path.startsWith(experiencePrefix(id)))return res.status(404).end();
        const item=await get(old.path,{access:'private',useCache:false});
        if(item?.statusCode!==200||!item.stream)return res.status(404).end();
        res.setHeader('Content-Type',old.mime);res.setHeader('X-Content-Type-Options','nosniff');
        return res.send(Buffer.from(await new Response(item.stream).arrayBuffer()));
      }
      if(req.method!=='POST'||!admin)return res.status(403).end();
      if(req.body?.version!==c.version)return res.status(409).send('This gift changed. Reopen it before saving.');
      const next={...c,experience:c.experience?structuredClone(c.experience):defaultExperience()};
      let path='';
      if(req.body.remove===true)delete next.experience.media[day];
      else{
        const days=targetDays(c,day,req.body?.scope||'one','media');
        if(!days.length)return res.status(400).send('Every page or window already has a recording.');
        const mime=String(req.body?.mime||'').split(';')[0].toLowerCase(),bytes=Buffer.from(String(req.body?.data||''),'base64'),extension=checkMedia(mime,bytes);
        const label=mediaLabel(req.body?.label)|| (mime.startsWith('video/')?'Personal video':'Personal voice message');
        path=experiencePrefix(id)+day+'-'+randomBytes(12).toString('hex')+'.'+extension;
        await put(path,bytes,{access:'private',allowOverwrite:false,contentType:mime,cacheControlMaxAge:60});
        for(const d of days)next.experience.media[d]={path,mime,kind:mime.startsWith('video/')?'video':'audio',label};
      }
      try{
        if((await read(pathFor(id)))?.version!==c.version)throw Object.assign(new Error('This gift changed. Reopen it before saving.'),{status:409});
        next.version=randomBytes(12).toString('hex');
        await put(pathFor(id),JSON.stringify(next),{access:'private',allowOverwrite:true,contentType:'application/json'});
      }catch(error){if(path)try{await del(path)}catch{}throw error}
      for(const oldPath of unreferencedMediaPaths(c.experience?.media,next.experience.media))if(oldPath.startsWith(experiencePrefix(id)))try{await del(oldPath)}catch{}
      return res.json(view(next));
    }
    if(req.query.experience==='1'){
      if(!admin||!c||req.method!=='POST')return res.status(403).end();
      if(req.body?.version!==c.version)return res.status(409).send('This gift changed. Reopen it before saving.');
      const next=applyExperience(c,req.body);
      if((await read(pathFor(id)))?.version!==c.version)return res.status(409).send('This gift changed. Reopen it before saving.');
      next.version=randomBytes(12).toString('hex');
      await put(pathFor(id),JSON.stringify(next),{access:'private',allowOverwrite:true,contentType:'application/json'});
      return res.json(view(next));
    }
    if(req.method==='GET'){
      if(day){
        const door=c.doors[day-1];
        if(req.query.card==='1')return res.json({topic:door.category,note:door.note||'',media:door.media,background:door.background||c.background,experience:pageExperience(c,day)});
        if(door.preferAnimation)return res.status(404).end();
        for(const type of Object.values(photoTypes)){
          const photo=await get(photoPath(id,day,type),{access:'private',useCache:false});
          if(photo?.statusCode===200&&photo.stream){res.setHeader('Content-Type',type.mime);return res.send(Buffer.from(await new Response(photo.stream).arrayBuffer()));}
        }
        return res.status(404).end();
      }
      const filled=await savedPhotoDays(c);
      return res.json(admin?{...view(c),filled}:{unlocked,preview:test,recipientName:c.recipientName||'',senderName:c.senderName||'',dedication:c.dedication||'',background:c.background,backgrounds:rotationFor(c.background),customBackground:Boolean(c.backgroundPath),customBackgroundUrl:backgroundUrl(c),experience:publicExperience(c),filled});
    }
    if(!admin)return res.status(403).end();
    if(req.method==='POST'&&day&&c&&typeof req.body?.photo==='string'){
      if(req.body.version && req.body.version!==c.version)return res.status(409).send('Calendar changed. Reopen it before saving.');
      const bytes=Buffer.from(String(req.body?.photo||''),'base64');
      const mime=String(req.body?.photoType||'image/jpeg');
      const type=Object.values(photoTypes).find(t=>t.mime===mime);
      const valid=type?.ext==='jpg'?bytes[0]===255&&bytes[1]===216:
        type?.ext==='gif'?['GIF87a','GIF89a'].includes(bytes.subarray(0,6).toString()):
        type?.ext==='webp'?bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP':false;
      // Base64 expands the payload; keep the JSON request below the function's transport limit.
      if(!type||!valid||bytes.length>3000000)throw bad('Choose a JPEG, GIF or WebP image under 3 MB.');
      const latest=await read(pathFor(id));
      if(latest?.version!==c.version)return res.status(409).send('Book changed. Reopen it before saving.');
      const path=photoPath(id,day,type);
      // Upload the replacement first so an unsuccessful upload cannot remove the old picture.
      await put(path,bytes,{access:'private',allowOverwrite:true,contentType:type.mime});
      const stale=(await list({prefix:photoPrefix(id)+day+'.',limit:10})).blobs.filter(photo=>photo.pathname!==path);
      if(stale.length)await del(stale.map(photo=>photo.url));
      latest.doors[day-1].preferAnimation=false;
      latest.doors[day-1].custom=true;
      latest.version=randomBytes(12).toString('hex');
      await put(pathFor(id),JSON.stringify(latest),{access:'private',allowOverwrite:true,contentType:'application/json'});
      return res.json({saved:true,version:latest.version});
    }
    if(req.method!=='POST')return res.status(405).end();
    const input=req.body||{};
    if(c&&input.version!==c.version)return res.status(409).send('Calendar changed. Reopen it before saving.');
    if(req.query.clone==='1'){
      if(!c||day)throw bad('Select a saved book to use as a template.');
      const email=String(input.email||'').trim();
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)throw bad('Enter a valid email.');
      const background=input.background===c.background?c.background:requireChoice(input.background,backgrounds);
      const cloneId=randomBytes(16).toString('hex');
      const interests=(input.interests==null)?[...(c.interests||[])]:Array.isArray(input.interests)&&!input.interests.length?[]:categories(input.interests);
      const doors=structuredClone(c.doors);
      if(JSON.stringify(interests)!==JSON.stringify(c.interests||[])){
        const filled=new Set(await savedPhotoDays(c)),indexes=[];
        for(let i=0;i<doors.length;i++){
          const old=doors[i],category=interests.length?interests[i%interests.length]:'Christmas';
          if(old.custom||filled.has(i+1))continue;
          if(!interests.length){
            const scene=backgrounds[i%backgrounds.length];
            doors[i]={...old,category,background:'',custom:false,media:{id:'scene:'+scene,scene,title:scene,matchType:'festive'}};
          }else{
            doors[i]={...old,category,background:'',custom:false};
            indexes.push(i);
          }
        }
        await populate(doors,indexes);
      }
      const clone={
        id:cloneId,email,interests,background,backgroundPath:'',experience:cloneExperience(c),
        doors,
        recipientName:personalText(input.recipientName,60),
        senderName:personalText(input.senderName,60),
        dedication:personalText(input.dedication,400),
        organiser:session.account.email,version:randomBytes(12).toString('hex')
      };
      const copied=[];
      async function copyImage(from,to,mime='image/jpeg'){
        const image=await get(from,{access:'private',useCache:false});
        if(image?.statusCode!==200||!image.stream)throw Object.assign(new Error('A template image could not be copied. Reopen the template and retry.'),{status:409});
        const bytes=Buffer.from(await new Response(image.stream).arrayBuffer());
        await put(to,bytes,{access:'private',allowOverwrite:false,contentType:mime,cacheControlMaxAge:60});
        copied.push(to);
      }
      try{
        if(c.backgroundPath&&background===c.background&&!input.clearCustomBackground){
          clone.backgroundPath='bookpost/backgrounds/'+cloneId+'/'+randomBytes(12).toString('hex')+'.jpg';
          await copyImage(c.backgroundPath,clone.backgroundPath);
        }
        const photos=await list({prefix:photoPrefix(id),limit:100});
        const toCopy=photos.blobs.flatMap(photo=>{
          const name=photo.pathname.slice(photoPrefix(id).length);
          const match=validPhotoName.exec(name);
          const page=match&&Number(match[1]);
          const type=match&&Object.values(photoTypes).find(t=>t.ext===match[2]);
          return !page||!type||page>clone.doors.length||clone.doors[page-1].preferAnimation?[]:[{from:photo.pathname,to:photoPrefix(cloneId)+name,mime:type.mime}];
        });
        for(let i=0;i<toCopy.length;i+=4){
          const outcomes=await Promise.allSettled(toCopy.slice(i,i+4).map(({from,to,mime})=>copyImage(from,to,mime)));
          const failure=outcomes.find(result=>result.status==='rejected');
          if(failure)throw failure.reason;
        }
        if((await read(pathFor(id)))?.version!==c.version)throw Object.assign(new Error('The template changed while it was being copied. Please reopen it and try again.'),{status:409});
        await put(pathFor(cloneId),JSON.stringify(clone),{access:'private',allowOverwrite:false,contentType:'application/json'});
      }catch(error){
        if(copied.length)try{await del(copied)}catch{/* Preserve the original error. */}
        throw error;
      }
      return res.status(201).json(view(clone));
    }
    if(req.query.background==='1'){
      if(!c||!admin)return res.status(403).end();
      if(input.clearCustomBackground){
        if(c.backgroundPath)await del(c.backgroundPath);
        const next={...c,backgroundPath:'',version:randomBytes(12).toString('hex')};
        await put(pathFor(id),JSON.stringify(next),{access:'private',allowOverwrite:true,contentType:'application/json'});
        return res.json(view(next));
      }
      const bytes=Buffer.from(String(input.backgroundPhoto||''),'base64');
      if(bytes.length>2500000||bytes[0]!==255||bytes[1]!==216)throw bad('Choose a smaller background image.');
      const pathname='bookpost/backgrounds/'+id+'/'+randomBytes(12).toString('hex')+'.jpg';
      await put(pathname,bytes,{access:'private',allowOverwrite:true,contentType:'image/jpeg',cacheControlMaxAge:60});
      if(c.backgroundPath)await del(c.backgroundPath);
      const next={...c,backgroundPath:pathname,version:randomBytes(12).toString('hex')};
      await put(pathFor(id),JSON.stringify(next),{access:'private',allowOverwrite:true,contentType:'application/json'});
      return res.json(view(next));
    }
    let next;
    if(day){
      if(!c)throw bad('Select a calendar.');
      const category=categories([input.category])[0];
      const old=c.doors[day-1];
      const background=input.background?requireChoice(input.background,backgrounds):'';
      next={...c,doors:[...c.doors]};
      next.doors[day-1]={...old,category,background,note:personalText(input.note??old.note,320),custom:true};
      if(input.browse){
        const matches=await findGifs(category,{needed:25,exclude:new Set([old.media?.id])});
        return res.json({options:matches.map(media=>({media,proof:signature(JSON.stringify([id,day,c.version,category,media]),'animation-option')}))});
      }
      if(input.selection){
        const {media,proof}=input.selection;
        if(!media||proof!==signature(JSON.stringify([id,day,c.version,category,media]),'animation-option'))throw bad('Browse animations again before saving.');
        next.doors[day-1].media=media;
        next.doors[day-1].preferAnimation=true;
      }else if(input.replace){
        const alternatives=await findGifs(category,{needed:25,exclude:new Set([old.media?.id])});
        const used=new Set(c.doors.map(d=>d.media?.id));
        const replacement=alternatives.find(m=>!used.has(m.id))||alternatives[0];
        if(!replacement)return res.status(422).send('No different animation was found. Your current window is still saved. Try another interest or upload a photo.');
        next.doors[day-1].media=replacement;
        next.doors[day-1].preferAnimation=true;
      }else if(category!==old.category)await populate(next.doors,[day-1]);
    }else{
      const email=String(input.email||'').trim();
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)throw bad('Enter a valid email.');
      const interests=(input.interests==null || (Array.isArray(input.interests)&&!input.interests.length))?[]:categories(input.interests),background=requireChoice(input.background,backgrounds);
      const indexes=[];
      const filled=c?new Set(await savedPhotoDays(c)):new Set();
      const pageCount=c?.doors.length??Number(input.pageCount??6);
      if(!Number.isInteger(pageCount)||pageCount<1||pageCount>25)throw bad('Choose between 1 and 25 pages.');
      const doors=Array.from({length:pageCount},(_,i)=>{
        const old=c?.doors[i],category=interests.length?interests[i%interests.length]:'Christmas';
        // Saving only recipient details or style must not replace the copied/saved pages.
        if(old&&(old.custom||filled.has(i+1)||JSON.stringify(interests)===JSON.stringify(c.interests||[])))return old;
        if(!interests.length && !old?.custom){
          const scene=backgrounds[i%backgrounds.length];
          return {category,background:'',note:old?.note||'',custom:false,media:{id:'scene:'+scene,scene,title:scene,matchType:'festive'}};
        }
        if(old&&(old.custom||(c.interests?.length&&old.category===category)))return old;
        indexes.push(i);return {category,background:'',note:old?.note||'',custom:false};
      });
      await populate(doors,indexes);
      next={id:c?.id||randomBytes(16).toString('hex'),email,interests,background,experience:c?.experience,backgroundPath:c?.backgroundPath||'',doors,recipientName:personalText(input.recipientName??c?.recipientName,60),senderName:personalText(input.senderName??c?.senderName,60),dedication:personalText(input.dedication??c?.dedication,400)};
    }
    next.organiser=session.account.email;
    next.version=randomBytes(12).toString('hex');
    // Detect an intervening edit while online search was running.
    if(c&&(await read(pathFor(id)))?.version!==c.version)return res.status(409).send('Calendar changed. Reopen it before saving.');
    await put(pathFor(next.id),JSON.stringify(next),{access:'private',allowOverwrite:!!c,contentType:'application/json'});
    return res.json(view(next));
  }catch(e){return res.status(e.status||503).send(e.status?e.message:'Calendar or content search temporarily unavailable. Please retry.')}
}
