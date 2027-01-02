// Run the same energy balance as the detail calculation without accessing the page.
importScripts('simulation.js?v=phase2')
const H=8760
const tot={}
let pk,ev,wp,gridRates,spot2025,inputs,load
const nv=id=>Number(inputs[id])
const $=selector=>({checked:inputs[selector.slice(1)]})
const householdAt=i=>load[i]
onmessage=({data})=>{
 tot.intervals=data.intervals
 ;({pk,ev,wp,gridRates,spot2025,inputs,load}=data)
 postMessage(data.systems.map(system=>sim(system)))
}
