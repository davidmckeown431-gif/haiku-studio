// A seeded landscape lets the paper and the print share the same scene.
function landscape(canvas,w,h,dark,scale=1,print=false){
 canvas.width=w*scale
 canvas.height=h*scale
 const ctx=canvas.getContext('2d')
 ctx.scale(scale,scale)
 let seed=183
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const ink=dark?'#a5b8ad':'#283e3d'
 ctx.fillStyle=dark?'#1e2525':'#f8f5ec'
 ctx.fillRect(0,0,w,h)
 const depth=print?h*.29:Math.min(h*(w<880?.22:.33),Math.max(0,h-document.querySelector('footer').getBoundingClientRect().bottom-30)*(w<880?1:1.36))
 if(depth>24){
 ctx.save()
 ctx.translate(0,h)
 ctx.scale(w/1400,depth/300)
 // Vermilion disc
 ctx.save()
 ctx.translate(212,-246)
 ctx.scale(1400/w,300/depth)
 ctx.beginPath()
 ctx.arc(0,0,Math.min(depth*.139,w*.044),0,7)
 ctx.fillStyle=dark?'#e6d8ad':'#c25b40'
 ctx.globalAlpha=.86
 ctx.fill()
 ctx.restore()
 function pine(x,y,size){
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(size*.01*depth/300*1400/w,size*.01)
  ctx.rotate(rand()*.14-.07)
  ctx.fillStyle=ink
  ctx.fillRect(-1,-98,2,104)
  for(let i=0;i<78;i++){
   const a=rand()*.84,b=(rand()-.5)*(4+42*a)
   ctx.beginPath()
   ctx.moveTo(0,-102+a*88)
   ctx.lineTo(b,-98+a*88+Math.abs(b)*.6)
   ctx.lineTo(b*.4,-95+a*88)
   ctx.fill()
  }
  ctx.restore()
 }
 function ridge(points,opacity,rough,trees=0){
  const line=[]
  function edge(x,y,u,v,r){
   if(u-x<1){line.push([x,y]);return}
   const m=(x+u)/2,n=(y+v)/2+(rand()-.5)*r
   edge(x,y,m,n,r*.65)
   edge(m,n,u,v,r*.65)
  }
  for(let i=1;i<points.length;i++)edge(...points[i-1],...points[i],rough)
  const low=Math.max(...points.map(p=>p[1]))
  for(let j=0;j<9;j++){
   ctx.globalAlpha=opacity/9
   ctx.beginPath()
   ctx.moveTo(points[0][0],low)
   for(const [x,y] of line)ctx.lineTo(x,y+rand()*4+j*.75)
   ctx.lineTo(points.at(-1)[0],low)
   ctx.closePath()
   const g=ctx.createLinearGradient(0,Math.min(...points.map(p=>p[1])),0,low)
   g.addColorStop(0,ink);g.addColorStop(.56,ink+'ba');g.addColorStop(1,ink+'00')
   ctx.fillStyle=g;ctx.fill()
  }
  if(trees)for(let i=0;i<line.length;i+=3){
   const [x,y]=line[i]
   ctx.globalAlpha=opacity*.56*rand()*Math.min(1,(low-y)/55)
   pine(x,y+6,rand()**3*trees+4)
  }
 }
 ridge([[0,-250],[120,-212],[210,-173],[305,-193],[425,-137],[542,-96],[655,-127],[815,-96],[980,-137],[1090,-120],[1290,-212],[1400,-198]],.13,43)
 ridge([[0,-96],[0,-220],[85,-241],[172,-177],[260,-162],[352,-130],[470,-118],[615,-67],[740,-48]],.23,38,11)
 ridge([[660,-38],[812,-68],[926,-110],[1020,-104],[1140,-155],[1250,-161],[1400,-232]],.24,35,14)
 ridge([[0,-174],[85,-144],[131,-156],[236,-96],[320,-80],[505,-39]],.38,30,24)
 ridge([[935,-8],[1100,-53],[1240,-84],[1330,-132],[1400,-145]],.46,24,33)
 ridge([[0,-100],[70,-86],[145,-46],[251,-32],[390,23]],.85,24,55)
 ridge([[1120,30],[1255,-24],[1400,-68]],.72,20,47)
 ctx.fillStyle=ink
 for(let i=0;i<220;i++){
  ctx.globalAlpha=rand()*.1
  ctx.fillRect(rand()*1400,-rand()*64,rand()*95,.7)
 }
 for(const [x,y,s] of [[1140,-243,1],[1171,-264,.71],[1119,-274,.55],[1085,-249,.65],[1160,-228,.45]]){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.rotate(rand()*.6-.3)
  ctx.globalAlpha=.72
  ctx.fill(new Path2D('M-11 -4 Q-3 -3 0 0 Q3 -6 12 -6 Q3 -4 0 3 Q-4 -2 -11 -4'))
  ctx.restore()
 }
 ctx.restore()
 }
 const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),data=pixels.data
 for(let i=0;i<data.length;i+=4){
  const noise=(rand()-.5)*(dark?7:11)
  data[i]+=noise;data[i+1]+=noise;data[i+2]+=noise
 }
 ctx.putImageData(pixels,0,0)
}
function redraw(){
 landscape($('art'),innerWidth,innerHeight,document.body.classList.contains('dark'),Math.min(devicePixelRatio,1.5))
}
let timer
window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(redraw,100)})
redraw()
