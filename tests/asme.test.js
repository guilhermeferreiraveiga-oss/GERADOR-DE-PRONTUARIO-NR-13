// Testes do módulo de cálculo ASME embutido em index.html.  Executar: node tests/asme.test.js
const fs=require('fs'),path=require('path'),assert=require('assert');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const src=html.match(/<script id="asme">([\s\S]*?)<\/script>/)[1];
const m={exports:{}};new Function('module',src)(m);const A=m.exports;
const near=(a,b,tol,msg)=>assert.ok(Math.abs(a-b)<=tol,`${msg}: ${a} ≠ ${b}`);
let ok=0;const t=(nome,fn)=>{fn();ok++;console.log('✓',nome)};
const psi=6.894757e-3,inch=25.4; // conversões para usar exemplo em unidades US

// Exemplo didático (UG-27): S=15 800 psi, E=0,85, R=30 in, t=0,625 in → P = 15800·0,85·0,625/(30+0,375) = 276,3 psi;
// e para P=250 psi → t = 250·30/(15800·0,85 − 150) = 0,5648 in.
t('UG-27(c)(1) PMTA confere com exemplo publicado',()=>{
  const r=A.calc({tipo:'vIII_cil',S:15800*psi,E:0.85,E2:1,dim:60*inch,t:0.625*inch,CA:0},NaN);
  assert.deepStrictEqual(r.erros,[]);near(r.pcalc/psi,276.34,0.05,'P circ');
});
t('UG-27(c)(1) espessura requerida confere com exemplo publicado',()=>{
  const r=A.calc({tipo:'vIII_cil',S:15800*psi,E:0.85,E2:1,dim:60*inch,t:0.625*inch,CA:0},250*psi);
  near(r.treq/inch,0.5648,0.0005,'t req');assert.strictEqual(r.atende,true);
});
// Ida e volta: t requerida em P deve produzir PMTA = P (consistência algébrica de cada par de fórmulas)
const base={S:138,E:1,E2:1,CA:0,y:0.4,C:0,e:0,knuckle:true};
for(const [tipo,dim] of [['vIII_eli',1200],['vIII_tori',1200],['vIII_hemi',1200],['I_casco',1500],['I_tubo',63.5]]){
  t(`ida e volta ${tipo}`,()=>{
    const P=1.2,r1=A.calc({...base,tipo,dim,t:50},P);assert.deepStrictEqual(r1.erros,[]);
    const r2=A.calc({...base,tipo,dim,t:r1.treq},NaN);assert.deepStrictEqual(r2.erros,[]);near(r2.pcalc,P,1e-9,'P');
  });
}
t('cilindro: a governante é a menor PMTA entre circ. e long.',()=>{
  const r=A.calc({...base,tipo:'vIII_cil',dim:1000,t:10,E:0.7,E2:0.35},NaN);
  const R=500,Pc=138*0.7*10/(R+6),Pl=2*138*0.35*10/(R-4);near(r.pcalc,Math.min(Pc,Pl),1e-12,'min');
});
t('corrosão: desconta da espessura e aumenta o raio',()=>{
  const r=A.calc({...base,tipo:'vIII_cil',dim:1000,t:12,CA:2},NaN);near(r.pcalc,138*10/(502+6),1e-12,'P');
});
t('carga estática reduz a PMTA',()=>{
  const r=A.calc({...base,tipo:'vIII_eli',dim:1000,t:10,head:0.05},NaN);near(r.pmta,r.pcalc-0.05,1e-12,'head');
});
t('limites: tubo > 125 mm é recusado (PG-27.2.1)',()=>{assert.ok(A.calc({...base,tipo:'I_tubo',dim:150,t:5},NaN).erros.length)});
t('limites: toriesférico sem confirmar geometria é recusado',()=>{assert.ok(A.calc({...base,tipo:'vIII_tori',dim:1000,t:10,knuckle:false},NaN).erros.length)});
t('limites: casco espesso (t > R/2) é recusado',()=>{assert.ok(A.calc({...base,tipo:'vIII_cil',dim:100,t:30},NaN).erros.length)});
t('entradas inválidas são recusadas',()=>{for(const c of [{S:0},{E:1.2},{t:1,CA:2},{dim:-1}])assert.ok(A.calc({...base,tipo:'vIII_cil',dim:1000,t:10,...c},NaN).erros.length)});
console.log(`\n${ok} testes aprovados`);
