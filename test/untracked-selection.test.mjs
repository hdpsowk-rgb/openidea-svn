import test from 'node:test';
import assert from 'node:assert/strict';
class Element {
 constructor(tag='div'){this.tagName=tag;this.value='';this.checked=false;this.textContent='';this.children=[];this.listeners={};this.dataset={};this.classList={toggle(){},add(){},remove(){}};}
 addEventListener(t,fn){this.listeners[t]=fn;}setAttribute(){}append(...v){this.children.push(...v);}replaceChildren(...v){this.children=v;}click(){this.listeners.click?.({stopPropagation(){}});}focus(){}
}
test('all changes is default, separate untracked selection adds only checked files and folders',async()=>{
 const elements=new Map();const get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
 const tabs=['changes','history','output'].map(n=>{const e=get(n+'-tab');e.dataset.tab=n;return e;});
 const sent=[];let receive;const real=globalThis.setInterval;globalThis.setInterval=()=>0;
 globalThis.window={openidea:{postMessage(s){sent.push(JSON.parse(s));},onMessage(fn){receive=fn;}}};
 globalThis.document={hidden:false,getElementById:get,createElement(t){return new Element(t);},querySelectorAll(s){return s==='[data-tab]'?tabs:[];},querySelector(){return get('main');},addEventListener(){}};
 globalThis.IntersectionObserver=class{observe(){}};
 try {
  await import('../web/app.js?untracked-bulk');
  const lists={names:['日常'],active:'日常'};
  const reply=extra=>{const r=sent.at(-1);receive({client:r.client,generation:r.generation,root:'/project',busy:false,...extra});};
  const entries=[{path:'src/known.php',kind:'file',status:'modified',changelist:'日常'},{path:'new.txt',kind:'file',status:'unversioned'},{path:'folder',kind:'dir',status:'unversioned'},{path:'ignored.tmp',kind:'file',status:'ignored'},{path:'src/new.php',kind:'file',status:'unversioned'}];
  reply({type:'hello',changelists:lists});reply({entries,changelists:lists,info:{url:'file:///repo',revision:1}});
  assert.equal(get('changelist-filter').value,'all');

  const section=key=>get('files').children.find(e=>e.dataset.sectionKey===key);
  assert.ok(section('tracked'));assert.ok(section('untracked'));assert.ok(section('ignored'));
  get('files').children.find(e=>e.dataset.path==='src'&&e.dataset.section==='tracked').click();
  section('tracked').children.find(e=>e.tagName==='button').click();
  const beforeHiddenRevert=sent.length;get('revert').click();assert.equal(sent.length,beforeHiddenRevert,'hidden tracked ancestor stayed active through untracked duplicate');
  section('tracked').children.find(e=>e.tagName==='button').click();
  const trackedFolder=get('files').children.find(e=>e.dataset.path==='src'&&e.dataset.section==='tracked');
  trackedFolder.children.find(e=>e.tagName==='button').click();
  assert.equal(get('files').children.some(e=>e.dataset.path==='src/known.php'),false);
  assert.equal(get('files').children.some(e=>e.dataset.path==='src/new.php'),true,'same-path folders shared collapse state');
  const untrackedFolder=get('files').children.find(e=>e.dataset.path==='src'&&e.dataset.section==='untracked');untrackedFolder.click();
  const beforeRevert=sent.length;get('revert').click();assert.equal(sent.length,beforeRevert,'untracked ancestor reverted hidden tracked changes');
  get('changes-view').value='list';get('changes-view').listeners.change();reply({viewMode:'list'});

  const check=key=>section(key).children.find(e=>e.tagName==='input');
  const row=path=>get('files').children.find(e=>e.dataset.path===path);
  check('tracked').checked=true;check('tracked').listeners.change();
  check('untracked').checked=true;check('untracked').listeners.change();
  assert.equal(row('new.txt').children[0].checked,true);assert.equal(row('folder').children[0].checked,true);
  assert.equal(row('ignored.tmp').children[0].disabled,true);
  assert.equal(get('selected-count').textContent,1,'untracked selection entered commit count');
  get('message').value='only tracked';get('commit').click();assert.deepEqual(sent.at(-1).paths,['src/known.php']);reply({});
  get('add').click();assert.equal(sent.at(-1).action,'add');assert.deepEqual([...sent.at(-1).paths].sort(),['folder','new.txt','src/new.php']);
  reply({needsRefresh:true});reply({entries:[entries[0],{...entries[1],status:'added'},entries[2],entries[3],entries[4]],changelists:lists});
  assert.equal(row('new.txt').children[0].checked,false,'added file selected for commit automatically');
  assert.equal(check('untracked').checked,true,'remaining untracked selection was lost');
  get('filter').value='folder';get('filter').listeners.input();check('untracked').checked=false;check('untracked').listeners.change();
  assert.equal(get('add').disabled,false,'filtered selection cleared hidden untracked items');
  get('filter').value='';get('filter').listeners.input();check('untracked').checked=false;check('untracked').listeners.change();assert.equal(get('add').disabled,true,'empty untracked selection left add enabled');
  get('changelist-filter').value='list:日常';get('changelist-filter').listeners.change();assert.equal(get('selected-count').textContent,0);
 } finally{globalThis.setInterval=real;delete globalThis.window;delete globalThis.document;delete globalThis.IntersectionObserver;}
});
