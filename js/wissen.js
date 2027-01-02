(()=>{
'use strict'
const figure=document.querySelector('figure[data-topic]')
if(!figure)return
const num=n=>n.toLocaleString('de-DE',{maximumFractionDigits:2})
const money=n=>n.toLocaleString('de-DE',{style:'currency',currency:'EUR'})
// Each field defines its label, unit, initial value, minimum, maximum and slider increment.
const models={
 'photovoltaik-rechner':{
  title:'Wohin fließt der Solarstrom?',
  fields:[['PV-Erzeugung','kWh/Jahr',9000,100,50000,100],['Hausverbrauch','kWh/Jahr',4500,100,40000,100],['Direkt genutzter Solarstrom','kWh/Jahr',2700,0,40000,50]],
  limits:([pv,load])=>({2:Math.min(pv,load)}),
  calc:(pv,load,used)=>[[pv,used,pv-used],
   'Eigenverbrauch '+num(100*used/pv)+' % · Autarkie '+num(100*used/load)+' %',
   'Ohne Speicher beziehst du jährlich '+num(load-used)+' kWh aus dem Netz. Die direkte Nutzung ist auf den kleineren Wert aus Erzeugung und Verbrauch begrenzt. Wie viel zeitlich zusammenpasst, zeigt die Detailplanung.']
 },
 'batteriespeicher-rechner':{
  fields:[['Ladung aus PV','kWh',5,0,40,.5],['Gesamtwirkungsgrad','%',90,50,100,1],['Netzstrom','ct/kWh',32,0,100,1],['Einspeisevergütung','ct/kWh',8,0,50,1]],
  calc:(charge,eff,price,feed)=>{
   const delivered=charge*eff/100
   return [[charge,delivered,charge-delivered],money((delivered*price-charge*feed)/100)+' Saldo pro Ladezyklus',
    'Bei vollständiger Nutzung sparst du '+money(delivered*price/100)+' Netzstrom und verzichtest auf '+money(charge*feed/100)+' Einspeisevergütung. Alterung und Bereitschaftsverbrauch kommen noch hinzu.']
  }
 },
 'waermepumpen-rechner':{
  fields:[['Jährliche Wärme','kWh',15000,500,60000,500],['Eigene Jahresarbeitszahl','JAZ',3,1,6,.1],['Strompreis','ct/kWh',30,0,100,1]],
  calc:(heat,jaz,price)=>[[heat/2.5,heat/jaz,heat/4],
   num(heat/jaz)+' kWh Strom pro Jahr bei JAZ '+num(jaz),
   'Wärmebedarf geteilt durch Jahresarbeitszahl ergibt den Strombedarf. Bei reinem Netzbezug kostet dieser '+money(heat/jaz*price/100)+' im Jahr ohne Grundpreis.',
   ['Vergleich · JAZ 2,5','Deine Wahl · JAZ '+num(jaz),'Vergleich · JAZ 4']]
 },
 'v2h-rechner':{
  fields:[['Nutzbare Kapazität','kWh',80,10,150,5],['Bei Ankunft','%',75,0,100,1],['Abfahrtsreserve','%',60,0,100,1],['Entladewirkungsgrad','%',90,50,100,1]],
  calc:(size,soc,res,eff)=>{
   const free=Math.max(0,size*(soc-res)/100)
   return [[size*soc/100,size*res/100,free],num(free*eff/100)+' kWh für das Haus',
    soc<res?'Bis zur gewünschten Reserve fehlen im Akku '+num(size*(res-soc)/100)+' kWh. Zuerst muss das Auto laden.':'Die Reserve bleibt im Auto. Beim Entladen gehen '+num(free*(100-eff)/100)+' kWh verloren. Die tatsächlich nutzbare Menge hängt auch von Standzeit und Leistung ab.',
    ['Bei Ankunft','Gewünschte Reserve','Verfügbar vor Verlusten']]
  }
 },
 'dynamischer-stromtarif':{
  title:'Was kostet eine Ladung im Tarifvergleich?',
  fields:[['Lademenge','kWh',10,1,100,1],['Abends','ct/kWh',39,-50,150,1],['Festpreis','ct/kWh',30,0,100,1],['Nachts','ct/kWh',23,-50,150,1]],
  calc:(energy,evening,fixed,night)=>[[evening,fixed,night].map(p=>energy*p/100),
   money(energy*(fixed-night)/100)+' Vorteil nachts gegenüber Festpreis',
   'Bei gleichem Energiebedarf beträgt der Unterschied zwischen Abend und Nacht '+money(energy*Math.abs(evening-night)/100)+'. Verwende vollständige Arbeitspreise. Grundgebühren bleiben hier außen vor.',
   ['Abends','Festpreis','Nachts']]
 },
 '14a-enwg-rechner':{
  fields:[['Modul 1 pauschal','€/Jahr',150,0,500,5],['Netzentgelt vor Rabatt','ct/kWh',10,0,30,.5],['Mehrkosten Messung','€/Jahr',50,0,250,5],['Separater Netzbezug','kWh/Jahr',4000,0,20000,100]],
  calc:(flat,rate,cost,kwh)=>{
   const reduction=rate*.6/100
   return [[flat,2000*reduction-cost,kwh*reduction-cost],money(kwh*reduction-cost-flat)+' Vorteil von Modul 2 gegenüber Modul 1 pro Jahr',
    '60 % Rabatt auf den Netzentgelt-Arbeitspreis ergeben '+num(rate*.6)+' ct/kWh. '+(rate?'Ab rund '+num(Math.ceil((flat+cost)/reduction))+' kWh gleicht der Rabatt Pauschale und zusätzliche Messkosten aus.':'Ohne Arbeitspreis gibt es keinen mengenabhängigen Rabatt.')+' Weitere Kosten sind hier gleich.',
    ['Modul 1 · pauschal','Modul 2 · Vergleich bei 2.000 kWh','Modul 2 · deine Eingabe']]
  }
 },
 'hems-rechner':{
  fields:[['Mehr Eigenverbrauch','kWh/Jahr',600,0,5000,50],['Vorteil Eigenverbrauch','ct/kWh',24,0,80,1],['Verschobener Netzbezug','kWh/Jahr',450,0,5000,50],['Preisunterschied','ct/kWh',8,0,50,1],['Gebühren','€/Jahr',60,0,500,5],['Kauf und Einbau','€',720,0,5000,20]],
  calc:(pv,value,shift,diff,fees,price)=>{
   const solar=pv*value/100,tariff=shift*diff/100,gain=solar+tariff-fees
   return [[solar,tariff,gain],money(gain)+' pro Jahr nach Gebühren',
    (gain>0?'Einfache Amortisation nach '+num(price/gain)+' Jahren.':'Kein jährlicher Überschuss zur Deckung der Anschaffung.')+' Zähle für den Tarifvorteil nur Strom, den du weiterhin aus dem Netz beziehst.',
    ['Mehr eigener Solarstrom','Günstigere Ladezeiten','Jahressaldo nach Gebühren']]
  }
 },
 'pv-angebot-pruefen':{
  title:'Welches Angebot ist insgesamt günstiger?',
  fields:[['Leistung beider Anlagen','kWp',10,1,50,.5],['Angebot A','€',12400,0,100000,100],['Gerüst für A','€',900,0,10000,50],['Anschluss für A','€',800,0,10000,50],['Angebot B komplett','€',13600,0,100000,100]],
  calc:(size,a,roof,grid,b)=>{
   const total=a+roof+grid
   return [[a,total,b],total===b?'Beide Angebote kosten gleich viel.':'Angebot '+(total<b?'A':'B')+' ist '+money(Math.abs(total-b))+' günstiger.',
    'Bei gleichem Leistungsumfang ohne Speicher kostet A '+money(total/size)+' pro kWp und B '+money(b/size)+' pro kWp.']
  }
 },
 'smart-meter-analyse':{
  fields:[.15,.75,.5,.1].map((v,i)=>['Ab 18:'+String(i*15).padStart(2,'0')+' Uhr','kWh',v,0,10,.05]),
  calc:(...values)=>[values,num(values.reduce((a,b)=>a+b,0))+' kWh in einer Stunde',
   'Höchste mittlere Leistung über 15 Minuten: '+num(Math.max(...values)*4)+' kW. Dafür wird der größte Viertelstundenverbrauch durch 0,25 Stunden geteilt. Kurze Spitzen können höher liegen.']
 },
 netzdienlichkeit:{
  title:'Wie schnell lädt das Auto bei einer Begrenzung?',
  fields:[['Maximale Ladeleistung','kW',11,4.2,22,.1],['PV-Überschuss','kW',3,0,22,.1],['Benötigte Energie','kWh',14.4,1,100,.1]],
  calc:(max,pv,energy)=>{
   const power=Math.min(max,4.2+pv)
   return [[max,4.2,power],num(energy/power)+' Stunden Ladezeit mit Solarstrom',
    'Bei angenommenen 4,2 kW begrenztem Netzbezug allein wären es '+num(energy/4.2)+' Stunden. Die Wallbox begrenzt die Summe aus Netzbezug und PV-Überschuss. Vereinfachtes Beispiel bei konstanter Leistung ohne Ladeverluste.',
    ['Ohne Begrenzung','Begrenzter Netzbezug','Mit PV-Überschuss']]
  }
 }
}
const model=models[figure.dataset.topic]
const bars=[...figure.querySelectorAll('.measure')]
const caption=figure.querySelector('figcaption')
const controls=document.createElement('div')
controls.className='knobs'
const reset=document.createElement('button')
reset.type='button'
reset.textContent='Zurücksetzen'
const values=model.fields.map(f=>f[2])
const inputs=model.fields.map(([label,unit,start,min,max,step],i)=>{
 const row=document.createElement('div')
 const title=document.createElement('label')
 title.htmlFor='example-'+i
 title.textContent=label+' ('+unit+')'
 const number=document.createElement('input')
 const slider=document.createElement('input')
 number.id=title.htmlFor
 Object.assign(number,{type:'number',min,max,step:'any',value:start,inputMode:'decimal'})
 Object.assign(slider,{type:'range',min,max,step,value:start})
 slider.setAttribute('aria-label',title.textContent)
 slider.oninput=()=>{
  values[i]=slider.valueAsNumber
  number.value=slider.value
  render()
 }
 number.oninput=()=>{
  if(!number.validity.valid||!Number.isFinite(number.valueAsNumber))return
  values[i]=number.valueAsNumber
  render()
 }
 number.onblur=()=>{
  if(Number.isFinite(number.valueAsNumber))values[i]=Math.max(min,Math.min(+number.max,number.valueAsNumber))
  number.value=values[i]
  render()
 }
 row.append(title,number,slider)
 controls.append(row)
 return {slider,number}
})
function render(){
 const effective=values.slice()
 for(const [i,limit] of Object.entries(model.limits?.(values)||{})){
  inputs[i].number.max=inputs[i].slider.max=limit
  effective[i]=Math.min(values[i],limit)
  if(!controls.contains(document.activeElement)||document.activeElement.type!=='number')values[i]=effective[i]
  if(document.activeElement!==inputs[i].number)inputs[i].number.value=effective[i]
 }
 inputs.forEach(({slider},i)=>{slider.value=effective[i]})
 const [series,summary,note,labels]=model.calc(...effective)
 const min=Math.min(0,...series),span=Math.max(0,...series)-min||1
 bars.forEach((bar,i)=>{
  const v=series[i]
  if(labels)bar.querySelector('span').textContent=labels[i]
  bar.querySelector('strong').textContent=figure.dataset.unit==='€'?money(v):num(v)+' '+figure.dataset.unit
  const track=bar.querySelector('i')
  track.style.setProperty('--share',100*Math.abs(v)/span+'%')
  track.style.setProperty('--start',100*(Math.min(0,v)-min)/span+'%')
  track.style.setProperty('--zero',-100*min/span+'%')
  track.classList.toggle('loss',v<0)
  track.classList.toggle('signed',min<0)
 })
 const line=document.createElement('strong')
 line.textContent=summary
 caption.replaceChildren(line,note)
}
reset.onclick=()=>{
 inputs.forEach(({number},i)=>{number.value=values[i]=model.fields[i][2]})
 render()
}
figure.querySelector('small').textContent='SELBST AUSPROBIEREN'
if(model.title)figure.querySelector('h2').textContent=model.title
bars[0].before(controls)
caption.setAttribute('aria-live','polite')
figure.insertBefore(reset,caption)
render()
})()
