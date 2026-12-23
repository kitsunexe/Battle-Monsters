const {execSync}=require('child_process');const die=m=>{console.log(m);process.exit()};
process.on('uncaughtException',e=>die('ERR '+e.message));process.on('unhandledRejection',e=>die('ERR '+e.message));
setTimeout(()=>die('timeout'),15000);
let pid='';try{pid=execSync('adb shell pidof io.github.kitsunexe.battlemonsters').toString().trim()}catch{die('kein Prozess')}
execSync('adb forward tcp:9333 localabstract:webview_devtools_remote_'+pid);
(async()=>{const l=await(await fetch('http://127.0.0.1:9333/json')).json(),t=l.find(x=>x.type==='page');if(!t)die('keine Seite');const w=new WebSocket(t.webSocketDebuggerUrl);w.onopen=()=>w.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:process.argv[2],awaitPromise:true,returnByValue:true,userGesture:true}}));
w.onmessage=m=>{const r=JSON.parse(m.data);if(r.id===1)die(r.error?'ERR '+r.error.message:JSON.stringify(r.result.result.value??r.result))}})();
