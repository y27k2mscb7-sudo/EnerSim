function project(lat,lng){return [200+(lng-10.5)*32,220+(51.15-lat)*51]}
const geoMap=$('#map'), camera=$('#camera'), geoInfo=$('#geoInfo')
let zoom=1,cx=200,cy=220,geoRequest=0
let detailMap
function redraw(){
 if(zoom>1&&typeof overviewMap==='string'&&!detailMap){
  detailMap=loadPlanningScript('germany').then(()=>{
   const holder=document.createElement('template')
   holder.innerHTML=germanyMap
   geoMap.querySelector('.states').replaceWith(holder.content.querySelector('.states'))
  }).catch(()=>{detailMap=null;geoInfo.textContent='Detailkarte konnte nicht geladen werden.'})
 }
 cx=Math.max(200/zoom,Math.min(400-200/zoom,cx))
 cy=Math.max(220/zoom,Math.min(440-220/zoom,cy))
 camera.setAttribute('transform','translate(200 220) scale('+zoom+') translate('+(-cx)+' '+(-cy)+')')
 geoMap.querySelectorAll('.fixedSize').forEach(el=>el.setAttribute('transform','scale('+1/zoom+')'))
 $('#zoomOut').disabled=zoom<=1
 $('#zoomIn').disabled=zoom>=64
 $('#zoomLevel').textContent=zoom.toLocaleString('de-DE',{maximumFractionDigits:1})+'×'
}
function pin(){
 document.dispatchEvent(new Event('operatorLocation'))
 $('#weatherSites').textContent=describeWeather(weatherSites())
 const lat=$('#lat').value,lng=$('#lng').value,[x,y]=project(+lat,+lng)
 const valid=lat!==''&&lng!==''&&x>=0&&x<=400&&y>=0&&y<=440
 $('#pin').style.display=valid?'':'none'
 if(valid){
 $('#pin').setAttribute('transform','translate('+x+' '+y+')')
 if(zoom>1){cx=x;cy=y}
 }
 geoInfo.textContent=valid?'Markierung bei '+(+lat).toFixed(4)+'° N, '+(+lng).toFixed(4)+'° O':'Koordinaten außerhalb des Kartenausschnitts oder unvollständig.'
 redraw()
}
function choose(lat,lng,focus=false){
 geoRequest++
 setVal('lat',lat.toFixed(4));setVal('lng',lng.toFixed(4))
 if(focus)zoom=8
 pin()
 $('#lat').dispatchEvent(new Event('input',{bubbles:true}))
}
function magnify(factor,x=200,y=220){
 const next=Math.max(1,Math.min(64,zoom*factor))
 cx+=(x-200)*(1/zoom-1/next);cy+=(y-220)*(1/zoom-1/next)
 zoom=next;redraw()
}
$('#zoomIn').onclick=()=>magnify(2)
$('#zoomOut').onclick=()=>magnify(.5)
$('#geoHome').onclick=()=>{zoom=1;redraw()}
function localPoint(e){
 const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(geoMap.getScreenCTM().inverse())
 return [p.x,p.y]
}
geoMap.addEventListener('wheel',e=>{
 if(e.ctrlKey||e.metaKey)return
 e.preventDefault();magnify(e.deltaY<0?1.4:1/1.4,...localPoint(e))
},{passive:false})
let drag
geoMap.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 const [x,y]=localPoint(e)
 drag={x,y,cx,cy,city:e.target.closest('[data-city]'),id:e.pointerId}
 geoMap.setPointerCapture(e.pointerId)
}
geoMap.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const [x,y]=localPoint(e),dx=x-drag.x,dy=y-drag.y
 if(Math.hypot(dx,dy)>4)drag.moved=true
 if(drag.moved){cx=drag.cx-dx/zoom;cy=drag.cy-dy/zoom;redraw()}
}
geoMap.onpointercancel=()=>{drag=null}
geoMap.onpointerup=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const d=drag;drag=null
 if(d.moved)return
 if(d.city){choose(...d.city.dataset.city.split(',').map(Number),true);return}
 const [x,y]=localPoint(e)
 choose(51.15-(cy+(y-220)/zoom-220)/51,10.5+(cx+(x-200)/zoom-200)/32)
}
geoMap.querySelectorAll('[data-city]').forEach(el=>el.onkeydown=e=>{
 if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(...el.dataset.city.split(',').map(Number),true)}
})
$('#locate').onclick=()=>{
 if(!navigator.geolocation){geoInfo.textContent='Ortung nicht verfügbar. Bitte auf die Karte tippen.';return}
 const id=++geoRequest
 geoInfo.textContent='Standort wird ermittelt …'
 navigator.geolocation.getCurrentPosition(({coords:c})=>{
 if(id!==geoRequest)return
 choose(c.latitude,c.longitude,true)
 geoInfo.textContent+=' · Genauigkeit laut Gerät ca. '+Math.round(c.accuracy)+' m'
 },err=>{
 if(id===geoRequest)geoInfo.textContent=(err.code===1?'Standortfreigabe fehlt.':'Ortung nicht möglich.')+' Bitte auf der Karte wählen oder Koordinaten eingeben.'
 },{enableHighAccuracy:true,timeout:15000,maximumAge:0})
}
pin();


