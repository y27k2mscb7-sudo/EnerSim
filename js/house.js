function createEnergyHouse(T){
 const canvas=$('#hCanvas'),pick=$('#hPick'),tip=$('#hTip'),scene=new T.Scene(),cam=new T.OrthographicCamera(-9,9,6,-6,.1,90)
 const V=(...a)=>new T.Vector3(...a),ray=new T.Raycaster(),clock=$('#hHour')
 const colors={pv:0xadfa6e,use:0x57edff,grid:0xffbb56,bat:0xcd9bff}
 const night=0x102632,steel=0x426071,white=0xe6eee9,oak=0xd6a373,glass=0x19516b,teal=0x27bbab
 const names={house:'Gesamtes Haus',grid:'VNB · Stromnetz',meter:'Zähler am Netzanschluss',pv:'Photovoltaik',inv:'Wechselrichter',bat:'Batteriespeicher',hp:'Wärmepumpe',charger:'Ladesäule',car:'Elektroauto',wash:'Waschmaschine',dry:'Trockner',oven:'Backofen',fridge:'Kühlschrank',tv:'Fernseher',office:'Büro · PC und Monitor',other:'Übriger Haushalt'}
 pick.innerHTML=Object.entries(names).map(([id,n])=>'<option value="'+id+'">'+n+'</option>').join('')
 const group=parent=>{const g=new T.Group();parent.add(g);return g}
 const root=group(scene),roof=group(root),rotor=group(root),devices={},targets=[],paths=[],materials=new Map(),cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,10,7),cyl=new T.CylinderGeometry(1,1,1,20)
 let selected='house',data,detail,az=.18,el=.36,zoom=1,open=true,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,visible=false,raf=0,stamp=0,phase=0,dirty=true,drag=null,renderer
 try{const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});if(gl)renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})}catch(e){console.warn(e)}
 const ctx=renderer?null:canvas.getContext('2d')
 function mesh(id,geo,color,x,y,z,w,h,d,parent=root,lit=true){
 const key=id+':'+color+':'+lit
 if(!materials.has(key))materials.set(key,lit?new T.MeshStandardMaterial({color,roughness:.72}):new T.MeshBasicMaterial({color}))
 const m=new T.Mesh(geo,materials.get(key));m.scale.set(w,h,d);m.position.set(x,y,z);parent.add(m);m.userData.id=id
 if(id){targets.push(m);(devices[id]??=[]).push(m)}
 return m
 }
 const box=(id,x,y,z,w,h,d,c,p,l)=>mesh(id,cube,c,x,y,z,w,h,d,p,l)
 function round(id,x,y,z,r,h,c,axis='z',p=root){const m=mesh(id,cyl,c,x,y,z,r,h,r,p);if(axis==='z')m.rotation.x=Math.PI/2;if(axis==='x')m.rotation.z=Math.PI/2;return m}
 function pipe(id,a,b,r,c){const u=V(...a),v=V(...b),m=round(id,...u.clone().lerp(v,.5).toArray(),r,u.distanceTo(v),c,'y');m.quaternion.setFromUnitVectors(V(0,1,0),v.sub(u).normalize());return m}
 const dayColor=new T.Color(0xfffaf3),ambient=new T.HemisphereLight(0xfffaf3,0x93afc0,1.9);scene.add(ambient)
 const sun=new T.DirectionalLight(0xfff0d8,2.1);sun.position.set(6,12,8);scene.add(sun)
 const skyLayer=$('#sunPath'),skyPen=skyLayer.getContext('2d')
 if(renderer){
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:85})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.mapSize.set(1024,1024)
 sun.shadow.normalBias=.045
 sun.shadow.bias=-.0003
 }
 const renderWeather=createSkyWeather()
 let skyState,conditions,weatherTime=0
 function paintSky(){
 if(!skyState||!canvas.clientWidth)return
 const {progress,altitude}=skyState,w=canvas.clientWidth,h=canvas.clientHeight,g=skyPen
 if(skyLayer.width!==canvas.width||skyLayer.height!==canvas.height){
 skyLayer.width=canvas.width;skyLayer.height=canvas.height
 }
 g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0)
 g.clearRect(0,0,w,h)
 if(floor!=='all')return
 if(altitude<=0){renderWeather(g,w,h,weatherTime,conditions,daylight);return}
 // Project the house and garage onto the ground beyond the model platform.
 g.save()
 g.beginPath()
 function footprint(x,z,width,depth,height){
 const length=Math.min(19,height/altitude)
 const dx=-sun.position.x/42*length,dz=-sun.position.z/42*length
 const corners=[[x,z],[x+width,z],[x+width,z+depth],[x,z+depth]]
 const project=([a,b],offset=0)=>{
 const v=V(a+offset*dx,-.79,b+offset*dz).project(cam)
 return [(1+v.x)*w/2,(1-v.y)*h/2]
 }
 const polygon=points=>{
 g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);g.closePath()
 }
 polygon(corners.map(p=>project(p,1)))
 corners.forEach((p,i)=>{
 const q=corners[(i+1)%4]
 if((q[0]-p[0])*dz-(q[1]-p[1])*dx<0)polygon([project(p),project(p,1),project(q,1),project(q)])
 })
 }
 footprint(-5.8,-5.8,11.6,11.6,8.5)
 footprint(7.2,-3.3,7,6.6,3)
 g.fillStyle='rgba(0,6,14,'+(.55*skyState.beam*smooth(altitude/.12))+')'
 g.shadowColor='#000916';g.shadowBlur=10;g.fill()
 g.restore()
 const margin=w*.105,r=Math.min(14,w*.029)
 const pos=t=>[margin+(w-margin*2)*t,r+10+h*.23*(2*t-1)**2]
 g.save()
 g.globalAlpha=smooth(altitude/.055)*(.3+.7*skyState.beam)
 g.beginPath()
 for(let i=0;i<=80;i++)g.lineTo(...pos(i/80))
 g.setLineDash([2,5]);g.strokeStyle='#ffdc956e';g.stroke()
 g.fillStyle='#ffe2ad';g.font='600 11px system-ui';g.textAlign='center'
 for(const [t,label] of [[0,'Ost'],[1,'West']]){
 const [x,y]=pos(t);g.fillText(label,x,y+26)
 }
 const [x,y]=pos(progress),glow=g.createRadialGradient(x,y,0,x,y,5*r)
 glow.addColorStop(0,'#fffada');glow.addColorStop(.2,'#ffcb57');glow.addColorStop(.4,'#ffa93455');glow.addColorStop(1,'#ffad3200')
 g.fillStyle=glow;g.fillRect(x-5*r,y-5*r,10*r,10*r)
 g.fillStyle=altitude<.12?'#ffd17a':'#fff9ce'
 g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()
 g.restore()
 renderWeather(g,w,h,weatherTime,conditions,daylight)
 }
 const fill=new T.DirectionalLight(0x99dfff,1);fill.position.set(-6,4,-5);scene.add(fill)
 const base=group(root),up=group(root),outside=group(root),garageRoof=group(outside)
 const gap=7.6,storey=3.12
 // The light schedule is visual only. It doesn't add a second load to household demand.
 const lamps=[],facadeWindows=[]
 function roomLamp(parent,x,z,from,until,morning=false){
 const light=new T.PointLight(0xffbf77,0,5.4,1.7)
 light.position.set(x,2.48,z);parent.add(light)
 lamps.push({parent,x,z,from,until,morning,light,level:0})
 }
 roomLamp(base,-3.6,-3.2,16,22,true)
 roomLamp(base,-3,3,17,22,true)
 roomLamp(base,2.88,3,16,24)
 roomLamp(base,1.45,-2.75,17,24,true)
 roomLamp(up,-3.7,-3.46,20,24,true)
 roomLamp(up,.2,-3,17,21)
 roomLamp(up,2.97,-3.26,19,23,true)
 roomLamp(up,-3,2.8,8,21,true)
 roomLamp(up,2.8,2.7,17,23)
 function pane(m,id){
 m.material=m.material.clone();facadeWindows.push([m,id])
 }
 let daylight=1,darkness=0,lightPhase=0,lastSky=''
 const smooth=(x)=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)}
 const cloudSky=new T.Color(0x465a70),skyColor=new T.Color(),warmSky=new T.Color(0xad674c),daySky=new T.Color(0x235768),nightSky=new T.Color(0x0c1935)
 function illuminate(){
 const hour=civilHour[houseHour()]+phase/3
 drive(hour)
 const solarDay=tot.sun[+$('#dayS').value-1]
 const altitude=solarDay.height(hour)
 // Bis zum Ende der letzten Erzeugungsstunde bleibt die Dämmerung sichtbar.
 const lightHeight=solarDay.height(hour-.85*smooth((hour-14)/2))
 daylight=smooth((lightHeight+.13)/.32)
 darkness=1-daylight
 const dusk=4*daylight*darkness
 sun.intensity=2.1*daylight;sun.color.setHex(0xfff0d8).lerp(warmSky,dusk*.8)
 const {lat,dec,halfDay}=solarDay,ha=solarDay.angle(hour)
 // East is negative X, south is positive Z. Keep the world fixed during orbit.
 sun.position.set(Math.cos(dec)*Math.sin(ha),altitude,Math.sin(lat)*Math.cos(dec)*Math.cos(ha)-Math.cos(lat)*Math.sin(dec)).multiplyScalar(42)
 const beam=tot.beam?.[houseHour()]??1
 sun.intensity*=smooth(altitude/.09)*beam
 skyState={progress:.5+ha/(2*halfDay),altitude,beam}
 paintSky()
 const overcast=(conditions?.cover||0)*(1-beam)
 ambient.intensity=.48+daylight*(1.42-.5*overcast)
 ambient.color.setHex(0x89b4ff).lerp(dayColor,daylight)
 fill.intensity=.48+.52*daylight
 const sky=skyColor.copy(nightSky).lerp(daySky,daylight).lerp(warmSky,dusk*.66).lerp(cloudSky,overcast*daylight*.85).getHexString()
 if(lastSky!==sky){
 $('#hStage').style.background='radial-gradient(ellipse at 48% 42%,#'+sky+',#050e20 86%)'
 lastSky=sky
 }
 for(const l of lamps){
 const on=(start,end)=>smooth((hour-start+.35)/.7)*smooth((end-hour)/.55)
 l.level=darkness*Math.max(on(l.from,l.until),l.morning?on(5,9):0)
 l.light.intensity=13*l.level
 }
 for(const [m,id] of facadeWindows)m.material.emissive.setRGB(1,.51,.155).multiplyScalar(lamps[id].level)
 for(const [m,dim,bright] of lampFaces)m.material.color.copy(dim).lerp(bright,darkness)
 for(const [sprite,spot] of halos){sprite.material.opacity=darkness;spot.intensity=darkness*23}
 lightPhase=phase
 }
 let floor='all'
 up.position.y=gap
 const walls=[]
 function wall(p,x,z,w,d,a,b,height=2.94){
 const g=group(p);walls.push({g,a,b})
 box('',x,height/2,z,w,height,d,0xd7e3dc,g)
 box('',x,height+.015,z,w+.035,.08,d+.035,0x325261,g)
 return g
 }
 function windowAt(g,x,z,width){
 box('',x,1.62,z,width,1.54,.08,0x345563,g)
 pane(box('',x,1.62,z+.05,width-.12,1.42,.04,0x89babe,g),g.parent===up?(x<0?4:6):(x<0?0:3))
 box('',x,1.62,z+.09,.07,1.43,.05,white,g)
 box('',x,.83,z+.06,width+.18,.1,.26,oak,g)
 }
 // Square footprint with a stair opening in the upper slab.
 box('',2.6,-.51,0,24,.56,14.4,0x102733,outside)
 box('',2.6,-.2,0,23.9,.12,14.3,0x467566,outside)
 for(let i=0;i<11;i++)box('',6.68,-.1,-5.95+i*1.2,.9,.09,1.08,0xa0b2aa,outside)
 function plant(parent,x,z,size=1){
 const pot=group(parent);pot.position.set(x,.1,z);pot.scale.setScalar(size)
 round('',0,.28,0,.32,.54,0xe4d8c6,'y',pot)
 for(let i=0;i<9;i++){
 const a=i*2.4
 const leaf=mesh('',ball,i%2?0x318665:0x74ac6c,Math.sin(a)*.23,.96+i*.036,Math.cos(a)*.23,.135,.62,.155,pot)
 leaf.rotation.set(Math.cos(a)*.55,0,-Math.sin(a)*.55)
 }
 }
 const rooms={
 kitchenRoom:['Küche','eg',-3.68,-3],hallRoom:['Diele und Treppe','eg',2.2,-3],
 diningRoom:['Esszimmer','eg',-3,3],livingRoom:['Wohnzimmer','eg',3,3],
 bedRoom:['Schlafzimmer','og',-3.68,-3],washRoom:['Waschküche','og',.14,-3],
 bathRoom:['Bad','og',2.94,-3],readingRoom:['Lesezimmer','og',3,3]
 }
 for(const [key,[name]] of Object.entries(rooms))names[key]=name
 const rearRooms=group(up);rearRooms.position.z=-2.54
 for(const p of [base,up]){
 box('',-.95,-.055,0,10.3,.2,12,0xb7c7c1,p)
 box('',5.96,-.055,0,.18,.2,12,0xb7c7c1,p)
 box('',5.05,-.055,2.46,1.74,.2,7.08,0xb7c7c1,p)
 if(p===base)box('',5.05,-.055,-3.54,1.74,.2,4.92,0xb7c7c1,p)
 for(let i=0;i<30;i++){
 const wide=p===base||i>=12
 box('',wide?0:-.91,.058,-5.8+i*.4,wide?11.92:10.1,.04,.392,[0xd6ac84,0xdab591,0xd2a77e][i%3],p)
 }
 const back=wall(p,0,-5.92,12,.16,0,-1)
 windowAt(back,-4,-5.81,2.65);windowAt(back,2.84,-5.81,2.1)
 for(const sign of [-1,1]){
 const flank=wall(p,sign*5.92,0,.16,12,sign,0)
 for(const z of [-3.6,2.95]){
 box('',sign*6.02,1.55,z,.08,2.12,3.8,night,flank)
 pane(box('',sign*6.07,1.55,z,.045,1.97,3.61,glass,flank),p===up?(sign<0?(z<0?4:7):(z<0?6:8)):(sign<0?(z<0?0:1):(z<0?3:2)))
 box('',sign*6.1,1.55,z,.05,2,.07,steel,flank)
 }
 }
 const face=wall(p,0,5.92,12,.16,0,1)
 for(const x of [-3.36,1.47]){
 box('',x,1.47,6.03,4.32,2.54,.08,night,face)
 for(const dx of [-1.04,1.04])pane(box('',x+dx,1.47,6.09,2.02,2.34,.04,0x326075,face),p===up?(x<0?7:8):(x<0?1:2))
 }
 for(let i=0;i<12;i++)box('',3.95+i*.17,1.5,6.05,.105,2.93,.19,oak,face)
 if(p===base){
 box('',4.75,1.3,6.19,1.35,2.55,.09,night,face)
 box('',5.14,1.3,6.25,.04,1.07,.05,0xf1bc79,face)
 }
 box('',0,2.95,6.17,12.42,.2,.7,night,face).userData.awning=true
 box('',0,2.835,6.36,11.88,.035,.04,0xffd998,face,false).userData.awning=true
 for(const [x,w] of [[-4.1,3.6],[.02,1.55],[3.17,1.68]]){
 const partition=wall(p,x,0,w,.14,0,0)
 partition.userData.partition=true
 }
 for(const z of [1.32,4.85])wall(p,0,z,.14,z<2?2.5:2.08,1,0).userData.partition=true
 plant(p,5.24,4.97,1.14)
 }
 wall(base,-1.38,-3.97,.14,3.78,1,0)
 for(const x of [-1.38,1.66])wall(up,x,-3.39,.14,5,1,0)
 for(let i=0;i<13;i++)box('',5.04,.15+i*.239,-5.46+i*.355,1.56,.21,.38,oak,base)
 box('',4.16,.52,-3.31,.13,.98,4.6,0x4a7476,up)
 box('',4.16,1.05,-3.31,.17,.1,4.6,oak,up)
 for(let i=0;i<12;i++)box('',5.04,-.06-i*.2,-1.23-i*.355,1.56,.18,.36,i%2?0xa97a54:oak,up).userData.landing=true
 // Exterior terrace and balcony retract when the rooms are open.
 const terrace=group(outside)
 for(const x of [-4.62,-2.36,-.1,2.16,4.42])box('',x,.016,6.52,2.22,.14,1.02,0xaab5ae,terrace)
 for(const x of [-4.25,1.75]){
 box('',x,.32,6.53,2.54,.48,.68,0x263e43,terrace)
 for(let i=0;i<6;i++)mesh('',ball,i%2?0x4e9060:0x72a964,x-1+i*.4,.66,6.53,.34,.32+i%3*.08,.31,terrace)
 }
 box('',-1,3.04,6.56,9.43,.17,1.5,night,terrace)
 for(let i=0;i<5;i++){
 const x=-4.76+i*1.88
 const pane=box('',x,3.64,7.27,1.85,.94,.045,0x699899,terrace)
 pane.material=pane.material.clone();pane.material.transparent=true;pane.material.opacity=.4
 }
 box('',-1,4.14,7.27,9.48,.055,.085,steel,terrace)
 for(let i=0;i<=5;i++)box('',-5.7+i*1.88,3.62,7.27,.048,1.04,.05,night,terrace)
 // Front dining room and a low sideboard.
 box('',-3,.102,3,4.6,.035,3.82,0xabbeb1,base)
 box('',-3,1.01,3,2.06,.14,3.24,0xf4eee1,base)
 for(const z of [2,4])round('',-3,.54,z,.32,.94,0x75543b,'y',base)
 for(const side of [-1,1])for(const z of [1.98,3.05,4.12]){
 box('',-3+side*1.36,.55,z,.76,.22,.79,0x285e63,base)
 box('',-3+side*1.69,.88,z,.14,.78,.79,0x285e63,base)
 box('',-3+side*1.36,.31,z,.46,.43,.48,night,base)
 round('',-3+side*.61,1.1,z,.257,.034,white,'y',base)
 }
 round('',-3,1.29,3,.18,.4,0x348b81,'y',base)
 plant(base,-5.27,5.11)
 box('',1.52,.56,-4.95,4.31,.96,.93,0x80563c,base)
 box('',1.52,1.09,-4.95,4.45,.12,1,white,base)
 for(let i=0;i<18;i++)box('',-.48+i*.23,.61,-4.46,.092,.8,.04,oak,base)
 plant(base,.05,-3.44,1.3)
 // Bedroom with paired bedside tables.
 box('',-3.68,.12,-.17,3.84,.07,4.65,0x638d86,rearRooms)
 box('',-3.68,.46,-.73,3.01,.57,4.05,0x765741,rearRooms)
 box('',-3.68,.87,-2.8,3.08,1.43,.19,oak,rearRooms)
 box('',-3.68,.87,-.72,2.98,.3,3.93,white,rearRooms)
 box('',-3.68,1.07,-.13,3.05,.17,2.8,0x49878b,rearRooms)
 box('',-3.68,1.17,.82,3.06,.08,.51,0xe5ac61,rearRooms)
 for(let sign of [-1,1]){
 box('',-3.68+sign*.71,1.15,-2.1,1.28,.22,.74,0xfff8de,rearRooms)
 const x=-3.68+sign*1.91
 box('',x,.46,-2.23,.67,.82,.8,oak,rearRooms)
 round('',x,1.1,-2.23,.05,.48,steel,'y',rearRooms);round('',x,1.4,-2.23,.26,.38,0xffdd94,'y',rearRooms)
 }
 // Tiled bathroom, tub and vanity.
 box('',2.94,.09,-.04,2.34,.07,6.42,0x8db5b8,rearRooms)
 box('',2.91,.54,-1.56,1.7,.83,2.92,white,rearRooms)
 box('',2.91,.97,-1.56,1.4,.035,2.58,0x6bb2c4,rearRooms)
 box('',3.65,.62,.86,.75,1,1.29,oak,rearRooms)
 box('',3.65,1.16,.86,.86,.11,1.34,white,rearRooms)
 round('',3.65,1.22,.86,.3,.06,0x67929c,'y',rearRooms)
 box('',.14,.093,-.07,2.85,.06,6.49,0xaabebf,rearRooms)
 box('',.09,1.45,-1.87,2.75,.11,1.42,oak,rearRooms)
 for(let i=0;i<3;i++)box('',.77,1.58+.14*i,-1.86,.75,.13,.58,i%2?white:teal,rearRooms)
 // Study with a scaled rendering of the landing page on the display.
 const studyWall=group(up)
 box('',-3.98,1.48,.04,3.8,2.88,.18,0x243b3d,studyWall)
 for(let i=0;i<24;i++)box('',-5.77+i*.151,1.48,.156,.085,2.85,.064,0x97633f,studyWall)
 box('',-1.42,1.48,.04,1.34,2.88,.17,0x26464a,studyWall)
 for(const y of [1.32,2.13]){
 box('',-1.39,y,.34,1.19,.079,.55,oak,studyWall)
 box('',-1.39,y-.055,.57,1.08,.026,.03,0xffdb94,studyWall,false)
 for(let i=0;i<5;i++)box('',-1.69+i*.146,y+.272,.35,.128,.462,.29,[teal,white,night,oak,0xdd8851][i],studyWall)
 }
 const study=group(up);study.position.set(-3,0,2.12)
 const desk=(x,y,z,w,h,d,c)=>box('office',x,y,z,w,h,d,c,study)
 box('',0,.116,.94,4.75,.06,4.34,0x719997,study)
 desk(0,1.04,0,4,.15,1.63,0xa87249)
 for(const x of [-1.74,1.74])desk(x,.56,0,.19,.94,1.46,night)
 desk(0,1.15,-.4,.78,.07,.44,steel);desk(0,1.36,-.44,.12,.43,.1,steel)
 desk(0,1.92,-.4,2.08,1.15,.116,0x061117)
 desk(-.1,1.14,.42,1.42,.055,.48,night)
 for(let i=0;i<4;i++)desk(-.1,1.17,.27+i*.09,1.26,.012,.034,steel)
 mesh('office',ball,white,.99,1.17,.41,.13,.066,.18,study)
 const display=document.createElement('canvas');display.width=960;display.height=520
 const pen=display.getContext('2d')
 pen.fillStyle='#071317';pen.fillRect(0,0,960,520)
 const words=(v,x,y,size,c)=>{pen.font='bold '+size+'px system-ui';pen.fillStyle=c;pen.fillText(v,x,y)}
 words('Energy Simulation Tool',36,58,32,'#f2faf8')
 words('ERST SIMULIEREN. DANN INVESTIEREN.',36,145,17,'#acfa68')
 words('Was lohnt sich',36,216,48,'#ffffff');words('für dein',36,277,48,'#ffffff')
 words('Zuhause?',36,338,48,'#acfa68')
 pen.fillStyle='#acfa68';pen.beginPath();pen.roundRect(36,396,270,66,33);pen.fill()
 words('Schnellcheck →',58,440,26,'#071916')
 const texture=new T.CanvasTexture(display);texture.colorSpace=T.SRGBColorSpace
 const monitor=mesh('office',new T.PlaneGeometry(1.98,1.07),0xffffff,0,1.92,-.337,1,1,1,study,false)
 monitor.material=new T.MeshBasicMaterial({map:texture})
 let screenPixels
 const illustration=new Image(),art=$('#intro .scene').cloneNode(true)
 art.setAttribute('xmlns','http://www.w3.org/2000/svg');art.setAttribute('width','600');art.setAttribute('height','490')
 function refreshScreen(){
 texture.needsUpdate=true
 if(!renderer)screenPixels=new Uint32Array(pen.getImageData(0,0,960,520).data.buffer)
 request()
 }
 illustration.onload=()=>{pen.drawImage(illustration,425,57,531,434);refreshScreen()}
 illustration.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(art))
 if(!renderer)screenPixels=new Uint32Array(pen.getImageData(0,0,960,520).data.buffer)
 round('office',.68,.22,1.8,.51,.1,night,'y',study)
 round('office',.68,.46,1.8,.075,.49,steel,'y',study)
 desk(.68,.75,1.8,1.11,.22,1.02,0x253d4a)
 desk(.68,1.24,2.25,1.07,1.13,.19,0x253d4a).rotation.x=.12
 for(const x of [.12,1.24])desk(x,1,1.8,.11,.14,.74,night)
 plant(up,-5.39,4.75,1.22)
 // Reading area across the landing.
 box('',2.91,.12,2.82,4.22,.065,3.9,0xc0ad98,up)
 box('',2.93,.51,1.38,3.62,.68,1.21,0xd77d4e,up)
 box('',2.93,.98,.85,3.62,1.05,.29,0xb9613a,up)
 for(let i=0;i<3;i++)box('',1.75+i*1.18,.88,1.45,1.14,.2,1.03,0xe39060,up)
 round('',2.94,.61,3.22,.92,.11,oak,'y',up);round('',2.94,.34,3.22,.43,.55,steel,'y',up)
 for(let i=0;i<3;i++)box('',2.84,.71+i*.07,3.2,.56,.066,.44,[teal,white,night][i],up).rotation.y=i*.31
 // Detached garage and adjacent plant room.
 box('',10.96,-.035,0,7.22,.28,6.87,0x82959a,outside)
 wall(outside,10.95,-3.34,7.2,.17,0,-1,2.85)
 for(let x of [7.4,10.06,14.48])wall(outside,x,0,.16,6.72,x===14.48?1:-1,0,2.85)
 for(let x of [7.4,10.06,14.48])box('',x,1.47,3.27,.18,2.9,.18,steel,garageRoof)
 box('',10.94,2.85,3.27,7.28,.2,.2,steel,garageRoof)
 box('',10.94,3.06,0,7.62,.26,7.11,0x334c58,garageRoof)
 for(let i=0;i<7;i++)box('',12.24,.23+i*.37,3.29,4.21,.34,.12,0x7d969c,garageRoof)
 box('',8.66,1.42,3.29,2.46,2.82,.12,0x496972,garageRoof)
 // Pitched roof with photovoltaic array and ridge.
 const rear=group(roof),frontRoof=group(roof)
 for(const [g,sign] of [[rear,-1],[frontRoof,1]]){
 g.position.set(0,1.02,sign*3.24);g.rotation.x=sign*.302
 box('',0,0,0,12.85,.2,6.82,0x233d4b,g)
 for(let i=0;i<25;i++)box('',-6+i*.5,.111,0,.04,.045,6.81,0x395968,g)
 }
 box('',0,2.04,0,12.9,.18,.19,steel,roof)
 for(let sign of [-1,1])for(let i=0;i<25;i++){
 box('',sign*5.98,.04+i*.078,0,.145,.081,11.94*(1-i/25),0xd7e3dc,roof)
 }
 const panels=group(frontRoof);panels.position.y=.12
 for(let i=0;i<10;i++)for(let j=0;j<3;j++){
 const x=(i-4.5)*1.125,z=(j-1)*1.21
 box('pv',x,.08,z,1.09,.1,1.175,0x193e6c,panels)
 for(let k=-1;k<=1;k++)box('pv',x,.14,z+k*.29,1.087,.015,.017,0x80b4de,panels)
 box('pv',x,.14,z,.017,.015,1.16,0x80b4de,panels)
 }
 function moveNew(start,p,x,y,z){
 for(const obj of root.children.slice(start)){obj.position.add(V(x,y,z));p.add(obj)}
 }
 let start=root.children.length
 // Kitchen, hob, fridge and dining island.
 for(let x of [-5.19,-4.18,-3.17]){box('',x,.53,-2.61,.99,.96,1,0x71948b);box('',x,.88,-2.08,.54,.04,.05,steel)}
 box('',-4.18,1.04,-2.61,3.1,.12,1.08,0xf5ebce)
 box('oven',-4.18,.57,-.44,.92,.89,.12,night);box('oven',-4.18,.53,-.37,.7,.47,.03,glass);box('oven',-4.18,.84,-.34,.76,.045,.06,white)
 box('oven',-4.18,1.115,-2.6,.93,.035,.84,night)
 for(let dx of [-.21,.21])for(let dz of [-.19,.19])round('oven',-4.18+dx,1.14,-2.6+dz,.14,.012,steel,'y')
 box('fridge',-2.27,1.1,-2.58,1.02,2.1,1.12,white);box('fridge',-2.27,.77,-2,1.01,.04,.04,night);box('fridge',-2.62,1.41,-1.98,.045,.72,.07,steel)
 box('',-4.15,.55,-.84,2.37,1,.76,0x628983);box('',-4.15,1.09,-.84,2.55,.12,.92,oak)
 for(let x of [-5.08,-3.24]){round('',x,.66,-.02,.27,.11,oak,'y');round('',x,.34,-.02,.055,.62,night,'y')}
 moveNew(start,base,0,0,-2.14)
 start=root.children.length
 for(let [id,x] of [['wash',-.96],['dry',.13]]){
 box(id,x,.71,-2.48,1.01,1.22,1.14,white);round(id,x,.66,-1.89,.38,.09,steel);round(id,x,.66,-1.83,.29,.06,id==='wash'?glass:night);box(id,x,1.13,-1.89,.45,.12,.04,night);round(id,x+.34,1.13,-1.89,.07,.07,teal)
 }
 moveNew(start,up,.49,.04,-1.97)
 start=root.children.length
 box('inv',1.25,1.5,-2.83,.91,1.22,.55,white);box('inv',1.25,1.47,-2.53,.61,.32,.06,night);box('inv',1.25,1.48,-2.49,.38,.08,.04,colors.pv,root,false)
 for(let i=0;i<4;i++)box('bat',1.23,.32+i*.41,-.81,1.05,.39,.83,white)
 box('bat',1.23,1.68,-.81,1.06,.1,.84,night);box('bat',1.23,1.43,-.38,.67,.09,.04,teal)
 moveNew(start,outside,7.44,.05,.22)
 for(const m of devices.bat)m.position.z+=1.65
 start=root.children.length
 box('',-2.25,.075,1.96,4.8,.04,2.15,0xecd9b2)
 for(let i=0;i<3;i++)box('',-3.79,.38,1.05+i*.76,1.04,.52,.73,0x217c81)
 box('',-4.32,.56,1.81,.26,.88,2.55,0x236574)
 for(let z of [.58,3])box('',-3.78,.47,z,1.2,.71,.22,0x26767a)
 round('',-2.23,.54,1.88,.59,.09,oak,'y');round('',-2.23,.32,1.88,.1,.43,steel,'y')
 box('tv',-.36,.36,1.82,.79,.53,2.48,oak);box('tv',-.4,1.36,1.82,.11,1.39,2.26,night)
 for(let x of [-.465,-.335])box('tv',x,1.36,1.82,.025,1.21,2.1,glass)
 box('tv',-.4,.65,1.82,.13,.26,.3,night)
 const screen=group(root);screen.position.set(-.42,0,1.82)
 for(const m of devices.tv){m.position.sub(screen.position);screen.add(m)}
 screen.rotation.y=-.43
 for(const x of [-.084,.084]){
 box('tv',x,1.5,0,.01,.16,1.68,0x337699,screen)
 box('tv',x,1.27,-.32,.01,.07,1.04,0x6bbec9,screen)
 }
 for(let z of [1,2.52])box('',-4.05,.81,z,.36,.25,.49,0xffbb74).rotation.z=-.42
 moveNew(start,base,4.86,.04,1.05)
 start=root.children.length
 for(let x of [-5.47,-5.17])round('',x,1.21,-4.87,.093,.26,steel,'y')
 for(let [x,z] of [[-5.38,-.72],[3.3,-3.22]]){
 round('',x,.33,z,.24,.55,0xd18c60,'y')
 for(let i=0;i<7;i++){const a=i*6.28/7;const leaf=mesh('',ball,i%2?0x39885c:0x79ae54,x+.15*Math.sin(a),.9,z+.15*Math.cos(a),.115,.49,.108);leaf.rotation.z=-Math.sin(a)*.59;leaf.rotation.x=Math.cos(a)*.59}
 }
 moveNew(start,base,0,0,0)
 start=root.children.length
 // Garage, charging cable, electric vehicle.
 box('charger',2.45,1.02,-1.74,.34,1.92,.34,night);box('charger',2.45,1.73,-1.74,.59,.93,.53,white);box('charger',2.45,1.79,-1.45,.4,.35,.07,teal)
 const plugLead=[pipe('charger',[2.46,1.52,-1.42],[2.65,.55,-1.27],.045,night),pipe('charger',[2.65,.55,-1.27],[3.22,1,-1.03],.045,night)]
 // Upright, short-overhang electric off-roader. Front faces positive Z.
 const carGroup=group(root)
 carGroup.position.set(4.2,0,0)
 const paint=0x474c52,carbon=0x13181e,windows=0x193342,alloy=0xabb7bf
 const trim=(x,y,z,w,h,d,c,lit=true)=>box('car',x,y,z,w,h,d,c,carGroup,lit)
 const lampFaces=[],halos=[]
 function lens(m,c){
 m.material=m.material.clone()
 lampFaces.push([m,m.material.color.clone(),new T.Color(c)])
 return m
 }
 const flare=document.createElement('canvas');flare.width=flare.height=96
 const fc=flare.getContext('2d'),grad=fc.createRadialGradient(48,48,0,48,48,48)
 for(const [r,a] of [[0,1],[.22,.55],[.52,.11],[1,0]])grad.addColorStop(r,'rgba(188,227,255,'+a+')')
 fc.fillStyle=grad;fc.fillRect(0,0,96,96)
 const glowTexture=new T.CanvasTexture(flare)
 trim(0,.914,-.02,1.88,.89,4.27,paint)
 trim(0,1.42,.02,1.87,.155,4.13,paint)
 trim(0,1.508,1.39,1.59,.1,1.42,paint)
 trim(0,1.74,-.65,1.81,.65,2.95,windows)
 trim(0,2.095,-.66,1.92,.109,3.12,paint)
 trim(0,2.154,.18,1.25,.022,.86,windows)
 trim(0,1.78,.864,1.74,.608,.079,windows).rotation.x=-.19
 trim(0,1.19,2.135,1.82,.53,.093,carbon)
 for(let i=-5;i<=5;i++)trim(i*.091,1.2,2.193,.03,.35,.025,0x535f68)
 for(const h of [1.01,1.39])trim(0,h,2.2,1.03,.032,.025,alloy)
 trim(0,.728,2.14,2,.396,.27,paint)
 trim(0,.734,2.28,1.12,.176,.02,carbon)
 trim(0,.52,2.163,1.16,.11,.214,alloy)
 trim(0,.64,-2.14,1.98,.28,.23,carbon)
 trim(0,1.37,-2.17,1.04,.97,.28,paint)
 trim(0,1.37,-2.323,.94,.87,.045,carbon)
 trim(0,1.37,-2.353,.88,.81,.032,paint)
 lens(trim(0,2.02,-2.15,.88,.064,.043,0x811322,false),0xff3541)
 for(const side of [-1,1]){
 const flank=(y,z,h,d,c,x=.949,w=.045)=>trim(side*x,y,z,w,h,d,c)
 flank(1.773,-2.044,.65,.16,paint,.89,.093)
 flank(1.77,-1.23,.65,.11,paint,.91)
 flank(1.76,-.153,.64,.115,carbon,.91)
 flank(1.77,.837,.66,.102,paint,.889,.109).rotation.x=-.19
 flank(2.139,-.62,.04,3.07,0x71777c,.916)
 flank(1.207,-.05,.069,4.07,carbon)
 flank(.473,0,.088,1.99,carbon,1,.21)
 flank(.49,0,.042,1.99,alloy,1.11)
 for(const z of [-1.17,-.17,.862]){
 flank(.985,z,.87,.018,carbon,.943,.015)
 for(const y of [.83,1.31])flank(y,z,.065,.09,0x65686c,.96)
 }
 for(const z of [-.968,.04])flank(1.34,z,.054,.203,carbon,.977)
 flank(1.55,.707,.065,.077,carbon,1,.19)
 flank(1.62,.69,.172,.165,paint,1.139,.262)
 flank(1.62,.596,.13,.02,windows,1.139,.216)
 flank(.71,2.286,.177,.04,carbon,.802,.248)
 lens(trim(side*.747,.86,-2.17,.352,.125,.076,0xa51228,false),0xff2730)
 trim(side*.821,1.526,1.931,.167,.064,.196,carbon)
 trim(side*.821,1.562,1.931,.142,.043,.15,0xffbb5b,false)
 const x=side*.724
 round('car',x,1.202,2.19,.217,.087,carbon,'z',carGroup)
 lens(mesh('car',new T.TorusGeometry(.164,.024,6,36),0xc7e4f5,x,1.202,2.244,1,1,1,carGroup,false),0xedffff)
 lens(mesh('car',cyl,0x3c596a,x,1.202,2.236,.118,.023,.118,carGroup,false),0xcbeaff).rotation.x=Math.PI/2
 const halo=new T.Sprite(new T.SpriteMaterial({map:glowTexture,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 halo.position.set(x,1.202,2.32);halo.scale.setScalar(1.25);carGroup.add(halo)
 const beam=new T.SpotLight(0xcfeaff,0,5.6,.396,.68,1.4)
 beam.position.set(x,1.202,2.33);beam.target.position.set(x*1.35,-.1,5.6)
 carGroup.add(beam,beam.target);halos.push([halo,beam])
 for(const z of [-1.465,1.46]){
 flank(1.073,z,.156,.982,paint,.984,.28)
 for(const end of [-1,1])flank(.865,z+end*.515,.519,.145,paint,.987,.271).rotation.x=-end*.38
 const disc=(offset,r,d,c)=>round('car',side*offset,.533,z,r,d,c,'x',carGroup)
 disc(.97,.467,.31,0x11151b);disc(1.129,.341,.025,alloy);disc(1.147,.312,.019,carbon)
 for(let i=0;i<8;i++){
 const a=i*Math.PI/4
 trim(side*1.162,.533+.181*Math.cos(a),z+.181*Math.sin(a),.024,.248,.041,alloy).rotation.x=a
 }
 disc(1.18,.096,.03,carbon)
 }
 }
 round('car',-1,.96,-1.03,.084,.085,carbon,'x',carGroup)
 for(const part of devices.car)if(part.material.color.getHex()===paint){part.material.roughness=.34;part.material.metalness=.26}
 moveNew(start,outside,8.35,.04,0)
 outside.add(rotor)
 function drive(hour){
 const [depart,arrival]=tot.trip.schedule?.[+$("#dayS").value-1]||[tot.trip.depart,tot.trip.arrive]
 const away=(arrival-depart+24)%24
 const elapsed=(hour-depart+24)%24
 const state=carVariant()?.series
 const home=state?!!state.plug[houseHour()]:!data.wb||elapsed>=away
 const travel=home?0:((!playing&&phase===0)||elapsed>=away)?1:Math.min(1,Math.min(elapsed,away-elapsed)/Math.min(.78,away/2))
 // Vorwärts aus der Garage, dann nach rechts abbiegen. Rückwärts wieder einparken.
 const distance=32*travel*travel
 const angle=Math.min(Math.PI/2,Math.max(0,distance-6)/4)
 carGroup.position.z=Math.min(6,distance)+4*Math.sin(angle)
 carGroup.position.x=12.55+4*(1-Math.cos(angle))+Math.max(0,distance-6-2*Math.PI)
 carGroup.rotation.y=angle
 carGroup.visible=travel<1
 for(const m of plugLead)m.visible=home
 const wire=paths.find(p=>p.key==='ev')
 wire.tube.visible=home&&open&&(floor==='garage'||floor==='all')
 if(!home)for(const m of wire.dots)m.visible=false
 }
 start=root.children.length
 // Heat pump and rotating fan.
 box('hp',-6.65,.73,-1.23,1.39,1.6,1.13,white);round('hp',-6.65,.77,-.63,.61,.09,night)
 rotor.position.set(-6.65,.77,-.55)
 for(let i=0;i<7;i++){const a=i*Math.PI*2/7;box('hp',.3*Math.cos(a),.3*Math.sin(a),0,.46,.12,.04,0x829eaa,rotor).rotation.z=a+.31}
 round('hp',-6.65,.77,-.51,.115,.08,white)
 // Distribution pole, service cable and meter cabinet.
 round('grid',-7.12,1.85,2.59,.102,3.98,steel,'y')
 for(let h of [3.15,3.65]){box('grid',-7.12,h,2.59,1.24,.09,.11,steel);for(let dx of [-.48,.48])round('grid',-7.12+dx,h+.14,2.59,.075,.22,white,'y')}
 box('meter',-5.48,.92,2.55,.88,1.82,.62,white);box('meter',-5.48,1.22,2.885,.67,.5,.06,night);box('meter',-5.48,1.25,2.93,.48,.21,.03,colors.grid,root,false)
 const cable=[[-7.12,3.73,2.59],[-7.12,.25,2.59],[-5.48,.25,2.59],[-5.48,1.11,2.59]]
 for(let i=1;i<cable.length;i++)pipe('grid',cable[i-1],cable[i],.075,night)
 moveNew(start,outside,-1.03,0,0)
 rotor.position.x-=1.03
 const junction=[8.69,.32,-1.66],inverter=[8.69,1.28,-2.14]
 function route(key,c,points,p=outside,segment="all"){
 const line=new T.CurvePath()
 points.slice(1).forEach((a,i)=>line.add(new T.LineCurve3(V(...points[i]),V(...a))))
 const tube=mesh('',new T.TubeGeometry(line,Math.ceil(line.getLength()*6),.024,5,false),c,0,0,0,1,1,1,root,false)
 const dots=Array.from({length:Math.ceil(line.getLength()/1.25)},()=>mesh('',ball,c,0,0,0,.079,.079,.079,root,false))
 if(['ev','mains','heat','office','laundry','living','kitchen'].includes(key)){
 const own=dots[0].material.clone()
 for(const dot of dots)dot.material=own
 }
 p.add(tube,...dots);tube.material=tube.material.clone();paths.push({key,line,tube,dots,segment})
 }
 route('grid',colors.grid,[[-8.15,3.8,2.71],[-8.15,.25,2.71],[-6.51,.25,2.71],[-6.51,1.1,2.93],[-6.51,.23,3.06],[-6.51,.23,6.47],[7.05,.23,6.47],[7.05,.23,-1.66],junction])
 route('solar',colors.pv,[[5.32,gap+7.61,4.34],[6.38,gap+7.61,4.34],[6.38,1.28,4.34],[6.38,1.28,-2.14],inverter,junction])
 route('mains',colors.use,[junction,[5.97,.24,-1.66]],outside,'riser')
 route('battery',colors.bat,[junction,[8.69,.31,.52]])
 route('heat',colors.use,[junction,[6.84,.24,-1.66],[6.84,.24,-6.32],[-7.68,.24,-6.32],[-7.68,.24,-1.73]])
 route('ev',colors.use,[junction,[10.81,.24,-1.66],[10.81,1.52,-1.34],[11,.55,-1.22],[11.57,1,-1.03]])
 route('living',colors.use,[[5.97,.24,-1.66],[5.53,.24,-1.66],[5.53,.24,2.87],[4.46,.24,2.87]],base)
 route('kitchen',colors.use,[[5.97,.24,-1.66],[4,.3,-1.66],[-4.18,.3,-1.66],[-4.18,.3,-2.56],[-2.25,.3,-2.56],[-2.25,.3,-4.17]],base)
 route('laundry',colors.use,[[8.69,.32-gap,-1.66],[6.27,.32-gap,-1.66],[6.27,.25,-1.66],[6.27,.25,-.95]],up,'riser')
 route('laundry',colors.use,[[6.27,.25,-.95],[.62,.25,-.95],[-.47,.25,-.95]],up)
 route('office',colors.use,[[.62,.25,-.95],[.62,.25,.35],[-3,.25,.35],[-3,.25,1.65],[-3,1.2,1.65]],up)
 const indicators={}
 for(const [id,x,y,z] of [['tv',4.46,2.18,2.87],['fridge',-2.27,2.31,-4.72],['wash',-.47,1.46,-4.45],['dry',.62,1.46,-4.45],['oven',-4.18,1.24,-2.98]]){
 indicators[id]=mesh(id,ball,colors.use,x,y,z,.07,.07,.07,['wash','dry'].includes(id)?up:base,false)
 }
 function showDeviceHour(){
 const output=$('#deviceHour')
 if(!output)return
 const i=houseHour(),j=i+(i>=2114&&i<7154?1:0)
 output.textContent='Modell um '+String(civilHour[i]).padStart(2,'0')+':00 Uhr · '+Math.round(tot.devices[selected].hours[j]*1000).toLocaleString('de-DE')+' W'
 }
 const kwh=v=>v.toLocaleString('de-DE',{maximumFractionDigits:2})+' kWh'
 const kw=v=>v.toLocaleString('de-DE',{maximumFractionDigits:2})+' kW'
 const sceneChoice=$('#carScene')
 const chargeChart=createChargeChart(clock)
 function carVariant(){
  return sceneChoice.value===''?null:data?.bidi?.variants?.[+sceneChoice.value]
 }
 function configureCar(){
  const v=carVariant()
  $('#carGauge').hidden=$('#carJumps').hidden=!v
  $('#showPlan').hidden=!!v||!data.hems?.focus.compatible
  $('#carContext').textContent=v?('Stundenende · '+(nv('nev')>1?'Fuhrpark · ':'')+'Markierung bei '+kwh(data.bidi.reserve)+' Abfahrtsreserve · separater Vergleich'):'Hauptrechnung ohne bidirektionales Laden'
  if(!v)return
  for(const button of $$('#carJumps button')){
   const key=button.dataset.car
   button.hidden=key==='toGrid'&&!v.v2g
   const missing=!v.series[key].some(x=>x>.00001)
   button.disabled=missing
   button.textContent=({inCar:'Ladung',toHome:'Auto → Haus',toGrid:'Auto → Netz'})[key]+(missing?' · 0 h':'')
  }
 }
 function showCar(v,i){
  const {soc,inCar,toHome,toGrid,plug}=v.series
  const {capacity,reserve}=data.bidi
  const percent=100*soc[i]/capacity
  $('#carPercent').textContent=Math.round(percent)+' %'
  $('#carEnergy').textContent=hNum(soc[i])+' / '+kwh(capacity)
  $('#carLevel').style.width=percent+'%'
  $('#carReserve').style.left=100*reserve/capacity+'%'
  const flows=[]
  if(inCar[i]>.00001)flows.push('Auto lädt · '+kw(inCar[i]))
  if(toHome[i]>.00001)flows.push('Auto → Haus · '+kw(toHome[i]))
  if(toGrid[i]>.00001)flows.push('Auto → Netz · '+kw(toGrid[i]))
  $('#carState').textContent=flows.length?flows.join('\n'):plug[i]?'Angeschlossen · bereit':'Unterwegs'
  $('#carGauge').style.setProperty('--flow',toGrid[i]>.00001?'#ffbb56':toHome[i]>.00001?'#acfa68':inCar[i]>.00001?'#57edff':'#bed3d5')
 }
 function select(id){
 selected=id;pick.value=id
 const v=carVariant(),{hp,wb,kwp}=data,cap=v?.cap??data.cap
 const r=v?.house||($('#housePlan').checked&&data.hems?data.hems.focus.r:data.r)
 const grid=['Netzbezug',r.grid,'Einspeisung: '+kwh(r.feed)+' pro Jahr. Der Zähler erfasst beide Richtungen am selben Anschluss.']
 const evData=v?['Ladestrom',v.charge,'Ans Haus '+kwh(v.home)+' · ins Netz '+kwh(v.export)+' · Lade- und Entladeverluste '+kwh(v.loss)+'.']:['Ladestrom',wb?tot.ev:0,wb?'Ladesäule und Auto zeigen dieselbe Energie. Sie zählt einmal zum Verbrauch.':'Die Wallbox ist in dieser Variante deaktiviert.']
 const info={house:['Strombedarf',r.L,'Haushalt: '+kwh(tot.hh)+' · Wärmepumpe: '+kwh(hp?tot.wp:0)+' · Elektroauto: '+kwh(v?v.charge:wb?tot.ev:0)],grid,meter:grid,car:evData,charger:evData,
 pv:['Solarertrag',r.pv,kwp+' kWp installiert. Davon direkt genutzt: '+kwh(r.dir)+'.'],
 inv:['PV-Strom am Ausgang',r.pv,'Gleiche Energiemenge wie beim PV-Ertrag. Der Eigenbedarf des Wechselrichters wird nicht separat simuliert.'],
 bat:['Entladung',r.dis,cap?'Geladen: '+kwh(r.charge)+' · Kapazität: '+cap+' kWh. Die Differenz umfasst Verluste und Restladung.':'Kein Speicher aktiviert.'],
 hp:['Strombedarf',hp?tot.wp:0,hp?'Jahreswärmebedarf: '+kwh(nv('heat'))+' · Jahresarbeitszahl: '+hNum(tot.thermal?.jaz??nv('jaz'))+'.':'Die Wärmepumpe ist deaktiviert.']}
 const device=tot.devices[id]
 const [label,value,desc]=info[id]||['Stromverbrauch',device.annual,(tot.hh?100*device.annual/tot.hh:0).toLocaleString('de-DE',{maximumFractionDigits:1})+' % von '+kwh(tot.hh)+' Haushaltsstrom.']
 $('#hData').innerHTML='<small>JAHRESWERT'+(device?(device.own?' · EINGABE':' · SCHÄTZUNG'):'')+'</small><p><b>'+names[id]+'</b><br>'+label+'</p><strong>'+kwh(value)+'</strong><p>'+desc+'</p>'
 if(device){$('#hData').insertAdjacentHTML('beforeend','<b id="deviceHour"></b>');showDeviceHour()}
 for(const obj of targets)if(obj.material.emissive)obj.material.emissive.setHex(obj.userData.id!==id?0:id==='office'?0x021210:id==='car'?(obj.material.color.getHex()===paint?0x171b22:0):0x30651b)
 dirty=true
 }
 function houseHour(){return chargeDays[+$('#dayS').value-1]+ +clock.value}
 function hourly(){
 const d=+$('#dayS').value-1
 clock.max=chargeDays[d+1]-chargeDays[d]-1
 const i=houseHour(),j=i+(i>=2114&&i<7154?1:0)
 conditions=tot.conditions?.(i)
 illuminate()
 $('#weatherDate').value=new Date(Date.UTC(2025,0,d+1)).toISOString().slice(0,10)
 $('#weatherSource').textContent=conditions?'DWD 2025 · '+conditions.source:'Synthetisches Wetter · keine Niederschlagsdaten'
 for(const b of $$('#weatherTools button'))b.hidden=conditions?.mm==null
 const v=carVariant(),active=!v&&$('#housePlan').checked&&data.alt
 const series=v?.series||active||SER,plan=active&&data.hems.focus.plan
 if(v)showCar(v,i)
 const grid=series.g[i]-series.feed[i],battery=series.charge[i]-series.dis[i]
 const loads=tot.devices
 for(const [id,marker] of Object.entries(indicators))marker.visible=loads[id].hours[j]>0
 showDeviceHour()
 detail={mains:householdAt(i),grid,battery,solar:series.pv[i],heat:plan?plan.heat[i]:data.hp?wp[i]:0,ev:v?series.inCar[i]-series.toHome[i]-series.toGrid[i]:plan?plan.car[i]:data.wb?ev[j]:0,office:loads.office.hours[j],living:loads.tv.hours[j],laundry:loads.wash.hours[j]+loads.dry.hours[j],kitchen:loads.fridge.hours[j]+loads.oven.hours[j]}
 $('#hTime').textContent=new Date(2025,0,d+1).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit'})+' '+String(civilHour[i]).padStart(2,'0')+':00'
 chargeChart(data,v,series,plan,i,$('#hTime').textContent)
 $('#hStats').innerHTML=[...(conditions?[conditions.label, ...(conditions.cover===null?[]:[Math.round(conditions.cover*100)+' % Wolken']),...(conditions.mm===null?[]:[conditions.mm.toLocaleString('de-DE')+' mm/h']),Math.round(tot.irradiance[i])+' W/m² global']:[]),...(tot.outdoor?['Außen '+tot.outdoor[i].toLocaleString('de-DE',{maximumFractionDigits:1})+' °C']:[]),...(data.wb&&!v?[plugLead[0].visible?'Auto zu Hause · '+kw(detail.ev):'Auto unterwegs']:[]),'PV '+kw(detail.solar),'Bedarf '+kw(series.l[i]),'Abgeregelt '+kw(series.cut[i]),(grid<0?'Einspeisung ':'Netzbezug ')+kw(Math.abs(grid)),(battery<0?'Entladen ':'Laden ')+kw(Math.abs(battery))].map(s=>'<span>'+s+'</span>').join('')
 paths.forEach(p=>{p.rate=detail[p.key];const active=Math.abs(p.rate)>.00001
 let tint=colors[p.key==='solar'?'pv':p.key==='grid'?'grid':p.key==='battery'?'bat':'use']
 if(v&&series.toHome[i]>.00001&&['mains','heat','ev','office','laundry','living','kitchen'].includes(p.key))tint=0xacfa68
 if(v&&series.toGrid[i]>.00001&&p.key==='ev')tint=colors.grid
 if(['ev','mains','heat','office','laundry','living','kitchen'].includes(p.key))p.dots[0].material.color.setHex(tint)
 p.tube.material.color.setHex(active?tint:0x476267);p.tube.material.color.multiplyScalar(active?.43:.45);p.dots.forEach((m,k)=>{m.visible=active&&p.tube.visible;m.position.copy(p.line.getPoint(k/p.dots.length))})})
 dirty=true
 }
 function view(){
 const ratio=canvas.clientWidth/Math.max(1,canvas.clientHeight)||1
 const room=rooms[floor],activeLevel=room?room[1]:floor
 const whole=floor==='all',studyView=floor==='office',top=activeLevel==='og'||studyView,side=floor==='garage'
 const half=(whole?Math.max(open?12.2:9.1,14.4/ratio):side?Math.max(5.3,5.75/ratio):room?Math.max(4.32,4.35/ratio):studyView?Math.max(2.83,3.3/ratio):Math.max(8.15,8.35/ratio))/zoom
 cam.left=-half*ratio;cam.right=half*ratio;cam.top=half;cam.bottom=-half
 const center=whole?V(2.6,open?9.12:4.42,0):room?V(room[2],(top?gap:0)+1.03,room[3]):studyView?V(-3,gap+1.53,2.48):V(side?11:0,top?gap+1.05:1.04,0)
 cam.position.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(36).add(center)
 cam.lookAt(center);cam.updateProjectionMatrix();cam.updateMatrixWorld()
 base.visible=whole||activeLevel==='eg';up.visible=whole||top;outside.visible=whole||side
 const lift=open?gap:storey
 up.position.y=lift;for(const m of up.children)if(m.userData.landing)m.visible=top
 roof.visible=whole;roof.position.y=lift+(open?7.04:2.99)
 garageRoof.visible=!open;terrace.visible=!open;studyWall.visible=studyView&&Math.cos(az)>.15
 for(const {g,a,b} of walls){
 const x=g.children[0].position.x;for(const m of g.children)if(m.userData.awning)m.visible=!open
 const partition=g.userData.partition||a&&[-1.38,1.66,10.06].includes(x)
 g.scale.y=!open?1:partition?.32:b?(b*Math.cos(az)>0?.045:1):.16
 }
 for(const p of paths){
 const show=open&&(whole||side&&['battery','ev'].includes(p.key)||top&&['laundry','office'].includes(p.key)&&p.segment!=='riser'||activeLevel==='eg'&&['living','kitchen'].includes(p.key))
 p.tube.visible=show&&(p.key!=='ev'||plugLead[0].visible);p.dots.forEach(m=>m.visible=p.tube.visible&&Math.abs(p.rate)>.00001)
 }
 $('#hRoof').textContent=open?'Außenansicht':'Haus öffnen'
 $('#hRoof').hidden=!whole
 $$('#floors button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.level===activeLevel)))
 paintSky()
 $('#floorNote').textContent=room?room[0]+' · Zurück über die Etagenwahl':({all:open?'Raum für die Nahansicht antippen oder ein Gerät für seinen Verbrauch auswählen.':'Außenansicht mit Satteldach und Solaranlage.',eg:'Erdgeschoss · Küche und Diele hinten, Esszimmer und Wohnzimmer vorne',og:'Obergeschoss · Schlafzimmer, Waschküche und Bad hinten, Büro und Lesezimmer vorne',office:'Büro · PC und Monitor für den Jahresverbrauch auswählen',garage:'Nebengebäude · Technikraum und Stellplatz mit Ladesäule'})[floor]
 dirty=true
 }
 function resize(){
 if(!canvas.clientWidth||!canvas.clientHeight)return
 const scale=Math.min(renderer?2:1,window.devicePixelRatio||1)
 if(canvas.width!==Math.floor(canvas.clientWidth*scale)||canvas.height!==Math.floor(canvas.clientHeight*scale)){
 if(renderer){renderer.setPixelRatio(scale);renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)}
 else {canvas.width=canvas.clientWidth*scale;canvas.height=canvas.clientHeight*scale}
 }
 view()
 }
 // Project the same meshes in software on devices without WebGL.
 let surface,depth,pixels
 function software(){
 const w=canvas.width,h=canvas.height,proj=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
 if(!surface||surface.width!==w||surface.height!==h){surface=ctx.createImageData(w,h);depth=new Float32Array(w*h);pixels=new Uint32Array(surface.data.buffer)}
 pixels.fill(0);depth.fill(Infinity)
 root.updateMatrixWorld(true)
 const normal=V(),shade=new T.Color()
 root.traverseVisible(m=>{
 if(!m.isMesh)return
 const matrix=new T.Matrix4().multiplyMatrices(proj,m.matrixWorld),pos=m.geometry.attributes.position,idx=m.geometry.index.array
 const vertices=Array.from({length:pos.count},(_,i)=>{const v=V().fromBufferAttribute(pos,i).applyMatrix4(matrix);v.x=(1+v.x)*w/2;v.y=(1-v.y)*h/2;return v})
 const base=m.material.color.clone()
 if(m.material.emissive){
 if(darkness>0){
 const pos=V().setFromMatrixPosition(m.matrixWorld)
 let warm=0
 for(const l of lamps){
 if(!l.level||!l.parent.visible)continue
 const dist=(pos.x-l.x)**2+(pos.z-l.z)**2+(pos.y-l.parent.position.y-2.48)**2
 warm+=l.level*1.6*Math.max(0,1-dist/22)**2
 }
 base.r*=daylight+.095*darkness+warm
 base.g*=daylight+.17*darkness+warm*.56
 base.b*=daylight+.33*darkness+warm*.23
 }
 base.add(m.material.emissive)
 }
 for(let i=0;i<idx.length;i+=3){
 const a=vertices[idx[i]],b=vertices[idx[i+1]],c=vertices[idx[i+2]]
 const bx=b.x-a.x,by=b.y-a.y,cx=c.x-a.x,cy=c.y-a.y,det=bx*cy-cx*by
 if(det>=-1e-7)continue
 const n=normal.fromBufferAttribute(m.geometry.attributes.normal,idx[i]).transformDirection(m.matrixWorld)
 const col=shade.copy(base).multiplyScalar(m.material.emissive?.63+.32*n.y+.29*Math.max(0,n.dot(sun.position)/42):1).getHex()
 const rgba=0xff000000|((col&255)<<16)|(col&65280)|(col>>16)
 const x0=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x))),x1=Math.min(w-1,Math.floor(Math.max(a.x,b.x,c.x)))
 const y0=Math.max(0,Math.ceil(Math.min(a.y,b.y,c.y))),y1=Math.min(h-1,Math.floor(Math.max(a.y,b.y,c.y)))
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
 const u=((x-a.x)*cy-(y-a.y)*cx)/det,v=((y-a.y)*bx-(x-a.x)*by)/det
 if(u<0||v<0||u+v>1)continue
 const z=a.z+u*(b.z-a.z)+v*(c.z-a.z),p=y*w+x
 if(z<depth[p]){
 depth[p]=z
 if(m===monitor&&screenPixels){
 const uv=m.geometry.attributes.uv
 const coord=f=>uv[f](idx[i])*(1-u-v)+uv[f](idx[i+1])*u+uv[f](idx[i+2])*v
 pixels[p]=screenPixels[Math.round((1-coord('getY'))*519)*960+Math.round(coord('getX')*959)]
 }else pixels[p]=rgba
 }
 }
 }
 })
 ctx.putImageData(surface,0,0)
 if(darkness&&outside.visible&&open&&carGroup.visible){
 ctx.save();ctx.globalCompositeOperation='lighter'
 for(const [sprite] of halos){
 const world=sprite.getWorldPosition(V()),v=world.clone().project(cam)
 const x=(1+v.x)*w/2,y=(1-v.y)*h/2
 if(x<0||x>w||y<0||y>h||v.z>depth[Math.round(y)*w+Math.round(x)]+.003)continue
 const size=1.28*w/(cam.right-cam.left)
 ctx.globalAlpha=darkness;ctx.drawImage(flare,x-size/2,y-size/2,size,size)
 if(Math.cos(az)<.2)continue
 const foot=world.clone();foot.y=.12;foot.z+=2.45;foot.project(cam)
 ctx.globalAlpha=.46*darkness;ctx.drawImage(flare,(1+foot.x)*w/2-size*1.28,(1-foot.y)*h/2-size*.52,size*2.56,size*1.04)
 }
 ctx.restore()
 }
 }
 // Only architecture casts shadows, keeping the cutaway devices legible.
 for(const node of [roof,garageRoof,base,up,...walls.map(w=>w.g)]){
 for(const m of node.children)if(m.isMesh&&!m.userData.id&&m.geometry===cube)m.castShadow=true
 }
 outside.children.forEach(m=>{if(m.isMesh&&m.geometry===cube&&m.position.y<0)m.receiveShadow=true})
 let lastDraw=0
 function frame(t){
 raf=0
 if(!visible||!data||location.hash!=='#ergebnis')return
 if(!renderer&&!dirty&&t-lastDraw<90){raf=requestAnimationFrame(frame);return}
 const dt=stamp?Math.min(.2,(t-stamp)/1000):0;stamp=t
 if(playing){
 weatherTime+=dt
 phase+=dt
 if(phase>=3){phase-=3;clock.value=(+clock.value+1)%(+clock.max+1);hourly()}
 if(phase-lightPhase>.08)illuminate();else {if(conditions?.type)paintSky();drive(civilHour[houseHour()]+phase/3)}
 if(detail.heat>0)rotor.rotation.z+=dt*3
 for(const p of paths)if(p.tube.visible&&p.rate)for(let k=0;k<p.dots.length;k++){
 const u=(k+phase*Math.sign(p.rate)*2+6)%p.dots.length/p.dots.length
 p.dots[k].position.copy(p.line.getPoint(u))
 }
 }
 if(playing||dirty){if(renderer)renderer.render(scene,cam);else software();lastDraw=t;dirty=false}
 if(playing)raf=requestAnimationFrame(frame)
 }
 function request(){dirty=true;if(!raf&&visible)raf=requestAnimationFrame(frame)}
 function playback(b){playing=b;stamp=0;$('#chargePlay').textContent=$('#hPlay').textContent=b?'Pause':'Abspielen';request()}
 const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible){resize();request()}})
 observer.observe(canvas)
 let resizeFrame
 function fitStage(){
  cancelAnimationFrame(resizeFrame)
  resizeFrame=requestAnimationFrame(()=>{resize();request()})
 }
 new ResizeObserver(fitStage).observe(canvas.parentElement)
 window.addEventListener('resize',fitStage)
 window.addEventListener('pageshow',fitStage)
 window.visualViewport?.addEventListener('resize',fitStage)
 document.addEventListener('fullscreenchange',fitStage)
 function hit(e){
 const b=canvas.getBoundingClientRect()
 ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),cam)
 root.updateMatrixWorld(true)
 const shown=[];root.traverseVisible(m=>{if(m.isMesh&&(m.userData.id||m.material.emissive))shown.push(m)})
 const hitList=ray.intersectObjects(shown,false)
 const first=hitList[0]
 if(!open||!first)return first?.object.userData.id
 const levelOf=m=>{while(m&&m!==base&&m!==up&&m!==outside&&m!==roof)m=m.parent;return m}
 const storeyHit=levelOf(first.object)
 const appliance=hitList.find(i=>i.object.userData.id&&levelOf(i.object)===storeyHit)
 if(appliance)return appliance.object.userData.id
 if(storeyHit!==base&&storeyHit!==up)return
 const {x,z}=first.point
 if(storeyHit===base)return z>0?(x<0?'diningRoom':'livingRoom'):(x< -1.38?'kitchenRoom':'hallRoom')
 if(z>0)return x<0?'office':'readingRoom'
 return x< -1.38?'bedRoom':x<1.66?'washRoom':x<4.2?'bathRoom':'hallRoom'
 }
 canvas.onpointerdown=e=>{if(!e.isPrimary)return;drag={x:e.clientX,y:e.clientY,az,el};canvas.setPointerCapture(e.pointerId);tip.hidden=true}
 canvas.onpointermove=e=>{
 if(drag){
 const x=e.clientX-drag.x,y=e.clientY-drag.y
 if(Math.hypot(x,y)>4)drag.moved=true
 if(drag.moved){az=drag.az-x*.009;el=Math.max(.24,Math.min(1.48,drag.el+y*.007));view();request()}
 }else if(e.pointerType==='mouse'){
 const id=hit(e);tip.hidden=!id
 if(id){tip.textContent=names[id];tip.style.left=Math.max(0,Math.min(canvas.clientWidth-tip.offsetWidth,e.offsetX+12))+'px';tip.style.top=Math.max(0,e.offsetY-40)+'px'}
 }
 }
 canvas.onpointerleave=()=>tip.hidden=true
 canvas.onpointercancel=()=>drag=null
 canvas.onpointerup=e=>{if(drag&&!drag.moved){const id=hit(e)||'house';if(rooms[id]||id==='office')level(id);else select(id);request()}drag=null}
 function magnifyHouse(k){zoom=Math.max(.75,Math.min(2.4,zoom*k));view();request()}
 canvas.onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(e.key))return
 e.preventDefault();az+=e.key==='ArrowLeft'?-.22:e.key==='ArrowRight'?.22:0
 el=Math.min(1.48,Math.max(.24,el+(e.key==='ArrowUp'?.12:e.key==='ArrowDown'?-.12:0)))
 magnifyHouse(e.key==='+'?1.15:e.key==='-'?1/1.15:1)
 }
 $('#hPlus').onclick=()=>magnifyHouse(1.15);$('#hMinus').onclick=()=>magnifyHouse(1/1.15)
 function level(next,closed=false){
 floor=next;open=!closed;zoom=1;az=next==='garage'?-.32:next==='all'?.18:.24;el=next==='all'?.36:next==='garage'?.74:.93
 if(next==='office'){az=.08;el=.39}
 if(rooms[next]){az=next==='livingRoom'?-.39:.13;el=.72}
 select(next==='office'?'office':'house');view();request()
 }
 $$('#floors button').forEach(b=>b.onclick=()=>level(b.dataset.level))
 $('#hRoof').onclick=()=>level('all',open)
 $('#hReset').onclick=()=>level('all')
 sceneChoice.onchange=()=>{configureCar();select(selected);hourly();request()}
 for(const button of $$('#carJumps button'))button.onclick=()=>{
  const values=carVariant().series[button.dataset.car]
  const now=houseHour()
  for(let offset=1;offset<=H;offset++){
   const i=(now+offset)%H
   if(values[i]>.00001){
    if(floor!=='all'||!open)level('all')
    goToHour(i);return
   }
  }
 }
 $('#housePlan').onchange=()=>{select(selected);hourly();request()}
 $('#chargePlay').onclick=$('#hPlay').onclick=()=>playback(!playing)
 pick.onchange=()=>{
 const id=pick.value
 const dest=id==='office'?'office':['wash','dry'].includes(id)?'og':['tv','oven','fridge'].includes(id)?'eg':['car','charger','bat','inv'].includes(id)?'garage':'all'
 if(!open||floor!==dest)level(dest)
 select(id);request()
 }
 function goToHour(i){
 phase=0
 const day=chargeDays.findIndex(start=>start>i)-1
 $('#dayS').value=day+1
 clock.max=chargeDays[day+1]-chargeDays[day]-1
 clock.value=i-chargeDays[day]
 $('#dayS').dispatchEvent(new Event('input',{bubbles:true}))
 }
 $('#weatherDate').onchange=e=>{
 if(!e.target.value||!e.target.validity.valid)return
 const day=(e.target.valueAsNumber-Date.UTC(2025,0,1))/86400000
 const h=civilHour[houseHour()]
 const start=chargeDays[day]
 const index=civilHour.indexOf(h,start)
 goToHour(index>=start&&index<chargeDays[day+1]?index:start+2)
 }
 for(const button of $$('#weatherTools button'))button.onclick=()=>{
 const type=+button.dataset.weather,start=houseHour()
 for(let k=1;k<=H;k++){
 const i=(start+k)%H,w=tot.conditions(i)
 if(type?w.type===type&&!w.estimate:!w.type&&tot.beam[i]>.7&&w.cover!==null&&w.cover<=.25){
 level('all');goToHour(i);return
 }
 }
 toast('Kein passender Messwert im Wetterjahr gefunden.')
 }
 clock.oninput=()=>{phase=0;playback(false);hourly()}
 $('#dayS').addEventListener('input',()=>{hourly();request()})
 return next=>{
 data=next
 const variants=data.bidi?.variants
 $('#carSetup').hidden=!!variants||!data.wb||!!data.bidi?.error
 $('#carView').hidden=!variants
 sceneChoice.replaceChildren(new Option('Hauptrechnung',''))
 if(variants){
  variants.forEach((v,i)=>sceneChoice.add(new Option(v.name+' · '+hNum(v.cap)+' kWh Hausspeicher',String(i))))
  sceneChoice.value=next.cap>0&&!variants[2].cap?'3':'2'
 }
 configureCar();select(selected);hourly();resize();playback(playing)
 }
}

