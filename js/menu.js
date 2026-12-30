;(()=>{
 const panel=document.getElementById('siteMenu')
 const triggers=document.querySelectorAll('.menuToggle')
 for(const button of triggers)button.onclick=()=>{
  const current=location.hash||'#intro'
  for(const a of panel.querySelectorAll('a')){
   if(a.hash===current||(a.hash==='#planen'&&document.body.classList.contains('planning')))a.setAttribute('aria-current','page')
   else a.removeAttribute('aria-current')
  }
  panel.showModal()
  panel.scrollTop=0
  button.setAttribute('aria-expanded','true')
 }
 panel.onclose=()=>triggers.forEach(b=>b.setAttribute('aria-expanded','false'))
 panel.onclick=e=>{
  if(e.target.closest('#menuClose')||e.clientX<panel.getBoundingClientRect().left&&e.target===panel)panel.close()
  const link=e.target.closest('a')
  if(link){
   panel.close()
   if(location.hash===link.hash)showEnerSim()
  }
 }
 document.getElementById('menuProjects').onclick=()=>{
  panel.close()
  document.querySelector(document.body.classList.contains('planning')?'main .vaultOpen':'#intro .vaultOpen').click()
 }
 window.addEventListener('hashchange',()=>panel.close())
})()
