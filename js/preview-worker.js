// Run the same hourly energy balance as the detail calculation without accessing the page.
importScripts('simulation.js')
const H=8760
let pk,ev,wp,gridRates,spot2025,inputs,load
const nv=id=>Number(inputs[id])
const $=selector=>({checked:inputs[selector.slice(1)]})
const householdAt=i=>load[i]
onmessage=({data})=>{
 ;({pk,ev,wp,gridRates,spot2025,inputs,load}=data)
 postMessage(data.systems.map(system=>sim(system)))
}
