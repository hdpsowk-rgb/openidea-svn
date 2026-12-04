import test from 'node:test';
import assert from 'node:assert/strict';
class Element {
 constructor(tag='div'){this.tagName=tag;this.value='';this.checked=false;this.textContent='';this.children=[];this.listeners={};this.dataset={};this.classList={toggle(){},add(){},remove(){}};}
 addEventListener(t,fn){this.listeners[t]=fn;}setAttribute(){}append(...v){this.children.push(...v);}replaceChildren(...v){this.children=v;}click(){this.listeners.click?.({stopPropagation(){}});}focus(){}
}
test('native list filters clear hidden selections and list moves are explicit',async()=>{
 const elements=new Map();const get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
 const tabs=['changes','history','output'].map(n=>{let e=get(n+'-tab');e.dataset.tab=n;return e;});
 const sent=[];let receive;const real=globalThis.setInterval;globalThis.setInterval=()=>0;
 globalThis.window={openidea:{postMessage(s){sent.push(JSON.parse(s));},onMessage(fn){receive=fn;}}};
 globalThis.document={hidden:false,getElementById:get,createElement(t){return new Element(t);},querySelectorAll(s){return s==='[data-tab]'?tabs:[];},querySelector(){return get('main');},addEventListener(){}};
 globalThis.IntersectionObserver=class{observe(){}};
 try {
  await import('../web/app.js?native-lists');
  const reply=extra=>{const r=sent.at(-1);receive({client:r.client,generation:r.generation,root:'/project',busy:false,...extra});};
  const lists={names:['日常','不提交'],active:'日常'};
  reply({type:'hello',changelists:lists});
  const entries=[{path:'a.php',kind:'file',status:'modified',changelist:'日常'},{path:'secret.php',kind:'file',status:'modified',changelist:'不提交'},{path:'new.php',kind:'file',status:'unversioned'}];
  reply({entries,changelists:lists,info:{url:'file:///repo',revision:1}});
  assert.equal(get('changelist-filter').value,'all');
  get('changelist-filter').value='list:日常';get('changelist-filter').listeners.change();
  const paths=()=>get('files').children.filter(e=>e.dataset.path).map(e=>e.dataset.path);
  assert.deepEqual(paths(),['a.php']);
  get('files').children.find(e=>e.dataset.path==='a.php').click();assert.equal(get('move-list-button').disabled,false,'clicking a file did not enable move');
  get('check-all').checked=true;get('check-all').listeners.change();assert.equal(get('selected-count').textContent,1);
  get('changelist-filter').value='list:不提交';get('changelist-filter').listeners.change();assert.equal(get('selected-count').textContent,0);
  assert.deepEqual(paths(),['secret.php']);assert.equal(sent.filter(r=>r.action==='commit').length,0);
  get('check-all').checked=true;get('check-all').listeners.change();get('move-list').value='list:日常';get('move-list-button').click();
  assert.equal(sent.at(-1).action,'changelist-move');assert.deepEqual(sent.at(-1).paths,['secret.php']);assert.equal(sent.at(-1).changelistName,'日常');
  reply({needsRefresh:true});reply({entries,changelists:lists});
  get('changelist-filter').value='special:unversioned';get('changelist-filter').listeners.change();assert.deepEqual(paths(),['new.php']);
  get('new-list').click();assert.equal(sent.at(-1).action,'changelist-create');
 } finally{globalThis.setInterval=real;delete globalThis.window;delete globalThis.document;delete globalThis.IntersectionObserver;}
});
