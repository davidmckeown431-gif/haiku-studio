const $=id=>document.getElementById(id),targets=[5,7,5]
const rows=targets.map((n,i)=>{
 const r=document.createElement('div')
 r.className='row'
 r.innerHTML='<input placeholder="'+['First','Second','Third'][i]+' line" aria-label="Line '+(i+1)+'" autocomplete="off" autocorrect="on" autocapitalize="off" spellcheck="true"><button><b>0</b><i></i>'+n+'</button>'
 $('lines').append(r)
 const input=r.firstChild,button=r.lastChild
 input.oninput=e=>{
  rows[i].manual=null
  changed()
  if(i===2&&!e.isComposing)queueReflow()
 }
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)rows[i+1]?.input.focus()}
 return {input,button,manual:null}
})
function render(){
 let valid=true
 rows.forEach(({input,button,manual},i)=>{
 const n=manual??count(input.value),t=targets[i]
 button.firstChild.textContent=n
 button.className=n===t?'ok':n>t?'over':''
 button.title=n+' of '+t+' syllables. Adjust count'
 button.setAttribute("aria-label","Line "+(i+1)+", "+button.title)
 button.classList.toggle("manual",manual!=null)
 if(n!==t||!/[\p{L}\p{N}]/u.test(input.value))valid=false
 })
 $('finish').disabled=!valid||!!samePoem(snapshot(),completed)
 requestAnimationFrame(fitLines)
}
const panel=document.querySelector('dialog'),statusLine=$('status'),prefix='haiku.studio.'
let current={},dirty=false,completed=null
let sketching=false
let studioWork=read('work')||{}
const pad=read('sketchbook')||{pages:[{}],index:0}

function remember(){
 if(!sketching){
  studioWork={poem:snapshot(),dirty}
  return write('work',studioWork)
 }
 pad.pages[pad.index]=snapshot()
 $('position').textContent='Sketch '+(pad.index+1)+' of '+pad.pages.length
 $('prev').disabled=pad.index===0
 $('next').disabled=pad.index===pad.pages.length-1
 $('copyDraft').disabled=!hasText()
 return write('sketchbook',pad)
}
function setMode(on){
 sketching=on
 document.body.classList.toggle('sketching',on)
 $('studio').setAttribute('aria-pressed',String(!on))
 $('sketch').setAttribute('aria-pressed',String(on))
 $('compose').title=on?'New sketch':'New poem'
 $('compose').setAttribute('aria-label',$('compose').title)
 if(on)loadPoem(pad.pages[pad.index])
 else loadPoem(studioWork.poem,studioWork.dirty)
 write('sketchMode',on)
}
function turnPage(index){
 pad.index=index
 loadPoem(pad.pages[index])
 rows[0].input.focus()
}
function newSketch(){
 const end=pad.pages.length-1
 if(pad.pages[end].lines?.some(line=>line.trim()))pad.pages.push({})
 turnPage(pad.pages.length-1)
}
$('prev').onclick=()=>turnPage(pad.index-1)
$('next').onclick=()=>turnPage(pad.index+1)
$('fresh').onclick=newSketch
$('sketch').onclick=()=>{if(!sketching)setMode(true);rows[0].input.focus()}
$('studio').onclick=()=>{if(sketching)setMode(false)}
$('copyDraft').onclick=()=>{
 if(!hasText())return
 const id=Date.now()+'-'+Math.random()
 const draft={...snapshot(),id,done:false,updated:Date.now()}
 if(write('poem.'+id,draft)){
  $('copyDraft').disabled=true
  statusLine.textContent='Draft copied to Library'
 }
}
let reflowTimer,keepBreak=false
const middle=rows[1].input,last=rows[2].input

function queueReflow(){
 clearTimeout(reflowTimer)
 if(!keepBreak)reflowTimer=setTimeout(reflow,650)
}
last.onfocus=queueReflow
last.oncompositionstart=()=>clearTimeout(reflowTimer)
last.oncompositionend=queueReflow
last.onkeydown=e=>{
 if(e.key==='Enter'&&!e.isComposing)reflow()
}

function reflow(){
 clearTimeout(reflowTimer)
 if(keepBreak||panel.open||rows[1].manual!=null||rows[2].manual!=null)return
 const before=middle.value,original=last.value
 const excess=count(original)-targets[2],room=targets[1]-count(before)
 if(excess<=0||room<excess)return

 // Move the smallest whole-word prefix that brings the last line within five.
 for(const gap of original.matchAll(/\s+/gu)){
  const start=gap.index+gap[0].length
  const moved=original.slice(0,gap.index).trim()
  const beats=count(moved)
  if(beats<excess)continue
  const rest=original.slice(start)
  if(beats>room||!count(rest))return
  const caret=last.selectionStart
  middle.value=[before.trimEnd(),moved].filter(Boolean).join(' ')
  last.value=rest
  last.setSelectionRange(Math.max(0,caret-start),Math.max(0,caret-start))
  changed()
  if(statusLine.textContent)return
  const undo=document.createElement('button')
  undo.textContent='Undo'
  undo.onclick=()=>{
   middle.value=before
   last.value=original
   changed()
   keepBreak=true
   last.focus()
   last.setSelectionRange(caret,caret)
  }
  statusLine.append('Moved to line two · ',undo)
  return
 }
}
function read(key){
 try{return JSON.parse(localStorage.getItem(prefix+key))}
 catch{return null}
}
function write(key,data){
 try{localStorage.setItem(prefix+key,JSON.stringify(data));return true}
 catch{statusLine.textContent='Storage unavailable. Export a copy before leaving.';return false}
}
function snapshot(){
 return {...current,title:$('heading').value,lines:rows.map(r=>r.input.value),counts:rows.map(r=>r.manual)}
}
function hasText(){
 const p=snapshot()
 return [p.title,...p.lines].some(s=>s.trim())
}
function changed(){
 clearTimeout(reflowTimer)
 keepBreak=false
 dirty=true
 statusLine.textContent=''
 render()
 remember()
}
function format(day){
 return day?new Date(day+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):''
}
function setDate(day){
 current.date=day
 $('date').textContent=format(day)||'+ Add date'
}
function loadPoem(p={},edited=false){
 clearTimeout(reflowTimer)
 keepBreak=false
 // Keep the revision list out of the per-keystroke recovery copy.
 const record=sketching?null:p.history?p:p.id?read('poem.'+p.id):null
 completed=record?.done?record:null
 if(p.hasDraft)p={...p.history[0],id:p.id}
 const {history,hasDraft,...fields}=p
 current=fields
 dirty=edited
 $('heading').value=p.title||''
 rows.forEach((r,i)=>{
  r.input.value=p.lines?.[i]||''
  r.manual=p.counts?.[i]??null
 })
 setDate(p.date)
 statusLine.textContent=edited?'Unsaved changes':p.id?(p.done?'':'Draft'):''
 render()
 showDrafts(record)
 return remember()
}
function appendVerse(entry,draft){
  if(draft.title){
   const title=document.createElement('h3')
   title.textContent=draft.title
   entry.append(title)
  }
  const lines=document.createElement('p')
  lines.textContent=draft.lines.join('\n')
  entry.append(lines)
  if(draft.date){
   const date=document.createElement('small')
   date.textContent=format(draft.date)
   entry.append(date)
  }
}
function showDrafts(poem){
 $('completed').hidden=!completed
 $('finalText').replaceChildren()
 if(completed)appendVerse($('finalText'),completed)
 $('finish').textContent=completed?'Replace poem':'Complete'
 $('save').textContent=completed?'Save draft':'Save'
 $('export').setAttribute('aria-label',completed?'Export draft':'Export poem')
 $('export').title=$('export').getAttribute('aria-label')
 const versions=$('versions')
 versions.replaceChildren()
 const drafts=poem?.history?.slice()||[]
 if(poem&&!poem.done)drafts.unshift(poem)
 $('history').hidden=!drafts.length
 for(const draft of drafts){
  const entry=document.createElement('article')
  const stamp=document.createElement('time')
  const when=new Date(draft.updated)
  stamp.dateTime=when.toISOString()
  stamp.textContent=(draft.done?'Completed · ':'')+when.toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'medium'})
  entry.append(stamp)
  appendVerse(entry,draft)
  const use=document.createElement('button')
  use.textContent='Edit a copy'
  use.onclick=()=>{
   if(dirty&&hasText()&&!save(false))return
   loadPoem({...draft,id:current.id,done:false},true)
   rows[0].input.focus()
   $('editor').scrollIntoView()
  }
  entry.append(use)
  versions.append(entry)
 }
}
function samePoem(a,b){
 return a&&b&&a.title===b.title&&(a.date||'')===(b.date||'')&&
  a.lines.every((line,i)=>line===b.lines[i]&&(a.counts?.[i]??null)===(b.counts?.[i]??null))
}
function save(done){
 render()
 if(done&&$('finish').disabled)return false
 if(!hasText()){statusLine.textContent='Write something first.';return false}
 const fields=snapshot()
 const previous=current.id?read('poem.'+current.id):null
 const {history=[],hasDraft,...lastSaved}=previous||{}
 const latest=hasDraft?history[0]:previous
 if(samePoem(fields,latest)&&(!done||latest.done)){
  if(loadPoem(previous))statusLine.textContent='Already saved'
  return true
 }
 const updated=Date.now()
 let poem
 if(previous?.done&&!done){
  // Keep the Library entry and its completion time intact.
  history.unshift({...fields,done:false,updated})
  poem={...previous,history,hasDraft:true}
 }else{
  if(previous&&!samePoem(previous,history[0]))history.unshift(lastSaved)
  poem={...fields,id:current.id||updated+'-'+Math.random(),done,updated,history}
 }
 if(!write('poem.'+poem.id,poem))return false
 if(loadPoem(poem))statusLine.textContent=done?'Completed · Saved in Library':'Draft saved'
 return true
}
$('save').onclick=()=>save(false)
$('finish').onclick=()=>{
 if(!completed)return save(true)
 modal('Replace completed poem?', '<p>Your current poem will stay in Saved drafts.</p><div class="actions"><button id="cancel">Cancel</button><button id="replace">Replace poem</button></div>')
 $('cancel').onclick=()=>panel.close()
 $('replace').onclick=()=>{panel.close();save(true)}
}
$('heading').oninput=changed
function modal(title,html){
 clearTimeout(reflowTimer)
 panel.innerHTML='<button class="close" aria-label="Close">×</button><h2 id="modalTitle"></h2>'+html
 $('modalTitle').textContent=title
 panel.setAttribute('aria-labelledby','modalTitle')
 panel.firstChild.onclick=()=>panel.close()
 if(!panel.open)panel.showModal()
}
panel.onclick=e=>{
 const box=panel.getBoundingClientRect()
 if(e.target===panel&&(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom))panel.close()
}
rows.forEach((row,i)=>row.button.onclick=()=>{
 const auto=count(row.input.value)
 modal('Line '+(i+1)+' · '+targets[i]+' syllables','<p>Count the beats as you speak the line. Editing this line restores the automatic count.</p><div class="step"><button id="less" aria-label="Subtract one">−</button><output id="number"></output><button id="more" aria-label="Add one">+</button></div><div class="actions"><button id="reset">Automatic ('+auto+')</button><button id="apply">Apply</button></div>')
 let n=row.manual??auto
 function update(){ $('number').value=n;$('less').disabled=n<=1 }
 update()
 $('more').onclick=()=>{n++;update()}
 $('less').onclick=()=>{n--;update()}
 function correct(value){row.manual=value;panel.close();changed()}
 $('reset').onclick=()=>correct(null)
 $('apply').onclick=()=>correct(n===auto?null:n)
})
$('date').onclick=()=>{
 modal('Poem date','<input type="date" id="day" aria-label="Poem date"><div class="actions"><button id="clear">Remove date</button><button id="apply">Apply</button></div>')
 const now=new Date()
 $('day').value=current.date||new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
 function apply(value){setDate(value);panel.close();changed()}
 $('apply').onclick=()=>apply($('day').value)
 $('clear').onclick=()=>apply('')
}
function switchTo(p){
 if(sketching){
  setMode(false)
  if(p.id && p.id===current.id){panel.close();return}
 }
 function go(){panel.close();loadPoem(p);rows[0].input.focus()}
 if(!dirty)return go()
 modal('Save changes?','<p>Save your current work as a draft before switching?</p><div class="actions"><button id="discard">Discard changes</button><button id="keep">Save draft</button></div>')
 $('discard').onclick=go
 $('keep').onclick=()=>{if(save(false))go()}
}
$('compose').onclick=()=>sketching?newSketch():switchTo({})
$('library').onclick=()=>{
 modal('Library','<button id="new">＋ New poem</button><div id="items"></div>')
 $('new').onclick=()=>switchTo({})
 let poems
 try{poems=Object.keys(localStorage).filter(k=>k.startsWith(prefix+'poem.')).map(k=>read(k.slice(prefix.length))).filter(Boolean).sort((a,b)=>b.updated-a.updated)}
 catch{$('items').textContent='Unable to open local storage.';return}
 if(!poems.length)$('items').textContent='Your saved drafts and completed poems will appear here.'
 for(const p of poems){
  const item=document.createElement('button')
  const label=document.createElement('span'),detail=document.createElement('small')
  label.textContent=p.title.trim()||p.lines.find(s=>s.trim())||'Untitled'
  detail.textContent=[p.done?'Completed':'Draft',format(p.date)].filter(Boolean).join(' · ')
  item.append(label,detail)
  item.onclick=()=>p.id===current.id?panel.close():switchTo(p)
  $('items').append(item)
 }
}
function theme(dark){
 document.body.classList.toggle('dark',dark)
 document.querySelector('meta[name="theme-color"]').content=dark?'#1e2525':'#f8f5ec' 
 $('theme').setAttribute('aria-label',dark?'Light mode':'Dark mode')
 $('theme').firstChild.innerHTML=dark?'<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>':'<path d="M20.8 14A9 9 0 0 1 10 3.2A9 9 0 1 0 20.8 14Z"/>'
}
$('theme').onclick=()=>{theme(!document.body.classList.contains('dark'));write('dark',document.body.classList.contains('dark'));redraw()}
theme(read('dark')||false)
setMode(read('sketchMode')===true)
$('export').onclick=()=>{
 if(!hasText()){statusLine.textContent='Write something to export first.';return}
 exportVerse(snapshot())
}
$('exportFinal').onclick=()=>exportVerse(completed)
function exportVerse(p){
 const dark=document.body.classList.contains('dark')
 modal('Export poem','<canvas id="print" aria-label="Image preview"></canvas><button class="option" id="png">Download image <small>PNG ↓</small></button><button class="option" id="txt">Download plain text <small>TXT ↓</small></button>')
 const canvas=$('print')
 landscape(canvas,1600,1800,dark,1,true)
 const ctx=canvas.getContext('2d')
 ctx.textAlign='center'
 ctx.fillStyle=dark?'#eee9dc':'#272e2a'
 ctx.font='italic 50px Georgia'
 ctx.fillText(p.title,800,385,1320)
 ctx.font='74px Georgia'
 const longest=Math.max(...p.lines.map(s=>ctx.measureText(s).width))
 ctx.font=74*Math.min(1,1350/longest)+'px Georgia'
 p.lines.forEach((s,i)=>ctx.fillText(s,800,625+i*155,1350))
 ctx.font='36px Georgia'
 ctx.fillText(format(p.date),800,1125)
 function download(blob,ext){
  const a=document.createElement('a')
  a.download=(p.title.trim()||'Haiku').replace(/[^\p{L}\p{N} _-]/gu,'_').slice(0,90)+'.'+ext
  a.href=URL.createObjectURL(blob)
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }
 $('png').onclick=()=>canvas.toBlob(blob=>download(blob,'png'))
 $('txt').onclick=()=>download(new Blob([[p.title,p.lines.join('\n'),format(p.date)].filter(Boolean).join('\n\n')],{type:'text/plain;charset=utf-8'}),'txt')
}

// Keep each verse on one line, with a readable minimum for phone keyboards.
const ruler=document.createElement('canvas').getContext('2d')
function fitLines(){
 let size=32
 for(const {input} of rows){
  input.style.fontSize=''
  const preferred=parseFloat(getComputedStyle(input).fontSize)
  ruler.font=preferred+'px Georgia'
  size=Math.min(size,preferred,preferred*(input.clientWidth-4)/Math.max(1,ruler.measureText(input.value).width))
 }
 for(const {input} of rows)input.style.fontSize=Math.max(16,Math.floor(size))+'px'
}
window.addEventListener('resize',fitLines)
fitLines()
