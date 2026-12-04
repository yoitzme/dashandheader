const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require(process.env.TYPESCRIPT_PATH || 'typescript');
function mount(opts={}){
 let state,index=0,listeners=new Set(),cleanup;const classes=new Set();
 const media={matches:false,addEventListener:(e,f)=>listeners.add(f),removeEventListener:(e,f)=>listeners.delete(f)};
 const storage={getItem:()=>{if(opts.readFail)throw Error('blocked');return opts.saved||null},setItem:()=>{if(opts.writeFail)throw Error('full')}};
 const react={createElement:(type,props,...children)=>({type,props,children}),createContext:()=>({Provider:'provider'}),useContext:()=>null,useState:init=>{if(index++===0&&state===undefined)state=init();return[state,v=>state=v]},useEffect:f=>{cleanup=f()}};
 const exports={};const code=ts.transpileModule(fs.readFileSync(process.env.THEME_FILE||'source/src/components/ThemeProvider.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText;
 vm.runInNewContext(code,{exports,React:react,localStorage:storage,window:{document:{documentElement:{classList:{remove:(...v)=>v.forEach(x=>classes.delete(x)),add:x=>classes.add(x)}}},matchMedia:()=>media},require:()=>react});
 function render(){index=0;return exports.ThemeProvider({children:null,defaultTheme:'dark'}).props.value;}
 return {render,classes,change:()=>{media.matches=true;listeners.forEach(f=>f())},dispose:()=>cleanup?.(),listeners};
}
test('blocked storage still renders the default theme',()=>assert.equal(mount({readFail:true}).render().theme,'dark'));
test('invalid saved theme is rejected',()=>assert.equal(mount({saved:'bad theme'}).render().theme,'dark'));
test('full storage does not prevent a visible theme change',()=>{const m=mount({writeFail:true});m.render().setTheme('light');assert.equal(m.render().theme,'light');assert.ok(m.classes.has('light'))});
test('system theme follows OS changes and unregisters listener',()=>{const m=mount({saved:'system'});m.render();assert.ok(m.classes.has('light'));m.change();assert.ok(m.classes.has('dark'));m.dispose();assert.equal(m.listeners.size,0)});
