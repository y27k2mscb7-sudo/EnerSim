// Nearest valid station for each field. Never average precipitation types.
function localConditions(sites){
 const stations=sites.filter(({site})=>window.dwdConditions?.[site.id])
 const cache=new Map()
 return i=>{
  let cover=null,mm=null,type=0,cloudSite,rainSite
  for(const entry of stations){
   const id=entry.site.id
   if(!cache.has(id))cache.set(id,atob(window.dwdConditions[id]))
   const bytes=cache.get(id)
   if(bytes.length!==17520)continue
   const value=bytes.charCodeAt(2*i)|(bytes.charCodeAt(2*i+1)<<8)
   // Average the two observations bounding the precipitation interval.
   if(cover===null&&(value&15)<=8){
    const next=i<8759?bytes.charCodeAt(2*i+2)&15:15
    cover=next<=8?((value&15)+next)/16:(value&15)/8
    cloudSite=entry
   }
   if(mm===null&&(value>>6)<1023){mm=(value>>6)/10;type=(value>>4)&3;rainSite=entry}
   if(cover!==null&&mm!==null)break
  }
  const estimate=mm>0&&!type
  if(!mm)type=0
  if(estimate)type=tot.outdoor[i]<=0?2:tot.outdoor[i]<2?3:1
  const label=type?['','Regen','Schnee','Schneeregen'][type]+(estimate?' (geschätzt)':''):
   cover===null?'Keine Wolkendaten':cover===1?'Bedeckt':cover>=.6?'Stark bewölkt':cover>0?'Leicht bewölkt':'Klar'
  const source=e=>e?e.site.name+' ('+Math.round(e.km)+' km)':'keine Daten'
  return {cover,mm,type,estimate,label,source:'Bewölkung · '+source(cloudSite)+' · Niederschlag · '+source(rainSite)}
 }
}

function createSkyWeather(){
 // Reusable soft cloud textures, layered by apparent distance.
 const clouds=Array.from({length:5},(_,k)=>{
  const sprite=document.createElement('canvas')
  sprite.width=360;sprite.height=132
  const c=sprite.getContext('2d')
  for(let n=0;n<64;n++){
   const seed=4000+k*200+n*3,x=48+264*rnd(seed)
   const f=Math.sin((x-48)/264*Math.PI)
   const y=84-37*f*rnd(seed+1),r=17+15*rnd(seed+2)+12*f
   const gradient=c.createRadialGradient(x,y,0,x,y,r)
   gradient.addColorStop(0,'rgba(250,254,255,.62)')
   gradient.addColorStop(.55,'rgba(213,227,238,.44)')
   gradient.addColorStop(1,'rgba(166,187,209,0)')
   c.fillStyle=gradient;c.fillRect(x-r,y-r,2*r,2*r)
  }
  c.globalCompositeOperation='source-atop'
  const shade=c.createLinearGradient(0,20,0,110)
  shade.addColorStop(0,'rgba(214,228,241,0)');shade.addColorStop(1,'rgba(44,63,86,.88)')
  c.fillStyle=shade;c.fillRect(0,0,360,132)
  return sprite
 })
 const particles=Array.from({length:500},(_,n)=>[rnd(n*3+100),rnd(n*3+101),rnd(n*3+102)])
 return (g,w,h,time,weather,daylight)=>{
  if(!weather)return
  const {cover,mm,type}=weather
  g.save()
  const span=w+Math.min(350,w*.62)
  for(let n=0;n<Math.ceil(cover*14);n++){
   const depth=.55+.45*rnd(n+901),size=(span-w)*depth
   const x=((.32+n*.382+time*(.008+.01*depth))%1)*span-size
   const y=h*(.02+.22*rnd(n+502))-size*.14
   g.globalAlpha=(.15+.62*daylight)*(.62+.38*cover)
   g.drawImage(clouds[n%5],x,y,size,size*.36)
  }
  if(type){
   const count=Math.min(500,Math.round((90+120*Math.sqrt(mm))*Math.min(1.5,w/650)))
   g.strokeStyle='#c1e6ff';g.fillStyle='#f4fbff'
   for(let n=0;n<count;n++){
    const [u,v,z]=particles[n],snow=type===2||type===3&&n%2===0
    const speed=(.7+z*.55)*(snow?67:475)
    const y=(v*(h+20)+time*speed)%(h+20)-10
    const x=(u*w+time*speed*.16+(snow?14*Math.sin(time*1.7+u*50):0)+w)%w
    g.globalAlpha=(snow?.5:.23)+.36*z
    g.beginPath()
    if(snow){g.arc(x,y,.8+1.9*z,0,Math.PI*2);g.fill()}
    else{g.lineWidth=.6+z;g.moveTo(x,y);g.lineTo(x+2*z+1,y+12*z+6);g.stroke()}
   }
  }
  g.restore()
 }
}
