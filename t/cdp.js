// node cdp.js "<js>"  wertet JS in der WebView aus
const {execSync}=require('child_process'),A='adb ';
const s=execSync(A+"shell cat /proc/net/unix").toString().match(/webview_devtools_remote_\d+/g);if(!s){console.log('no webview');process.exit()}
execSync(A+'forward tcp:9333 localabstract:'+s.pop());
(async()=>{const l=await(await fetch('http://127.0.0.1:9333/json')).json(),t=l.find(x=>x.type==='page');const w=new WebSocket(t.webSocketDebuggerUrl);w.onopen=()=>w.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:process.argv[2],awaitPromise:true,returnByValue:true,userGesture:true}}));
w.onmessage=m=>{const r=JSON.parse(m.data);if(r.id===1){console.log(t.url,JSON.stringify(r.result.result.value??r.result));process.exit()}};setTimeout(()=>{console.log('timeout');process.exit()},40000)})();
