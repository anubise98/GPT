
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
test('closing image preview resumes animation despite restored focus, while respecting reduced motion',()=>{
 const source=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
 const mount=source.slice(source.indexOf('function mountGallery('),source.indexOf('function sendUpload('));
 class Node extends EventTarget {
  constructor(){super();this.children=[];this.style={setProperty(){}};this.dataset={};this.classList={contains:()=>false};this.clientWidth=1000;this.attrs={};this.focused=true;}
  append(n){this.children.push(n)} replaceChildren(){this.children=[]}
  setAttribute(k,v){this.attrs[k]=v}getAttribute(k){return this.attrs[k]}
  matches(){return this.focused}
 }
 const gallery=new Node(),document=new EventTarget();document.hidden=false;
 const reduced=new EventTarget();reduced.matches=false;
 const modal=new EventTarget();modal.open=false;
 const viewer={open:false},frames=new Map();let frameId=0;
 const context={data:{slideSizes:{width:280,height:210,home:100,galleries:100}},document,modal,AbortController,
  $:()=>viewer,el:()=>new Node(),previewUrl:s=>s,
  matchMedia:q=>q.includes('reduced')?reduced:{matches:false},
  requestAnimationFrame:fn=>{frames.set(++frameId,fn);return frameId},
  cancelAnimationFrame:id=>frames.delete(id),
  ResizeObserver:class{observe(){}disconnect(){}},
  IntersectionObserver:class{constructor(fn){this.fn=fn}observe(){this.fn([{isIntersecting:true}])}disconnect(){}}
 };
 vm.createContext(context);vm.runInContext(mount,context);
 const dispose=context.mountGallery(gallery,[{image:'a',name:'A'},{image:'b',name:'B'}],'Gallery');
 const tick=()=>{const tasks=[...frames.values()];frames.clear();tasks.forEach(fn=>fn(100));};
 tick();assert.equal(frames.size,0,'focused gallery initially pauses');
 viewer.open=true;document.dispatchEvent(new Event('gallery-preview-open'));tick();assert.equal(frames.size,1);
 viewer.open=false;const close=new Event('gallery-preview-close');close.detail=gallery;document.dispatchEvent(close);
 tick();assert.equal(frames.size,1,'restored focus does not stop animation after close');
 gallery.dispatchEvent(new Event('pointerleave'));tick();assert.equal(frames.size,1,'moving away after close must not require another click');
 reduced.matches=true;reduced.dispatchEvent(new Event('change'));tick();assert.equal(frames.size,0);
 reduced.matches=false;reduced.dispatchEvent(new Event('change'));tick();assert.equal(frames.size,1);
 gallery.dispatchEvent(new Event('focusin'));tick();assert.equal(frames.size,0,'new deliberate keyboard focus still pauses');
 dispose();document.dispatchEvent(close);assert.equal(frames.size,0,'cleanup removes listeners');
});
