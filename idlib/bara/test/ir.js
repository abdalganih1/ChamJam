const C=require('./load')(); const ids=process.argv.slice(2);
for (const id of ids) { const Lv=C.L.find(l=>l.id===id); const w0=new C.CarWorld(Lv,{speed:128,tb:['F','F','F','F']});
 for (const sp of [96,128,191,255]) for (const tb of [['F','l','r','F'],['F','L','R','F'],['M','L','R','F'],['M','l','r','F']]) { const w=new C.CarWorld(Object.assign({},Lv,{tlim:200}),{speed:sp,tb}); w.run(); let n=0; while(w.state==='run'&&n<60*200){w.step(1/60);n++;} console.log(id,'len',Math.round(w0.tlen),sp,tb.join(''),w.state,w.t.toFixed(1),w.msg.slice(0,20)); } }
