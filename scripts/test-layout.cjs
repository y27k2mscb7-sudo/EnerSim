const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const src=fs.readFileSync(__dirname+'/../js/guide.js','utf8')
const layout=vm.runInNewContext(src.slice(src.indexOf('function moduleLayout'),src.indexOf('function setupRoofTools'))+';moduleLayout')
const roof=[[0,0],[110,0],[110,91],[0,91]]
const a=Math.PI/6,c=Math.cos(a),s=Math.sin(a)
const rotated=roof.map(([x,y])=>[x*c-y*s+80,x*s+y*c+50])
const auto=layout(rotated,10,0,101,null,false)
assert.ok(Math.abs(auto.degrees-30)<1e-6)
assert.equal(auto.rows.length,50)
assert.equal(layout(rotated,10,0,101,0,false).degrees,0)
assert.ok(layout(rotated,10,0,101,0,false).rows.length<50)
assert.equal(layout(rotated,10,0,101,30,true).rows.length,48)
assert.equal(layout(rotated,10,0,10,30,true).rows.length,5)
assert.equal(layout([[0,0],[11,0],[11,18.2],[6,18.2],[6,8],[5,8],[5,18.2],[0,18.2]],10,0,4,0,false).rows.length,0)
console.log('Dachrotation, Querformat, Sperrfläche und Aussparung geprüft')
const {obstacleError,crosses,inPolygon}=vm.runInNewContext(src.slice(src.indexOf('function polygonArea'),src.indexOf('function setupRoofTools'))+';({obstacleError,crosses,inPolygon})')
const windowHole=[[25,25],[31,25],[31,32],[25,32]]
assert.equal(obstacleError(windowHole,roof,[]),'')
assert.ok(obstacleError(windowHole,roof,[windowHole]))
assert.ok(obstacleError(windowHole,roof,[[[21,21],[33,21],[33,35],[21,35]]]))
assert.ok(obstacleError(windowHole,[[0,0],[26,0],[26,26],[0,26]],[]))
const withWindow=layout(roof,10,0,101,null,false,[windowHole])
assert.equal(withWindow.rows.length,49)
const holes=[windowHole,[[52,5],[54,5],[54,87],[52,87]],[[67,60],[88,62],[76,78]]]
const rotate=poly=>poly.map(([x,y])=>[x*c-y*s+80,x*s+y*c+50])
for(const manual of [null,45,-15])for(const landscape of [false,true]){
 const {rows,angle,dx,dy}=layout(rotated,10,25,109,manual,landscape,holes.map(rotate))
 assert.ok(rows.length>10)
 for(const [x,y] of rows){
  const co=Math.cos(angle),si=Math.sin(angle)
  const rect=[[x,y],[x+dx,y],[x+dx,y+dy],[x,y+dy]].map(([u,v])=>[u*co-v*si,u*si+v*co])
  for(const h of holes.map(rotate))assert.ok(!crosses(rect,h)&&!inPolygon(rect,h[0])&&!inPolygon(h,rect[0]))
 }
}
console.log('Sperrflächen, Überlappungen und gedrehte Belegung geprüft')
const optimize=vm.runInNewContext(src.slice(src.indexOf('function moduleLayout'),src.indexOf('function setupRoofTools'))+';optimizeLayout')
const narrow=[[0,0],[91,0],[91,110],[0,110]]
assert.equal(optimize(narrow,10,0,101,[]).rows.length,50)
const best=optimize(rotated,10,0,101,[])
assert.equal(best.rows.length,50)
assert.equal(optimize(roof,10,0,101,[windowHole]).rows.length,49)
assert.equal(optimize([],10,0,80,[]).rows.length,0)
