async function prepareOffline(){
 const label=document.getElementById('offline')
 const show=text=>{label.textContent=text}
 if(!window.isSecureContext||!('serviceWorker' in navigator)){
  show('Offline setup needs HTTPS and a supported browser.')
  return
 }
 try{
  show('Preparing offline access…')
  const worker=navigator.serviceWorker
  // A previously installed worker can answer even with no network.
  const existing=await worker.getRegistration('./')
  if(!existing?.active)await worker.register('./sw.js',{scope:'./'})
  const registration=await worker.ready
  const channel=new MessageChannel()
  channel.port1.onmessage=event=>{
   show(event.data?'Ready offline':'Reconnect and reopen to finish offline setup.')
   channel.port1.close()
  }
  registration.active.postMessage('check',[channel.port2])
 }catch{
  show('Offline setup incomplete. Reconnect and reopen.')
 }
}
prepareOffline()
