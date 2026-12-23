const http=require('http'),fs=require('fs'),crypto=require('crypto'),base=fs.readFileSync(process.argv[2],'utf8');
http.createServer((q,r)=>{let m='V1';try{m=fs.readFileSync('/tmp/bm/mode','utf8').trim()}catch{}
 const b=Buffer.from(base.replace('<title>Battle Monsters','<title>Battle Monsters '+m.replace('cut',''))),et='"'+crypto.createHash('sha1').update(b).digest('hex')+'"';
 const c=q.headers['if-none-match']===et?304:200;fs.appendFileSync('/tmp/bm/hits',m+' '+c+'\n');
 r.writeHead(c,{etag:et});r.end(c===304?undefined:m.startsWith('cut')?b.subarray(0,5e6):b)}).listen(8123,'0.0.0.0')
