const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ts=require(process.env.TYPESCRIPT_PATH || 'typescript');
// Actual Sidebar.tsx is transpiled unchanged. React hooks, UI primitives and
// date formatting are doubles; this is component logic coverage, not DOM acceptance.
function mount(){
 let index=0,randomCalls=0,elapsed=0,tree; const state=[],timers=new Map();
 const jsx=(type,props,key)=>({type,props:props||{},key});
 const react={useState:init=>{const i=index++;if(!(i in state))state[i]=typeof init==='function'?init():init;return[state[i],v=>{state[i]=typeof v==='function'?v(state[i]):v}]},useRef:()=>({current:null}),useEffect:()=>{}};
 const dates={format:d=>d.toISOString(),isToday:d=>d.toDateString()===new Date().toDateString(),isYesterday:()=>false,subDays:(d,n)=>new Date(d.getTime()-n*86400000),formatDistanceToNow:d=>`relative:${d.toISOString()}:${elapsed}`};
 const module={exports:{}};
 const code=ts.transpileModule(fs.readFileSync(path.join(process.env.SOURCE_ROOT||'source','src/components/Sidebar.tsx'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const math=Object.create(Math);math.random=()=>((++randomCalls)%100)/100;
 vm.runInNewContext(code,{exports:module.exports,Math:math,Date,console:{log:()=>{}},setInterval:(f)=>{timers.set(1,f);return 1},clearInterval:id=>timers.delete(id),require:id=>{
  if(id==='react')return react;
  if(id==='react/jsx-runtime')return{jsx,jsxs:jsx,Fragment:'Fragment'};
  if(id==='date-fns')return dates;
  if(id==='@/lib/utils')return{cn:(...v)=>v.filter(Boolean).join(' ')};
  if(id==='@/components/ThemeProvider')return{useTheme:()=>({theme:'dark',setTheme:()=>{}})};
  return new Proxy({},{get:(_,name)=>String(name)});
 }});
 function nodes(node){if(arguments.length===0)node=tree;if(!node||typeof node!=='object')return[];if(Array.isArray(node))return node.flatMap(n=>nodes(n));return[node,...nodes(node.props?.children)]}
 function text(node){if(node==null||typeof node==='boolean')return'';if(Array.isArray(node))return node.map(text).join('');if(typeof node==='object')return text(node.props?.children);return String(node)}
 function render(){index=0;tree=module.exports.Sidebar({});return tree}
 function find(type,label){return nodes().find(n=>n.type===type&&text(n).trim()===label)}
 function click(type,label){const n=find(type,label);assert.ok(n,`missing ${type} ${label}`);n.props.onClick();render()}
 render();click('Button','Activity');
 return{render,nodes,text,find,click,randomCalls:()=>randomCalls,advance:()=>elapsed++};
}
test('activity identities and timestamps remain stable across rerenders',()=>{
 const m=mount();const calls=m.randomCalls();m.render();assert.equal(m.randomCalls(),calls,'rerenders must not regenerate random activity timestamps');
});
test('marking an unread activity updates unread count and unread filter',()=>{
 const m=mount();m.nodes().find(n=>n.type==='Checkbox'&&n.props.id==='unread-only').props.onCheckedChange(true);m.render();
 const count=()=>Number(m.text(m.nodes().find(n=>n.type==='Badge'&&m.text(n).startsWith('Unread:'))).split(':')[1]);
 const before=count();const entry=m.nodes().find(n=>n.type==='div'&&n.props.onClick&&String(n.props.className).includes('relative')&&String(n.props.className).includes('bg-accent/20'));
 assert.ok(entry);const title=m.text(entry);entry.props.onClick();m.render();assert.equal(count(),before-1);assert.equal(m.nodes().filter(n=>n.type==='div'&&n.props.onClick&&m.text(n)===title).length,0);
});
test('filtered list has no load-more button after all matching entries appear',()=>{
 const m=mount();m.nodes().find(n=>n.type==='Select'&&n.props.value==='all').props.onValueChange('dad');m.render();assert.equal(m.find('Button','Load More'),undefined);
});
test('unfiltered pagination still exposes all fixture entries',()=>{
 const m=mount();assert.ok(m.find('Button','Load More'));m.click('Button','Load More');assert.ok(m.find('Button','Load More'));m.click('Button','Load More');assert.equal(m.find('Button','Load More'),undefined);
});
test('grouped view uses the matching count for pagination',()=>{
 const m=mount();m.nodes().find(n=>n.type==='Button'&&n.props.children?.type==='Calendar'&&String(n.props.className).includes('h-7 w-7')).props.onClick();m.render();
 m.nodes().find(n=>n.type==='Select'&&n.props.value==='all').props.onValueChange('dad');m.render();assert.equal(m.find('Button','Load More'),undefined);
});
test('read updates persist across view changes and repeated clicks are idempotent',()=>{
 const m=mount();m.nodes().find(n=>n.type==='Checkbox'&&n.props.id==='unread-only').props.onCheckedChange(true);m.render();
 const unread=()=>Number(m.text(m.nodes().find(n=>n.type==='Badge'&&m.text(n).startsWith('Unread:'))).split(':')[1]);
 const before=unread();const entry=m.nodes().find(n=>n.type==='div'&&n.props.onClick&&String(n.props.className).includes('relative')&&String(n.props.className).includes('bg-accent/20'));
 entry.props.onClick();entry.props.onClick();m.render();assert.equal(unread(),before-1);
 m.click('Button','Status');m.click('Button','Activity');assert.equal(unread(),before-1);
});

test('relative activity time refreshes while stored timestamps stay stable',()=>{
 const m=mount();const times=()=>m.nodes().filter(n=>n.type==='span'&&m.text(n).startsWith('relative:')).map(n=>m.text(n));
 const before=times();assert.ok(before.length);m.advance();m.render();const after=times();assert.equal(after.length,before.length);assert.ok(after.every(t=>t.endsWith(':1')));
});
