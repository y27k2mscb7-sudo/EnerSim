(()=>{
 const byId=id=>document.getElementById(id)
 const visual=document.querySelector('#intro .visual'),day=byId('energyDay'),slider=byId('daySlider'),toggle=byId('dayToggle')
 const devices=[
 ['PV-Anlage',240,54,'#ffce78','M-22 8 -17 -7H17L22 8Z M-19 0H19 M-6 -7 -8 8 M6 -7 8 8 M0 8V13 M-10 13H10 M-7 -12A7 7 0 0 1 7 -12 M0 -23V-20 M-13 -19L-10 -16 M13 -19L10 -16','M240 110V131'],
 ['Speicher',74,186,'#c7a6ff','M-18 -10H16V10H-18Z M20 -4V4 M-11 -4V4 M-3 -4V4 M5 -4V4','M146 186H168'],
 ['Stromnetz',406,186,'#94c9ff','M-13 15 -2 -17H2L13 15 M-16 -8H16 M-20 1H20 M-9 2 10 13 M9 2 -10 13 M-16 -8V-4 M16 -8V-4','M334 186H312'],
 ['Wärmepumpe',130,340,'#ffbc88','M-22 -14H22V14H-22Z M-16 0A10 10 0 1 0 4 0A10 10 0 1 0 -16 0 M-6 0L-6 -7 M-6 0L0 4 M-6 0L-12 4 M11 -6H16 M11 0H16 M11 6H16','M216 242V252Q216 264 204 264H142Q130 264 130 276V284'],
 ['Elektroauto',350,340,'#68e7e1','M-21 9V-2L-15 -12H15L21 -2V9Z M-20 -2H20 M-14 3H-10 M14 3H10 M-16 10V14 M16 10V14','M264 242V252Q264 264 276 264H338Q350 264 350 276V284'],
 ['Haus',240,186,'#acfa68','M-21 0 0 -17 21 0 M-15 -3V14H15V-3 M-5 14V2H5V14']
 ]
 byId('dayNodes').innerHTML=devices.map(([name,x,y,color,icon],i)=>`<g transform="translate(${x} ${y})"><rect x="-66" y="-50" width="132" height="100" rx="20" fill="${i===5?'#193e35':'#0a1e26'}" stroke="${color}" stroke-opacity=".55"/><path d="${icon}" transform="translate(0 -23)" fill="none" stroke="${color}" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.6"/><text y="12" fill="#ecf7f7">${name}</text><text id="dayValue${i}" y="36" fill="${color}"></text></g>`).join('')
 byId('dayLines').innerHTML=devices.slice(0,5).map((d,i)=>`<path d="${d[5]}" stroke="#38555c"/><path id="dayFlow${i}" d="${d[5]}" stroke="${d[3]}" stroke-dasharray="4 10"/>`).join('')
 // Stundenblöcke mit Leistung in kW. Positiver Speicherwert bedeutet Entladung.
 const periods=[
 [0,0,0,.3,0,0,'Nachtruhe','Der Speicher ist leer. Das Netz versorgt Kühlschrank und andere Geräte im Haus.'],
 [6,.4,0,.9,0,0,'Die Sonne geht auf','Die ersten Sonnenstrahlen decken einen Teil des Frühstücksbedarfs. Den Rest liefert das Netz.'],
 [8,2.5,-1.5,1,0,0,'Der Speicher lädt','Die PV-Anlage versorgt den Haushalt. Der übrige Solarstrom lädt die Batterie.'],
 [10,5.6,-2,.6,3,0,'Warmes Wasser für den Abend','Die Wärmepumpe nutzt 3 kW Solarstrom zum Erwärmen des Wassers. Gleichzeitig lädt die Batterie.'],
 [11,7.4,-2,.7,3.5,0,'Mehr Sonne als Bedarf','Die Wärmepumpe und der Speicher nehmen zusammen 5,5 kW auf. Nach dem Hausverbrauch fließen 1,2 kW ins Netz.'],
 [12,9.5,-3,.7,0,0,'Mittagsspitze','Das Wasser ist warm. Die Batterie lädt mit 3 kW und ist um 13 Uhr voll. Der übrige Strom fließt ins Netz.'],
 [13,9.2,0,.8,0,8.4,'Das Auto lädt mit Sonne','Das Auto ist jetzt angeschlossen. Die Wallbox lädt es mit 8,4 kW direkt aus der PV-Anlage.'],
 [15,6.4,0,.8,0,5.6,'Die Wallbox regelt nach','Die Sonne liefert weniger Strom. Die Wallbox reduziert die Ladeleistung, damit der Haushalt und das Auto weiter mit Solarstrom auskommen.'],
 [17,2.5,2.5,.6,0,4.4,'Die Batterie hilft mit','Die Sonne steht tiefer. Der Speicher steuert 2,5 kW bei. So lädt das Auto weiter, ohne Strom aus dem Netz zu beziehen.'],
 [19,0,1.5,1.5,0,0,'Kochen mit Sonnenstrom','Die PV-Anlage liefert keinen Strom mehr. Der Speicher versorgt jetzt Küche und Wohnzimmer.'],
 [21,0,1,1,0,0,'Die letzte Reserve','Der Speicher deckt den Strombedarf im Haus, bis seine nutzbare Energie aufgebraucht ist.'],
 [23,0,0,.3,0,0,'Das Netz übernimmt','Die Batterie ist leer. Bis zum Sonnenaufgang liefert das Stromnetz die benötigte Energie.']
 ]
 const flows=devices.slice(0,5).map((_,i)=>byId('dayFlow'+i))
 let minute=480,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,frame=0,last=0,visible=false,stage,shown
 function render(){
 const m=Math.floor(minute),p=periods.filter(x=>x[0]*60<=m).pop()
 const hour=Math.floor(m/60)
 if(slider.value!==String(m))slider.value=m
 const fraction=Math.min(1,Math.max(0,(minute-360)/780))
 const light=Math.min(1,Math.max(0,Math.sin(Math.PI*fraction)*3))
 byId('villaSun').setAttribute('transform','translate('+720*fraction+' '+(241-788*fraction*(1-fraction))+')')
 byId('villaSun').style.opacity=light
 byId('villaLight').style.opacity=light
 byId('villaLand').style.opacity=.38+light*.62
 byId('villaHour').value=m
 byId('villaHour').style.setProperty('--hour',m/14.39+'%')
 if(shown!==hour){
 const time=String(hour).padStart(2,'0')
 byId('villaTime').textContent=time+' Uhr'
 byId('villaHour').setAttribute('aria-valuetext',time+' Uhr')
 byId('dayTime').textContent=time+' Uhr'
 byId('dayTime').dateTime=time+':00'
 slider.setAttribute('aria-valuetext',time+' Uhr');shown=hour
 }
 if(stage!==p){
 stage=p
 const [,pv,bat,home,hp,car,title,story]=p
 byId('villaPower').textContent=pv.toFixed(1).replace('.',',')+' kW'
 for(const [id,power] of [['villaPV',pv],['villaHP',hp],['villaEV',car]])byId(id).style.display=power?'':'none'
 const values=[pv,bat,Math.round((home+hp+car-pv-bat)*10)/10,hp,car,home]
 byId('dayTitle').textContent=title;byId('dayStory').textContent=story
 values.forEach((v,i)=>{
 byId('dayValue'+i).textContent=Math.abs(v).toFixed(1).replace('.',',')+' kW'
 if(i===5)return
 const path=flows[i]
 path.style.display=v?'':'none'
 path.style.markerStart=v<0?'url(#dayArrow)':'none'
 path.style.markerEnd=v>0?'url(#dayArrow)':'none'
 path.dataset.direction=Math.sign(v)
 })
 }
 for(const path of flows)path.style.strokeDashoffset=String(-minute*.9*Number(path.dataset.direction))
 }
 function tick(t){
 if(last)minute=(minute+Math.min(t-last,150)*.04)%1440
 last=t;render();frame=requestAnimationFrame(tick)
 }
 function update(){
 cancelAnimationFrame(frame);last=0;render()
 byId('villaPlay').textContent=playing?'Ⅱ':'▶'
 byId('villaPlay').setAttribute('aria-label',playing?'Tagesbeispiel pausieren':'Tagesbeispiel abspielen')
 visual.classList.toggle('paused',!playing)
 toggle.textContent=playing?'Pause':'Abspielen'
 if(playing&&visible&&!document.hidden)frame=requestAnimationFrame(tick)
 }
 toggle.onclick=()=>{playing=!playing;update()}
 slider.oninput=()=>{minute=Number(slider.value);playing=false;update()}
 document.addEventListener('visibilitychange',update)
 byId('villaPlay').onclick=toggle.onclick
 byId('villaHour').oninput=e=>{slider.value=e.target.value;slider.oninput()}
 const inView=new Set()
 const observer=new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting)inView.add(entry.target);else inView.delete(entry.target)
 visible=inView.size>0;update()
 })
 observer.observe(day);observer.observe(visual)
 update()
})()
