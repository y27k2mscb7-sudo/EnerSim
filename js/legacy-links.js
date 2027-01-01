;(()=>{
 const id=location.hash.slice(1)
 const routes={schnellcheck:'schnellcheck/index.html',datenimport:'verbrauchsanalyse/index.html',angebote:'angebotspruefung/index.html',vorteile:'foerderungen/index.html',sektorenkopplung:'wissen/index.html#sektorenkopplung',projekte:'projekte/index.html'}
 if(Object.hasOwn(routes,id))location.replace(routes[id])
 else if(['planen','standort','gebaeude','strom','pv','speicher','wp','wb','netz','tarife','wirt','hems','ergebnis'].includes(id))location.replace('rechner/index.html'+location.search+location.hash)
})()
