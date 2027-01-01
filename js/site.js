;(()=>{
 const hero=document.querySelector('.hero')
 if(hero){
  const observer=new IntersectionObserver(([e])=>hero.classList.toggle('rest',!e.isIntersecting))
  observer.observe(hero)
 }
 const example=document.querySelector('#sample')
 if(!example)return
 const frame=example.querySelector('iframe'),status=example.querySelector('[role=status]')
 const labels={
  sommer:'Juni · Sieh dir mittags den PV-Überschuss an und vergleiche ihn mit dem Bedarf am Abend.',
  winter:'Januar · Beobachte die elektrische Leistung der Wärmepumpe an einem Wintertag.',
  tarif:'Mai · Vergleiche unter dem Haus den dynamischen Strompreis mit den Ladezeiten.',
  auto:'Das Auto versorgt das Haus. Mit „Auto → Haus“ springst du zur nächsten Rückspeisung.'
 }
 function demo(key){
  status.textContent='Beispiel wird geladen …'
  example.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.demo===key)))
  frame.hidden=false
  frame.src=document.body.dataset.root+'rechner/index.html?demo='+key+'#ergebnis'
 }
 example.querySelectorAll('button').forEach(button=>button.onclick=()=>demo(button.dataset.demo))
 window.addEventListener('message',e=>{
  if(e.source!==frame.contentWindow||e.origin!==location.origin||!Number.isFinite(e.data?.houseHeight))return
  frame.style.height=Math.min(4500,Math.max(500,e.data.houseHeight))+'px'
  status.textContent=labels[example.querySelector('[aria-pressed=true]').dataset.demo]
 })
 if(example.dataset.start)demo('sommer')
})()
