// AGS keys distinguish municipalities with identical names. Rates are planning scenarios.
const localPrograms={
 '06412000':['Klimabonus Frankfurt','https://frankfurt.de/themen/klima-und-energie/stadtklima/klimabonus','20 % der förderfähigen Kosten für neue Dach-PV und gemeinsam installierte Speicher und Ladeinfrastruktur zur Nutzung des Solarstroms. Beispielannahme für freiwillige Maßnahmen mit vollständig förderfähigen Kosten und zehn Jahren Nutzung. Vor Auftrag den Bescheid abwarten. Bei weiteren Zuschüssen alle Beträge manuell prüfen.'],
 '05314000':['Solares Bonn','https://www.bonn.de/photovoltaik','Mittel für 2026 ausgeschöpft. Kein Zuschuss angesetzt.'],
 '09362000':['Regensburg fördert Photovoltaik','https://www.regensburg.de/sixcms/media.php/RBG_SIXTUS_1A64.a.578.de/r_upload/20260101_Richtlinie_Photovoltaik.pdf','100 €/kWp bis 1.500 €. Fest installierte Dachanlage, eine Maßnahme pro Gebäude. Erst nach schriftlicher Zusage montieren und mindestens fünf Jahre betreiben. Sonderboni separat prüfen.'],
 '11000000':['SolarPLUS S','https://www.ibb-business-team.de/foerderangebote/solarplus/solarplus-s/','Neuer Speicher mit neuer PV ab 2 kWp. 250 € je vollem kWp bis 4.750 €. Vorhaben nach dem 02.01.2026 begonnen und noch nicht abgeschlossen. Zehnjährige Zeitwertersatzgarantie, Rücknahme, Recycling und technische Anforderungen prüfen. Keine automatische Förderung für Nachrüstungen.'],
 '08111000':['Solaroffensive','https://www.stuttgart.de/leben/umwelt/energie/foerderprogramme/solaroffensive','Vor Auftrag beantragen. Für die freiwillige Dach-PV bis 50 % förderfähiger Nebenkosten, maximal 300 €/kWp. Nur enthaltene Kosten wie Gerüst oder Zählerplatz eintragen. Module, Wechselrichter und Montage sind ausgeschlossen. Netzdienlicher Speicher mit neuer PV 100 €/nutzbarer kWh bis 1 kWh/kWp. Annahme Faktor 1, keine weiteren Zuschüsse. Privates Laden ist ausgelaufen.'],
 '05154036':['Stadtwerke Kleve','https://www.stadtwerke-kleve.de/privatkunden/service/elektromobilitaet','Einmalig 200 €, mit CleverStrom 250 €. Privatanschluss im Netzgebiet, angemeldete intelligente 11-kW-Wallbox ab 1.500 € inkl. Installation und Nachweis eines reinen Elektroautos erforderlich.'],
 '08335043':['Stadtwerke Konstanz','https://www.stadtwerke-konstanz.de/parken-laden/aktuelles/ladeinfrastruktur-foerderung/','Einmalig bis 100 € pro Kundennummer. Fester Ladepunkt ab 3 kW. Kauf, Installation, Inbetriebnahme und Antrag im selben Kalenderjahr. Vorgeschriebenen Ökostromtarif und Bindung bis Ende des Folgejahres prüfen.'],
 '05170008':['Stadtwerke Dinslaken','https://www.stadtwerke-dinslaken.de/wp-content/uploads/foerderprogramm_2026_wallbox.pdf','150 € für die Installation einer privaten Wallbox bei Kauf über die Stadtwerke im Jahr 2026. Nur DINStrom+, einmal pro Kunde und maximal 25 Stationen.'],
 '08311000':['Klimafreundlich Wohnen','https://www.freiburg.de/pb/232441.html','Mittel ausgeschöpft. Das Programm bleibt 2027 ausgesetzt.'],
 '09761000':['Solarförderprogramm','https://www.augsburg.de/umwelt-soziales/umwelt/klima-energie/solaroffensive-augsburg/solarfoerderprogramm','Das bisherige Programm endete 2025.'],
 '09162000':['Klimaneutrale Gebäude','https://stadt.muenchen.de/service/info/referat-fur-klima-und-umweltschutz/10338836/','Förderpause und Änderungen für 2027 beachten. Aktuell kein Betrag hinterlegt.']
}
let regionCache,grantArea
function grantMunicipality(lat,lng){
 if(!Number.isFinite(lat)||!Number.isFinite(lng))return null
 if(regionCache?.lat===lat&&regionCache.lng===lng)return regionCache.area
 let area=null
 for(const [w,s,e,n,id,name,state,rings] of window.municipalAreas||[]){
  if(lng<w||lng>e||lat<s||lat>n)continue
  let hit=false
  for(const ring of rings)if(insideGridRing(ring,lng*1e5,lat*1e5))hit=!hit
  if(!hit)continue
  if(area&&area.id!==id){area=null;break}
  area={id,name,state}
 }
 regionCache={lat,lng,area}
 return area
}
function currentArea(){return grantMunicipality($('#lat').valueAsNumber,$('#lng').valueAsNumber)}
function restoreRegion(){grantArea=currentArea()?.id;refreshRegion()}
function regionalFunding(candidate){
 const area=currentArea(),id=area?.id,info=localPrograms[id]
 const city=area?area.name+' ('+area.state+')':'Gemeinde nicht eindeutig erkannt'
 const kw=candidate?.k??nv('kwp'),kwh=candidate?.c??nv('cap'),wall=candidate?.wall??($('#hasWb').checked&&$('#wallStatus').value==='Geplant')
 const cost=[kw*(nv('cPv')+nv('installPV')),kwh*(nv('cBat')+nv('installBat')),wall?nv('priceWall')+nv('installWall'):0]
 const rates=[0,0,0]
 let verify=false
 switch(id){
 case '06412000':
  if(kw>0&&!$('#hasPv').checked){
   let remaining=50000
   cost.forEach((v,i)=>{
    const amount=Math.max(0,Math.min(remaining,Math.round(v*20)/100))
    rates[i]=amount
    remaining-=amount
   })
  }
  break
 case '09362000':rates[0]=Math.min(1500,100*kw);break
 case '11000000':if(kw>=2&&kwh&&!$('#hasPv').checked&&!$('#hasBat').checked)rates[1]=Math.min(19,Math.floor(kw))*250;break
 case '08111000':
  rates[0]=Math.min(30000,Math.max(0,kw-nv('localDuty'))*300,Math.min(nv('localCost'),kw*nv('installPV'))*.5)
  rates[1]=Math.min(kw,kwh)*100
  verify=true;break
 case '05154036':
  if(nv('wbP')===11&&cost[2]>=1500)rates[2]=$('#localClever').checked?250:200
  verify=true;break
 case '08335043':if(nv('wbP')>=3)rates[2]=100
  verify=true;break
 case '05170008':
  if(new Date().toLocaleDateString('de-DE',{timeZone:'Europe/Berlin',year:'numeric'})==='2026')rates[2]=Math.min(nv('installWall'),150)
  verify=true;break
 }
 const possible=rates.map((v,i)=>Math.max(0,Math.round(100*Math.min(cost[i],v))/100))
 const enabled=$('#constructionMode')?.value!=='new'&&$('#localAuto').checked&&(!verify||$('#localApproved').checked&&grantArea===id)
 const applied=possible.map((v,i)=>enabled&&!nv('grant'+i)?v:0)
 const grants=applied.map((v,i)=>nv('grant'+i)||v)
 const total=applied.reduce((a,b)=>a+b,0)
 const pending=verify&&possible.some((v,i)=>v&&!nv('grant'+i))&&!total
 const summary=city+' · '+(info?info[0]+' · Regionale Schätzung in der Summe '+hMoney(total)+'.':'Kein regionaler Zuschuss hinterlegt. Weitere Programme sind möglich.')+(pending?' Voraussetzungen unter Wirtschaft prüfen und bestätigen.':'')
 return {id,city,info,verify,possible,applied,grants,total,summary,pdf:total?'Regionale Schätzung '+area.name+' '+hMoney(total)+'.':''}
}
function refreshRegion(){
 const id=currentArea()?.id
 if(grantArea!==id){
  grantArea=id
  for(const k of ['localApproved','localClever'])$('#'+k).checked=false
  for(const k of ['localCost','localDuty'])$('#'+k).value=0
 }
 const r=regionalFunding()
 $('#grantLocation').textContent=r.city+' · '+(r.info?r.info[0]+' unter Wirtschaft prüfen.':'Kein regionales Programm hinterlegt.')
 $('#localInfo').innerHTML='<b>'+esc(r.city)+'</b>'+(r.info?' · <a target="_blank" rel="noopener" href="'+r.info[1]+'">'+esc(r.info[0])+' ↗</a><p>'+esc(r.info[2])+'</p>':'<p>Kein Programm hinterlegt. Bitte auch bei Gemeinde und Stadtwerken nachfragen.</p>')
 $('#localStuttgart').classList.toggle('hide',id!=='08111000')
 $('#localKleve').classList.toggle('hide',id!=='05154036')
 $('#localConfirm').classList.toggle('hide',!r.verify)
 const offers=r.possible.map((v,i)=>v?['PV','Speicher','Wallbox'][i]+' '+hMoney(v)+(nv('grant'+i)?' (eigener Betrag hat Vorrang)':''):'').filter(Boolean)
 $('#localPreview').textContent=(offers.length?'Möglich · '+offers.join(' · ')+' · ':'')+'Automatisch angesetzt '+hMoney(r.total)
}
document.addEventListener('operatorLocation',refreshRegion)
