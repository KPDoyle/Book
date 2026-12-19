import {list,put} from '@vercel/blob';
import {ownerSession} from '../lib/owner/session.js';
import {LIMITS,planInput,planMessages,parsePlan,imageInput} from '../lib/creative.js';

const gateway='https://ai-gateway.vercel.sh/v1';
const token=req=>process.env.AI_GATEWAY_API_KEY||req.headers['x-vercel-oidc-token']||process.env.VERCEL_OIDC_TOKEN;
const pathFor=kind=>'bookpost/creative-quota/'+new Date().toISOString().slice(0,10)+'/'+kind+'/';

async function remaining(kind){
  const {blobs}=await list({prefix:pathFor(kind),limit:100});
  return Math.max(0,LIMITS[kind]-blobs.length);
}
// Every request reserves one persistent unique slot before contacting the model.
async function reserve(kind){
  const prefix=pathFor(kind),{blobs}=await list({prefix,limit:100});
  const used=new Set(blobs.map(b=>b.pathname));
  for(let slot=1;slot<=LIMITS[kind];slot++){
    const path=prefix+slot+'.json';
    if(used.has(path))continue;
    try{
      await put(path,'{}',{access:'private',allowOverwrite:false,addRandomSuffix:false,contentType:'application/json'});
      return true;
    }catch(error){
      // A concurrent request may have reserved this slot. Other storage failures fail closed.
      if(!/already exists|overwrite|conflict/i.test(String(error?.message)))throw error;
    }
  }
  return false;
}

async function gatewayRequest(req,path,body){
  const result=await fetch(gateway+path,{
    method:'POST',headers:{Authorization:'Bearer '+token(req),'Content-Type':'application/json'},body:JSON.stringify(body),
    signal:AbortSignal.timeout(path.includes('images')?170000:55000)
  });
  if(!result.ok){
    // Do not log the prompt, provider response body or credentials.
    console.warn('Book creative upstream status',result.status);
    const error=new Error(result.status===401||result.status===403?'AI Gateway access is not enabled for Book Post. Contact the owner.':result.status===402?'AI Gateway has insufficient credit. Check your Vercel AI Gateway billing.':result.status===429?'The AI service is busy or has reached its usage limit. Please try again later.':'The AI provider could not complete this request. Try a simpler brief or try again.');
    error.status=502;throw error;
  }
  return result.json();
}

export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  try{
    if(req.headers.authorization!=='Bearer session'||!await ownerSession(req))return res.status(403).send('AI Creative Studio is available to the Book Post owner during testing.');
    const kind=req.query.action;
    if(req.method==='GET'&&kind==='status'){
      return res.json({enabled:true,configured:Boolean(token(req)),imagesRemaining:await remaining('image'),plansRemaining:await remaining('plan'),limits:LIMITS});
    }
    if(req.method!=='POST'||!['plan','image'].includes(kind))return res.status(405).end();
    if(!token(req))return res.status(503).send('AI Gateway is not configured for this deployment.');
    let input;
    try{input=kind==='plan'?planInput(req.body):imageInput(req.body)}
    catch(error){return res.status(400).send(error.message)}
    if(!await reserve(kind))return res.status(429).send('Today’s AI trial limit has been reached. Try again tomorrow (UTC).');
    if(kind==='plan'){
      const result=await gatewayRequest(req,'/chat/completions',{
        model:'openai/gpt-6-luna',messages:planMessages(input),response_format:{type:'json_object'},max_completion_tokens:12000
      });
      const plan=parsePlan(result.choices?.[0]?.message?.content,input);
      return res.json(plan);
    }
    const result=await gatewayRequest(req,'/images/generations',{
      model:'openai/gpt-image-2',prompt:input.prompt,size:input.size,n:1,quality:'medium',output_format:'jpeg',output_compression:80
    });
    const encoded=result.data?.[0]?.b64_json;
    if(typeof encoded!=='string')return res.status(502).send('The image provider did not return an image. Please retry.');
    const bytes=Buffer.from(encoded,'base64');
    if(bytes.length>4200000||bytes.length<100)return res.status(502).send('The generated image was too large or incomplete. Please try again.');
    const mime=bytes[0]===255&&bytes[1]===216?'image/jpeg':bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'image/png':bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP'?'image/webp':null;
    if(!mime)return res.status(502).send('The model returned an unsupported image.');
    res.setHeader('Content-Type',mime);return res.send(bytes);
  }catch(error){
    if(error.status)return res.status(error.status).send(error.message);
    console.warn('Book creative request failed',error?.name||'Error');
    return res.status(503).send('AI Creative Studio is temporarily unavailable. Your saved book is unchanged.');
  }
}
