;(()=>{
 // Only the exact reviewed UK/US file may enter the reader, including on restart.
 const digest='57324fd9f65530a27e6beee0c2759e18b8052625ca056d2c248ac4e70805bab1'
 const key=prefix+'readings.v1'
 const saved=read('favourites')
 const favourites=new Set(Array.isArray(saved)?saved:[])
 const ms=86400000, anchor=Date.UTC(2026,11,14)/ms
 const dateLabel=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})
 function civilDay(){
  const d=new Date()
  return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/ms
 }
 let now=civilDay(),day=now,showSaved=false,collection,alarm
 function refresh(){
  clearTimeout(alarm)
  const next=civilDay()
  if(next!==now){
   day=day===now?next:Math.min(next,day)
   now=next
   if(!showSaved)paint()
  }
  const midnight=new Date()
  midnight.setHours(24,0,0,0)
  alarm=setTimeout(refresh,Math.max(100,midnight-Date.now()+50))
 }
 for(const event of ['pageshow','focus','visibilitychange'])window.addEventListener(event,refresh)
 refresh()

 $('readMode').onclick=()=>{
  clearTimeout(reflowTimer)
  $('editor').hidden=true
  $('reader').hidden=false
  document.body.classList.add('reading')
  for(const id of ['studio','sketch','readMode'])$(id).setAttribute('aria-pressed',id==='readMode')
  refresh()
 }
 for(const id of ['studio','sketch'])$(id).addEventListener('click',()=>{
  if($('reader').hidden)return
  $('reader').hidden=true
  $('editor').hidden=false
  document.body.classList.remove('reading')
  $('readMode').setAttribute('aria-pressed',false)
  $(id).setAttribute('aria-pressed',true)
  requestAnimationFrame(()=>{fitLines();redraw()})
 },true)

 function add(parent,tag,text,cls){
  const node=document.createElement(tag)
  if(cls)node.className=cls
  node.textContent=text
  parent.append(node)
  return node
 }
 function source(parent,url,label){
  const a=add(parent,'a',label)
  a.href=url
  a.target='_blank'
  a.rel='noopener noreferrer'
 }
 function article(poem){
  const el=add($('verses'),'article','')
  const author=poem.author
  const mark=add(el,'button','','mark')
  mark.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>'
  function update(){
   const on=favourites.has(poem.id)
   mark.setAttribute('aria-pressed',on)
   mark.setAttribute('aria-label','Favourite poem by '+author.name)
  }
  update()
  mark.onclick=()=>{
   const had=favourites.has(poem.id)
   if(had)favourites.delete(poem.id)
   else favourites.add(poem.id)
   if(!write('favourites',[...favourites])){
    if(had)favourites.add(poem.id)
    else favourites.delete(poem.id)
    $('notice').textContent='Could not save favourites on this device.'
    return
   }
   update()
   if(showSaved)el.remove()
   if(!$('verses').childElementCount)paint()
  }
  if(poem.printedHeading)add(el,'small',poem.printedHeading)
  add(el,'blockquote',poem.englishText)
  add(el,'div',author.name,'byline')
  if(poem.translator)add(el,'div','Translated by '+poem.translator.name,'credit')
  const info=add(el,'details','')
  add(info,'summary',poem.translator?'Japanese & source':'Source')
  if(poem.translator){
   if(poem.japaneseScript){
    add(info,'p',poem.japaneseScript.text,'original').lang='ja'
    source(info,poem.japaneseScript.sourceUrl,'Japanese text source')
   }
   add(info,'p',poem.originalText,'original').lang='ja-Latn'
  }
  add(info,'p',poem.literaryForm+' · '+author.name+' ('+author.birthYear+'–'+author.deathYear+')')
  source(info,poem.sourceUrl,poem.publicationTitle+' ('+poem.publicationYear+'), '+poem.locator)
  add(info,'p','Public domain text · UK and US')
 }
 function paint(){
  if(!collection)return
  const n=collection.pairs.length
  const index=((day-anchor)%n+n)%n
  const ids=showSaved?[...favourites].reverse():collection.pairs[index]
  $('when').textContent=showSaved?'Favourites':dateLabel.format(day*ms)
  $('earlier').disabled=showSaved
  $('later').disabled=showSaved||day>=now
  $('today').setAttribute('aria-pressed',!showSaved&&day===now)
  $('stars').setAttribute('aria-pressed',showSaved)
  $('verses').replaceChildren()
  for(const id of ids){
   const poem=collection.poems.find(p=>p.id===id)
   if(poem)article(poem)
  }
  if(!$('verses').childElementCount)add($('verses'),'p','Tap the bookmark beside a poem to keep it here.')
 }
 $('earlier').onclick=()=>{day--;paint()}
 $('later').onclick=()=>{if(day<now)day++;paint()}
 $('today').onclick=()=>{day=now;showSaved=false;paint()}
 $('stars').onclick=()=>{showSaved=!showSaved;paint()}

 async function open(raw,persist){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))
  if(Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')!==digest)throw Error()
  collection=JSON.parse(raw)
  $('notice').textContent=''
  if(persist){
   try{localStorage.setItem(key,raw)}
   catch{$('notice').textContent='Storage unavailable. Choose the file again next time.'}
  }
  $('intro').hidden=true
  $('book').hidden=false
  paint()
 }
 function invalid(){$('notice').textContent='Please choose the original, unchanged Thirty-days.json file.'}
 $('pack').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  e.target.value=''
  try{
   if(file.size>500000)throw Error()
   await open(await file.text(),true)
  }catch{invalid()}
 }
 async function unlock(fragment){
  if(collection)return
  if(!/^#read=[a-f0-9]{64}$/.test(fragment)){
   $('notice').textContent='Paste the complete private reading link.'
   return
  }
  $('notice').textContent='Opening today’s poems…'
  try{
   const bytes=Uint8Array.from(fragment.slice(6).match(/../g),x=>parseInt(x,16))
   const secret=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt'])
   const response=await fetch('./month.bin',{credentials:'omit',referrerPolicy:'no-referrer'})
   if(!response.ok)throw Error()
   const data=new Uint8Array(await response.arrayBuffer())
   const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},secret,data.slice(12))
   await open(new TextDecoder().decode(plain),true)
  }catch{
   $('notice').textContent='Could not open the readings. Check the link and reconnect if this is your first visit.'
  }
 }
 $('invitation').onsubmit=e=>{
  e.preventDefault()
  const value=$('inviteLink').value.trim()
  $('inviteLink').value=''
  unlock(value.includes('#')?value.slice(value.indexOf('#')):'')
 }
 async function start(){
  const fragment=location.hash
  const invited=fragment.startsWith('#read=')
  const landing=location.pathname.endsWith('/read.html')
  if(invited||landing)$('readMode').click()
  try{
   const raw=localStorage.getItem(key)
   if(raw)await open(raw,false)
  }catch{invalid()}
  if(invited)await unlock(fragment)
  else if(landing&&!collection)$('notice').textContent='The private part of the link is missing. Copy the full link from the message and paste it above.'
 }
 window.addEventListener('hashchange',()=>{
  if(location.hash.startsWith('#read=')){
   $('readMode').click()
   unlock(location.hash)
  }
 })
 start()
})()
