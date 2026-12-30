// Compressed municipal polygons. Only decode rings whose bounding box contains the chosen point.
function operatorMatches(lat,lng){
 if(!Number.isFinite(lat)||!Number.isFinite(lng))return []
 const x=lng*1e5,y=lat*1e5,found=new Set()
 function inside(ring){
  let pos=0,a=0,b=0,hit=false
  function delta(){
   let n=0,shift=0,c
   do{c=ring.charCodeAt(pos++)-63;n|=(c&31)<<shift;shift+=5}while(c>=32)
   return n&1?~(n>>>1):n>>>1
  }
  while(pos<ring.length){
   const first=pos===0,u=a+delta(),v=b+delta()
   if(!first&&(b>y)!==(v>y)&&x<a+(u-a)*(y-b)/(v-b))hit=!hit
   a=u;b=v
  }
  return hit
 }
 for(const [west,south,east,north,ids,rings] of window.gridOperators?.areas||[]){
  if(lng<west||lng>east||lat<south||lat>north)continue
  if(inside(rings[0])&&!rings.slice(1).some(inside))ids.forEach(id=>found.add(gridOperators.names[id][0]))
 }
 return [...found]
}

;(()=>{
 const field=$('#nb'),suggestions=$('#nbSuggestions'),search=$('#nbSearch'),list=$('#nbList')
 const normalize=s=>s.toLowerCase().replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()
 const entries=(window.gridOperators?.names||[]).map(([name,place])=>({name,key:normalize(name+' '+place)})).sort((a,b)=>a.name.localeCompare(b.name,'de'))
 function filter(){
  const parts=normalize(search.value).split(/\s+/)
  const rows=entries.filter(row=>parts.every(word=>row.key.includes(word)))
  list.replaceChildren(new Option(rows.length?rows.length+' Betreiber · bitte wählen':'Keine Treffer · Namen direkt eintragen',''),...rows.map(row=>new Option(row.name,row.name)))
  if(rows.some(row=>row.name===field.value))list.value=field.value
 }
 function choose(name){
  if(!name)return
  field.value=name
  field.dispatchEvent(new Event('input',{bubbles:true}))
  search.value='';filter()
 }
 function refresh(){
  const names=operatorMatches($('#lat').valueAsNumber,$('#lng').valueAsNumber)
  suggestions.replaceChildren()
  $('#nbRegion').textContent=names.length===1?'Vorschlag für deinen Standort':names.length?'Mehrere mögliche Netzbetreiber':'Keine eindeutige Zuordnung. Bitte manuell auswählen.'
  for(const name of names){
   const row=document.createElement('div'),label=document.createElement('strong'),button=document.createElement('button')
   row.className='operatorRow'
   label.textContent=name
   button.type='button';button.className='btn'
   button.disabled=field.value===name
   button.textContent=button.disabled?'Ausgewählt':'Übernehmen'
   button.setAttribute('aria-label',name+' '+button.textContent)
   button.onclick=()=>choose(name)
   row.append(label,button);suggestions.append(row)
  }
  $('#nbH').textContent=field.value?'Aktuelle Auswahl · '+field.value+'. Bitte Pauschale und Arbeitspreis mit dem Preisblatt abgleichen.':'Die Auswahl ist freiwillig. Ohne eigene Angaben gelten Beispielwerte.'
  list.value=entries.some(row=>row.name===field.value)?field.value:''
 }
 search.oninput=filter
 search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(list.options.length===2)choose(list.options[1].value)}}
 list.onchange=()=>choose(list.value)
 field.addEventListener('input',()=>{
  refresh()
  const preset=NETZ14A[field.value]
  if(preset)$('#nbH').textContent='Pauschale aus Vorlage '+preset.j+' übernommen. Bitte beide Preise prüfen.'
  else if(field.value)$('#nbH').textContent='Bisherige Preiswerte bleiben bestehen. Bitte Pauschale und Arbeitspreis selbst anpassen.'
 })
 document.addEventListener('operatorLocation',()=>{search.value='';filter();refresh()})
 filter();refresh()
})()
