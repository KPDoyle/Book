import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {applyExperience,pageExperience} from '../lib/experience.js';

const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const source=app.slice(app.indexOf('async function loadSavedPage('),app.indexOf("document.addEventListener('keydown'"));
const engine=readFileSync(new URL('../public/experience.js',import.meta.url),'utf8');
const fixture=applyExperience({doors:[{note:'Fox'},{note:'Cat'},{note:'Dog'},{note:'Badger'}]},{
 activities:{1:{type:'memory',theme:'animals'},2:{type:'jigsaw'},3:{type:'quiz',question:'Which animal meows?',choices:['Dog','Cat','Fox'],answer:1},4:{type:'hunt',theme:'christmas'}}
});
function defer(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}}
class Element{
 constructor(tag,cls='',text=''){this.tagName=tag;this.className=cls;this.textContent=text;this.children=[];this.attributes={};this.dataset={};this.disabled=false;this.src=''}
 append(...nodes){this.children.push(...nodes);nodes.forEach(n=>n.parent=this)}
 replaceChildren(...nodes){this.children=[];this.append(...nodes)}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this)}
 setAttribute(k,v){this.attributes[k]=v}
 querySelector(sel){return this.children.find(n=>sel.startsWith('.')?n.className.split(' ').includes(sel.slice(1)):n.tagName===sel)||this.children.map(n=>n.querySelector(sel)).find(Boolean)||null}
}
function setup({photoResult,cardResult}={}){
 const window={addEventListener(){}},doc={createElement:tag=>new Element(tag),addEventListener(){}};
 const context=vm.createContext({window,document:doc,URLSearchParams,URL:{createObjectURL:()=> 'blob:photo'},seq:1,role:'guest',recipient:'test',state:{experience:fixture.experience},headers:{Authorization:'Bearer test'},studioCalendarId:'',photoUrl:'',node:(tag,cls,text)=>new Element(tag,cls,text),btn:(text,cls,fn)=>Object.assign(new Element('button',cls,text),{onclick:fn}),mediaUrl:media=>media?.url||'',showPage(){},fetch:async url=>{
  const q=new URLSearchParams(url.split('?')[1]),day=Number(q.get('day'));
  if(q.get('card'))return cardResult?cardResult(day):{ok:true,json:async()=>({note:fixture.doors[day-1].note,media:{url:'https://art.test/'+day},experience:pageExperience(fixture,day)})};
  return photoResult?photoResult(day):{ok:false};
 }});
 vm.runInContext(engine,context);context.PostExperience=window.PostExperience;vm.runInContext(source,context);
 function elements(){return {activityLeaf:new Element('section'),media:new Element('div'),note:new Element('p')}}
 function start(day,request=context.seq){const e=elements();return {e,done:context.loadSavedPage({day,request,...e})}}
 return {context,start};
}
async function tick(){await new Promise(r=>setImmediate(r))}
function action(e){return e.activityLeaf.querySelector('.post-exp-action')}
test('saved memory and quiz are visible on the right spread even while its photo is delayed',async()=>{
 const photo=defer(),{context,start}=setup({photoResult:()=>photo.promise});
 const a=start(1);await tick();
 assert.equal(action(a.e).textContent,'Play memory matching');assert.equal(a.e.note.textContent,'Fox');assert.equal(a.e.media.children.length,0);
 context.seq=2;const b=start(3);await tick();
 assert.equal(action(b.e).textContent,'Answer a little quiz');assert.equal(b.e.note.textContent,'Dog');
 assert.equal(b.e.activityLeaf.querySelector('.post-exp-page-actions').dataset.page,'3');
 photo.resolve({ok:false});await Promise.all([a.done,b.done]);
 assert.equal(a.e.media.children.length,0,'a completed former-page request must not insert a stale photo');
 assert.equal(b.e.media.querySelector('img').src,'https://art.test/3');
});
test('picture puzzle is present while waiting, then becomes playable with its saved photo',async()=>{
 const photo=defer(),{start}=setup({photoResult:()=>photo.promise});
 const a=start(2);await tick();assert.equal(action(a.e).disabled,true);assert.equal(action(a.e).textContent,'Loading picture puzzle…');
 photo.resolve({ok:true,blob:async()=>({})});await a.done;
 const img=a.e.media.querySelector('img');assert.equal(img.src,'blob:photo');img.onload();
 assert.equal(action(a.e).disabled,false);assert.equal(action(a.e).textContent,'Solve the picture puzzle');
});
test('photo network failure still exposes a saved hidden-star game and its page note',async()=>{
 const {start}=setup({photoResult:()=>Promise.reject(Error('image failed'))});
 const a=start(4);await a.done;assert.equal(action(a.e).textContent,'Find the hidden stars');assert.equal(a.e.note.textContent,'Badger');
});
test('page metadata with no saved activity removes any stale activity from the initial snapshot',async()=>{
 const {start}=setup({cardResult:()=>({ok:true,json:async()=>({note:'Changed',media:{url:'https://art.test/1'},experience:{activities:{},media:{}}})})});
 const a=start(1);await a.done;assert.equal(action(a.e),null);assert.equal(a.e.note.textContent,'Changed');
});
test('failed page metadata provides a retry instead of silently presenting a stale activity',async()=>{
 const {start}=setup({cardResult:()=>({ok:false})});
 const a=start(2);await a.done;assert.equal(a.e.media.querySelector('button').textContent,'Retry page');assert.equal(action(a.e),null);
});
