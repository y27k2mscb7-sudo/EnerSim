// Fixed German market year. Slot 0 is 2025-01-01 00:00 CET.
const meterStart=Date.UTC(2024,11,31,23),quarterMs=900000,yearSlots=35040
function meterSlot(text,end=false,previous=-1){
 const match=text.trim().match(/^(?:(\d{4})-(\d\d?)-(\d\d?)|(\d\d?)\.(\d\d?)\.(\d{4}))[T ,]+(\d\d?):(\d\d)(?::00(?:\.0+)?)?\s*(Z|[+-]\d\d:?\d\d)?$/i)
 if(!match)throw Error('Zeitformat prüfen. Beispiel 01.01.2025 00:15')
 const [,y,m,d,day,month,year,h,min,zone]=match
 const date=new Date(Date.UTC(+(y||year),+(m||month)-1,+(d||day)))
 if(date.getUTCMonth()+1!==+(m||month)||date.getUTCDate()!==+(d||day)||+min>=60||+min%15||+h>24||(+h===24&&+min))throw Error('Datum oder Viertelstunde ungültig.')
 const local=(+date-meterStart)/quarterMs+4*h+min/15-4
 let slot=local
 if(zone){
  const z=zone.replace(':','')
  const offset=z.length===1?0:(+z.slice(1,3)*60+Number(z.slice(3)))*(z[0]==='-'?-1:1)
  if(Math.abs(offset)>840||offset%15||+z.slice(3)>=60)throw Error('UTC-Versatz prüfen.')
  slot+=(60-offset)/15
 }else{
  if(local>=2114*4&&local<2115*4)throw Error('Diese Ortszeit entfällt bei der Zeitumstellung.')
  if(local>=2115*4&&local<7155*4)slot-=4
  // The repeated autumn hour must occur twice, in chronological order.
  if(local>=7154*4&&local<7155*4&&slot-Number(end)<=previous)slot+=4
 }
 slot-=Number(end)
 if(slot<0||slot>=yearSlots)throw Error('Für den Preisvergleich bitte das Kalenderjahr 2025 auswählen.')
 return slot
}
function csvTable(text){
 const lines=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(x=>x.trim())
 if(lines.length<2||lines.length>yearSlots+1)throw Error('Eine Kopfzeile und bis zu 35.040 Datenzeilen erforderlich.')
 const sep=lines[0].includes(';')?';':lines[0].includes('\t')?'\t':','
 function split(line){
  let quoted=false,cell='',out=[]
  for(let i=0;i<line.length;i++){
   const char=line[i]
   if(char==='"'){
    if(quoted&&line[i+1]==='"'){cell+='"';i++}else quoted=!quoted
   }else if(!quoted&&char===sep){out.push(cell.trim());cell=''}
   else cell+=char
  }
  if(quoted)throw Error('Nicht geschlossene Anführungszeichen in der CSV.')
  return [...out,cell.trim()]
 }
 const headers=split(lines.shift())
 if(headers.length<2||headers.length>100)throw Error('Spalten durch Semikolon, Komma oder Tab trennen.')
 return {headers,rows:lines.map(split)}
}
function readMeter(table,{date,time,value,unit,end}){
 const data=new Float64Array(table.rows.length)
 let start,previous=-1,total=0
 table.rows.forEach((row,i)=>{
  try{
   if(row.length!==table.headers.length)throw Error('Spaltenanzahl stimmt nicht mit Kopfzeile überein.')
   const slot=meterSlot(row[date]+(time>=0?' '+row[time]:''),end,previous)
   if(i===0)start=slot
   else if(slot!==previous+1)throw Error(slot<=previous?'Doppelter oder unsortierter Zeitstempel.':'Lücke von '+(slot-previous-1)+' Viertelstunden.')
   const raw=row[value]
   if(!/^\d+(?:[.,]\d+)?$/.test(raw))throw Error('Nichtnegativen Messwert ohne Tausendertrennzeichen angeben.')
   const kwh=Number(raw.replace(',','.'))*({kWh:1,Wh:.001,kW:.25,W:.00025})[unit]
   if(!Number.isFinite(kwh)||kwh>100)throw Error('Unplausibler Wert. Einheit prüfen.')
   total+=data[i]=kwh
   previous=slot
  }catch(e){throw Error('CSV-Zeile '+(i+2)+' · '+e.message)}
 })
 return {start,data,total,full:data.length===yearSlots}
}
function meterHours(series){
 const out=new Float64Array(8760)
 series.data.forEach((v,i)=>out[i>>2]+=v)
 return out
}
// Dispatch PV first. Grid charging reserves energy for identified, dearer slots only.
function replayMeter(load,pv,prices,options){
 const {fixed,base,extra,dynamicBase,fit,capacity,power,efficiency,fee}=options
 const n=load.data.length,fraction=n/yearSlots,limit=power/4,out=(options.discharge||power)/4,E=Math.sqrt(efficiency)
 const net=load.data.map((v,i)=>v-(pv?.data[i]||0))
 const rates=net.map((_,i)=>prices[(load.start+i)>>2]*1.19/1000+extra)
 function run(battery,dynamic,smart){
  let stored=0,reserved=0,grid=0,feed=0,paid=(dynamic?dynamicBase:base)*fraction
  const pending=new Float64Array(n)
  for(let i=0;i<n;i++){
   let draw=Math.max(0,net[i]),exported=Math.max(0,-net[i])
   if(battery){
    const charge=Math.min(exported,limit,Math.max(0,capacity-stored-reserved)/E)
    const release=Math.min(draw,out,stored*E)
    const delivery=Math.min(draw-release,out-release,pending[i],reserved*E)
    stored+=charge*E-release/E
    reserved=Math.max(0,reserved-delivery/E)
    draw-=release+delivery;exported-=charge
    if(smart&&!release&&!charge&&!delivery&&stored+reserved<1e-8){
     let available=Math.min(limit,capacity/E)
     for(let j=i+1;j<Math.min(n,i+49)&&available>1e-9;j++){
      if(net[j]<0)break
      if(rates[j]<=Math.max(0,rates[i]/efficiency))continue
      const amount=Math.min(available*efficiency,net[j],out)
      pending[j]=amount
      available-=amount/efficiency;reserved+=amount/E;draw+=amount/efficiency
     }
    }
   }
   grid+=draw;feed+=exported
   paid+=draw*(dynamic?rates[i]:fixed)-exported*fit
  }
  return {grid,feed,paid}
 }
 const flat=run(false,false,false),spot=run(false,true,false),cell=run(true,false,false),both=run(true,true,false),smart=run(true,true,true)
 smart.paid+=fee*fraction
 return [flat,spot,cell,both,smart]
}
function billFields(kind,lines){
 const values={}
 function find(id,label,unit,scale=1){
  for(const {text,n} of lines){
   const start=text.search(label)
   if(start<0)continue
   const part=text.slice(start).replace(label,'')
   const m=part.match(new RegExp('^.{0,65}?([0-9]+(?:[.]\\d{3})*(?:,\\d+)?|[0-9]+[.]\\d+)\\s*(?:'+unit+')','i'))
   if(!m)continue
   const raw=m[1],v=Number(raw.includes(',')||/^\d{1,3}(\.\d{3})+$/.test(raw)?raw.replaceAll('.','').replace(',','.'):raw)
   if(Number.isFinite(v)){values[id]={value:+(v*scale).toFixed(6),source:'S. '+n+' · '+text.slice(0,160)};break}
  }
 }
 if(kind==='power'){
  find('kwh',/jahresverbrauch|stromverbrauch|gesamtverbrauch|verbrauch|strombezug/i,'kwh(?!\\s*[/])')
  find('preis',/arbeitspreis|verbrauchspreis/i,'(?:ct|cent)\\s*\\/\\s*kwh',.01)
  if(!values.preis)find('preis',/arbeitspreis|verbrauchspreis/i,'€\\s*\\/\\s*kwh')
  find('grund',/grundpreis/i,'€\\s*\\/\\s*(?:jahr|a\\b)')
  if(!values.grund)find('grund',/grundpreis/i,'€\\s*\\/\\s*monat',12)
 }else if(kind==='gas')find('fuel',/jahresverbrauch|gasverbrauch|gesamtverbrauch|verbrauch|erdgas|energiemenge/i,'kwh')
 else if(kind==='oil')find('litres',/heizöl|heizoel|liefermenge|menge|lieferung/i,'l(?:iter)?\\b')
 else if(kind==='cert'){
  find('wohn',/wohnfläche/i,'m[²2]')
  find('baujahr',/baujahr(?: gebäude)?/i,'(?:$|\\s)')
  find('specific',/endenergie(?:bedarf|verbrauch)/i,'kwh\\s*\\/\\s*[(]?m[²2]')
  find('area',/gebäudenutzfläche|nutzfläche/i,'m[²2]')
 }
 return values
}
