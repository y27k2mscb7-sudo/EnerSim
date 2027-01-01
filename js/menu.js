;(()=>{
 if(location.protocol==='file:'){
  for(const a of document.querySelectorAll('a[href]')){
   const url=new URL(a.href)
   if(url.protocol==='file:'&&url.pathname.endsWith('/')){
    url.pathname+='index.html'
    a.href=url.href
   }
  }
 }
 const panel=document.getElementById('siteMenu')
 const triggers=document.querySelectorAll('.menuToggle')
 for(const button of triggers)button.onclick=()=>{
  for(const a of panel.querySelectorAll('a')){
   if(a.href===location.href||(a.hash==='#planen'&&document.body.classList.contains('planning')))a.setAttribute('aria-current','page')
   else a.removeAttribute('aria-current')
  }
  panel.showModal()
  panel.scrollTop=0
  button.setAttribute('aria-expanded','true')
 }
 panel.onclose=()=>triggers.forEach(b=>b.setAttribute('aria-expanded','false'))
 panel.onclick=e=>{
  if(e.target.closest('#menuClose,a,button')||e.clientX<panel.getBoundingClientRect().left&&e.target===panel)panel.close()
 }
 const projects=document.getElementById('menuProjects')
 if(projects)projects.onclick=()=>{
  panel.close()
  document.querySelector(document.body.classList.contains('planning')?'main .vaultOpen':'#intro .vaultOpen').click()
 }
 window.addEventListener('hashchange',()=>panel.close())
})()
