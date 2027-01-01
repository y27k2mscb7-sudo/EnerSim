;(()=>{
 const routes={intro:'index.html',ablauf:'index.html#ablauf',faq:'index.html#faq',vorteile:'foerderungen/index.html',sektorenkopplung:'wissen/index.html#sektorenkopplung'}
 const key=location.hash.slice(1)||'intro'
 if(Object.hasOwn(routes,key))location.replace(routes[key])
})()
