function updatePayback(){
 const get=id=>document.getElementById(id);
 const money=n=>n.toLocaleString('de-DE')+' €';
 const alt=+get('altPrice').value, base=+get('yearSave').value, net=+get('netPart').value;
 const gain=base+net;
 const years=n=>(n/gain).toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1});
 get('altVal').textContent=money(alt);
 get('saveVal').textContent=money(base);
 get('netVal').textContent=money(net);
 get('payback').textContent=gain?'Mit Zuschuss nach '+years(19000-alt)+' Jahren statt nach '+years(25000-alt)+' Jahren':'Ohne jährliche Ersparnis amortisieren sich die Mehrkosten nicht.';
 get('fundDetail').textContent='Der Zuschuss von 6.000 € senkt die Mehrkosten von '+money(25000-alt)+' auf '+money(19000-alt)+'. Du sparst im Beispiel insgesamt '+money(gain)+' pro Jahr.';
}
document.querySelectorAll('#intro .example input').forEach(el=>el.addEventListener('input',updatePayback));
updatePayback();
