// Shared by the storefront and the admin's live preview.
function mountHomeStrip(host, config, previewDevice){
 host.replaceChildren();
 host.hidden=!config?.images?.length||(!previewDevice&&!config.enabled);
 if(host.hidden)return ()=>{};
 const images=config.images;
 const mobile=matchMedia('(max-width: 600px)');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const abort=new AbortController(),events={signal:abort.signal};
 let index=0,timer,paused=false,inView=true;
 const shell=el('div'),intro=el('div'),controls=el('div'),track=el('div');
 shell.className='hs-inner';intro.className='hs-copy';controls.className='hs-controls';track.className='hs-track';
 if(config.kicker)intro.append(el('small',config.kicker));
 if(config.heading)intro.append(el('h2',config.heading));
 intro.append(controls);shell.append(intro,track);host.append(shell);
 const selectedLayout=()=>config[previewDevice||(mobile.matches?'mobile':'desktop')];
 const hasMore=()=>images.length>selectedLayout().count;
 const autoplay=()=>config.mode!=='still'&&hasMore()&&!reduced.matches;
 function schedule(){
  clearTimeout(timer);
  if(!paused&&inView&&autoplay()&&!document.hidden&&!abort.signal.aborted)
   timer=setTimeout(()=>draw(index+1,true),config.seconds*1000)
 }
 function draw(start,animate){
  index=(start+images.length)%images.length;
  const layout=selectedLayout(),count=Math.min(layout.count,images.length);
  while(track.children.length>count)track.lastElementChild.remove();
  for(let j=0;j<count;j++){
   let slot=track.children[j];
   if(!slot){
    slot=btn('',()=>{const item=images[Number(slot.dataset.index)];showGalleryImage(item.image,item.name,item.detail,slot.lastElementChild,false)});
    slot.className='hs-photo';track.append(slot)
   }
   const n=(index+j)%images.length,item=images[n],old=slot.lastElementChild;
   slot.dataset.index=n;slot.setAttribute('aria-label','ขยายภาพ '+item.name);
   const img=photo(item.image,item.name);img.style.objectFit=config.fit;img.loading='eager';
   slot.replaceChildren(img);
   if(!animate||!old||reduced.matches||config.mode==='still')continue;
   old.setAttribute('aria-hidden','true');slot.prepend(old);
   const options={duration:config.mode==='fade'?900:730,easing:'ease-in-out'};
   let incoming;
   if(config.mode==='fade'){
    incoming=img.animate([{opacity:0},{opacity:1}],options)
   }else{
    const axis=['left','right'].includes(config.direction)?'X':'Y';
    const sign=['left','up'].includes(config.direction)?-1:1;
    const shift=x=>({transform:'translate'+axis+'('+x+'%)'});
    old.animate([shift(0),shift(sign*100)],options);
    incoming=img.animate([shift(-sign*100),shift(0)],options)
   }
   incoming.onfinish=()=>old.remove()
  }
  for(const [i,dot] of Array.from(controls.querySelectorAll('.hs-dot')).entries())dot.setAttribute('aria-current',String(i===index));
  const pos=controls.querySelector('output');if(pos)pos.textContent=(index+1)+' / '+images.length;
  schedule()
 }
 function layout(){
  const size=selectedLayout();
  shell.style.setProperty('--hs-width',size.width+'%');
  shell.style.setProperty('--hs-height',size.height+'px');
  shell.dataset.layout=!config.kicker&&!config.heading?'bare':size.count===3||size.width>70?'stack':'side';
  controls.replaceChildren();controls.hidden=!hasMore();
  intro.hidden=!config.kicker&&!config.heading&&!hasMore();
  if(hasMore()){
   if(images.length<=5){
    images.forEach((item,i)=>{
     const dot=btn('',()=>draw(i,true));dot.className='hs-dot';
     dot.setAttribute('aria-label','เริ่มที่รูป '+(i+1)+' '+item.name);controls.append(dot)
    })
   }else{
    const prev=btn('‹',()=>draw(index-1,true)),next=btn('›',()=>draw(index+1,true));
    prev.setAttribute('aria-label','ภาพก่อนหน้า');next.setAttribute('aria-label','ภาพถัดไป');
    controls.append(prev,el('output'),next)
   }
   if(autoplay()){
    const toggle=btn('',()=>{paused=!paused;sync();schedule()});
    function sync(){toggle.textContent=paused?'▶':'Ⅱ';toggle.setAttribute('aria-label',paused?'เล่นต่อ':'หยุดชั่วคราว')}
    sync();controls.append(toggle)
   }
  }
  draw(hasMore()?index:0,false)
 }
 layout();
 if(!previewDevice)mobile.addEventListener('change',layout,events);
 reduced.addEventListener('change',layout,events);
 document.addEventListener('visibilitychange',schedule,events);
 const watch=new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;schedule()});
 watch.observe(host);
 return ()=>{abort.abort();watch.disconnect();clearTimeout(timer)}
}

function slidePanel(){
 const tabs=el('div'),main=el('div'),extra=el('div');
 tabs.className='hs-tabs';main.className='panel';extra.hidden=true;
 const first=btn('สไลด์หลัก',()=>choose(false)),second=btn('ภาพใต้สไลด์หลัก',()=>choose(true));
 tabs.append(first,second);panel.append(tabs,main,extra);
 let loading=false,editor,disposed=false;
 disposeSlideEditor=()=>{disposed=true;editor?.dispose()};
 async function choose(secondary){
  main.hidden=secondary;extra.hidden=!secondary;
  first.setAttribute('aria-pressed',String(!secondary));second.setAttribute('aria-pressed',String(secondary));
  if(!secondary||editor||loading)return;
  loading=true;extra.replaceChildren(el('p','กำลังโหลดชุดภาพ…'));
  try{
   const response=await fetch('/api/strip-settings',{cache:'no-store'});
   if(!response.ok)throw Error(await response.text());
   const config=await response.json();
   if(!disposed)editor=editHomeStrip(extra,config)
  }catch(error){extra.replaceChildren(el('p',error.message),btn('ลองใหม่',()=>choose(true)))}
  finally{loading=false}
 }
 primarySlidePanel(main);choose(false)
}

function editHomeStrip(host,config){
 let device='desktop',stopPreview,disposed=false;
 const queued=new Set(),remove=[];
 const form=el('form'),body=el('fieldset'),fields=el('div'),preview=el('div'),gallery=el('div');
 const info=el('p'),status=el('p'),save=el('button','บันทึกชุดภาพ');
 form.className='hs-editor';fields.className='hs-fields';gallery.className='hs-list';
 preview.className='home-strip';status.setAttribute('role','status');
 const enabled=el('input'),switchLabel=el('label');
 enabled.type='checkbox';enabled.checked=config.enabled;switchLabel.className='hs-switch';
 switchLabel.append(enabled,' แสดงบนหน้าร้าน');
 const head=el('div');head.className='hs-row';head.append(el('h3','ภาพใต้สไลด์หลัก'),switchLabel);
 body.append(head,el('p','แสดงเหนือกล่องจุดเด่นของร้าน • เว้นข้อความว่างเพื่อซ่อนแต่ละบรรทัด'),fields);
 function textInput(target,label,value,max){
  const input=field(target,label,'text');input.required=false;input.maxLength=max;input.value=value;return input
 }
 for(const [key,label,max] of [['kicker','ข้อความเหนือหัวเรื่อง',60],['heading','หัวเรื่อง',100]]){
  const input=textInput(fields,label,config[key],max);
  input.oninput=()=>{config[key]=input.value.trim();update()}
 }
 function select(parent,label,choices,selected,change){
  const input=field(parent,label,'',[]);
  for(const [value,title] of choices){const opt=el('option',title);opt.value=value;input.append(opt)}
  input.value=selected;input.onchange=()=>{change(input.value);update()};return input
 }
 select(fields,'รูปแบบการแสดงผล',[['still','ภาพนิ่ง'],['fade','เฟดซ้อน'],['slide','เลื่อนภาพ']],config.mode,v=>config.mode=v);
 const direction=select(fields,'ทิศทางการเลื่อน',[['left','ขวาไปซ้าย'],['right','ซ้ายไปขวา'],['up','ล่างขึ้นบน'],['down','บนลงล่าง']],config.direction,v=>config.direction=v);
 select(fields,'การจัดภาพ',[['contain','เห็นภาพครบ'],['cover','เต็มกรอบ']],config.fit,v=>config.fit=v);
 const seconds=select(fields,'เปลี่ยนภาพทุก',Array.from({length:8},(_,i)=>[i+2,(i+2)+' วินาที']),config.seconds,v=>config.seconds=Number(v));
 const deviceRow=el('div'),sizes=el('div'),frame=el('div'),empty=el('p','เลือกรูปด้านล่างเพื่อดูตัวอย่าง');
 deviceRow.className='hs-tabs';sizes.className='hs-fields';frame.className='hs-frame';
 const desktop=btn('คอมพิวเตอร์',()=>sizeForm('desktop')),mobile=btn('มือถือ',()=>sizeForm('mobile'));
 deviceRow.append(desktop,mobile);frame.append(preview,empty);
 body.append(deviceRow,sizes,frame,info);
 function sizeForm(key){
  device=key;sizes.replaceChildren();const current=config[key];
  desktop.setAttribute('aria-pressed',String(key==='desktop'));mobile.setAttribute('aria-pressed',String(key==='mobile'));
  frame.dataset.device=key;
  select(sizes,'จำนวนภาพต่อแถว',Array.from({length:key==='mobile'?2:3},(_,i)=>[i+1,(i+1)+' ภาพ']),current.count,v=>current.count=Number(v));
  for(const [prop,label,min,max,unit] of [['width','ความกว้าง',30,100,'%'],['height','ความสูง',60,330,' px']]){
   const wrap=el('label',label+' '),out=el('output'),range=el('input');
   range.type='range';range.min=min;range.max=max;range.value=current[prop];out.textContent=range.value+unit;
   range.oninput=()=>{current[prop]=range.valueAsNumber;out.textContent=range.value+unit;update()};
   wrap.append(out,range);sizes.append(wrap)
  }
  update()
 }
 function update(){
  stopPreview?.();empty.hidden=config.images.length>0;
  direction.disabled=config.mode!=='slide';seconds.disabled=config.mode==='still';
  stopPreview=mountHomeStrip(preview,config,device);
  info.textContent=(enabled.checked?'เปิดแสดงบนหน้าร้านเมื่อบันทึก':'ตัวอย่างเท่านั้น · ปิดการแสดงบนหน้าร้าน')+
   (config.images.length&&config.images.length<=config[device].count?' · แสดงครบทุกภาพ จึงไม่เลื่อนอัตโนมัติ':'')
 }
 enabled.onchange=update;
 const pick=fileField(body);pick.multiple=true;pick.required=false;
 pick.onchange=()=>{
  try{
   const files=Array.from(pick.files).map(readImage);
   for(const file of files){
    const image=URL.createObjectURL(file);queued.add(image);
    config.images.push({file,image,name:file.name.replace(/\.[^.]+$/,'').slice(0,80)||'ภาพงานปัก',detail:''})
   }
   status.textContent='';list();update()
  }catch(error){status.textContent=error.message}
  pick.value=''
 };
 const meters=el('div'),footer=el('div');footer.className='hs-row';
 footer.append(status,save);body.append(gallery,meters,footer);form.append(body);host.replaceChildren(form);
 function list(){
  gallery.replaceChildren();
  config.images.forEach((item,i)=>{
   const card=el('article'),controls=el('div');controls.className='hs-row';
   const image=photo(item.image,item.name);
   card.append(el('strong','ภาพที่ '+(i+1)+(item.file||item.pending?' · รอบันทึก':'')),image);
   const name=textInput(card,'ชื่อภาพ',item.name,80);name.required=true;
   name.oninput=()=>{item.name=name.value;image.alt=item.name};
   const detail=detailField(card,item.detail);detail.oninput=()=>item.detail=detail.value;
   function move(delta){
    config.images.splice(i,1);config.images.splice(i+delta,0,item);list();update();
    gallery.children[i+delta].querySelector('input').focus({preventScroll:true})
   }
   const earlier=btn('ก่อนหน้า',()=>move(-1)),later=btn('ถัดไป',()=>move(1));
   earlier.disabled=i===0;later.disabled=i===config.images.length-1;
   const del=btn('ลบรูป',()=>{
    if(!confirm('นำภาพที่ '+(i+1)+' ออกจากชุดเมื่อบันทึก?'))return;
    if(item.id)remove.push(item.id);
    if(queued.delete(item.image))URL.revokeObjectURL(item.image);
    config.images.splice(i,1);list();update()
   });del.className='hs-delete';
   controls.append(earlier,later,del);card.append(controls);gallery.append(card)
  })
 }
 list();sizeForm(device);
 form.onsubmit=async e=>{
  e.preventDefault();
  if(config.images.some(i=>!i.name.trim())){status.textContent='กรุณากรอกชื่อภาพให้ครบ';return}
  if(remove.length&&!confirm('ย้าย '+remove.length+' รูปไปถังขยะ 30 วัน และบันทึกชุดภาพนี้?'))return;
  body.disabled=true;meters.replaceChildren();status.textContent='กำลังบันทึก…';
  try{
   for(const item of config.images){
    if(!item.file)continue;
    if(disposed)return;
    meters.append(el('div',item.name));
    const result=await postChange('strip-image',{image:item.file,name:item.name,detail:item.detail},uploadMeter(meters,item.file));
    const uploaded=JSON.parse(result);
    if(queued.delete(item.image))URL.revokeObjectURL(item.image);
    Object.assign(item,uploaded,{pending:true});delete item.file
   }
   if(disposed)return;
   const {images,...settings}=config;
   const items=images.map(({id,name,detail})=>({id,name,detail}));
   await postChange('strip-settings',{...settings,enabled:enabled.checked,items,remove});
   const response=await fetch('/api/strip-settings',{cache:'no-store'});
   if(!response.ok)throw Error('บันทึกแล้ว กรุณาเปิดเมนูใหม่เพื่อโหลดข้อมูล');
   Object.assign(config,await response.json());remove.length=0;
   status.textContent='บันทึกชุดภาพแล้ว';meters.replaceChildren()
  }catch(error){status.textContent=error.message||'บันทึกไม่สำเร็จ'}
  finally{if(!disposed){body.disabled=false;list();update()}}
 };
 return {dispose(){disposed=true;stopPreview?.();for(const url of queued)URL.revokeObjectURL(url)}}
}
