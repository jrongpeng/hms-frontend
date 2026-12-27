const fs=require('fs');const path=require('path');
const {parse,compileScript,compileTemplate}=require('@vue/compiler-sfc');
for(const f of ['src/views/system/System.vue','src/utils/guideSlipLayouts.js','src/utils/printEngine.js','src/utils/v2.js']){
  const src=fs.readFileSync(f,'utf8');
  if(f.endsWith('.vue')){
    const {descriptor,errors}=parse(src,{filename:f});
    if(errors.length){console.log('PARSE ERR',f,errors.map(e=>e.message).join(';'));continue;}
    const s=compileScript(descriptor,{id:'x'});
    const t=compileTemplate({source:descriptor.template.content,filename:f,id:'x'});
    console.log(f, t.errors.length? 'TPL ERR '+t.errors.map(String).join(';') : 'OK');
  } else {
    try{ new (require('vm').Script)('(function(){'+src.replace(/^export /gm,'').replace(/^import .*$/gm,'')+'})'); console.log(f,'OK'); }
    catch(e){ console.log(f,'JS ERR',e.message); }
  }
}
