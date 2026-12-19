import test from 'node:test';
import assert from 'node:assert/strict';
import {planInput,planMessages,parsePlan,imageInput,LIMITS} from '../lib/creative.js';
const base={brief:'Snowy village and a fox',style:'Watercolour',pages:[1,2],cover:true,images:true,notes:true};
test('validates the selected scope and strips noncreative fields',()=>{
  const input=planInput({...base,email:'private@example.com',id:'private',pages:[1,1,2]});
  assert.deepEqual(input.pages,[1,2]);
  assert.ok(!JSON.stringify(planMessages(input)).includes('private@example.com'));
  assert.throws(()=>planInput({...base,pages:[26]}));
  assert.throws(()=>planInput({...base,brief:''}));
  assert.throws(()=>planInput({...base,pages:[],cover:false}));
});
test('validates and limits drafts, preserving exact selected page order',()=>{
  const input=planInput(base);
  const response=JSON.stringify({visualDirection:'Blue and gold',coverPrompt:'Fox under snow',pages:[{page:2,imagePrompt:'Village',note:'Warm wishes'},{page:1,imagePrompt:'Snow',note:'x'.repeat(400)}]});
  const parsed=parsePlan(response,input);
  assert.deepEqual(parsed.pages.map(p=>p.page),[1,2]);
  assert.equal(parsed.pages[0].note.length,320);
  assert.throws(()=>parsePlan(JSON.stringify({visualDirection:'Blue',coverPrompt:'Cover',pages:[]}),input));
});
test('notes-only and cover-only skip unrequested assets',()=>{
  const input=planInput({...base,cover:false,images:false,pages:[4]});
  const draft=parsePlan(JSON.stringify({visualDirection:'Blue',pages:[{page:4,note:'Hello',imagePrompt:'Ignore'}]}),input);
  assert.equal(draft.coverPrompt,'');assert.equal(draft.pages[0].imagePrompt,'');
  const cover=planInput({...base,pages:[],notes:false,images:false});
  assert.deepEqual(parsePlan(JSON.stringify({visualDirection:'Blue',coverPrompt:'Snow',pages:[]}),cover).pages,[]);
});
test('uses different dimensions for covers and pages and limits trial requests',()=>{
  assert.equal(imageInput({prompt:'Fox',cover:true}).size,'1536x1024');
  assert.equal(imageInput({prompt:'Fox',cover:false}).size,'1024x1024');
  assert.throws(()=>imageInput({prompt:''}));
  assert.equal(LIMITS.image,32);
});
