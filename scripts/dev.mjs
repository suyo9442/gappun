import {spawn} from 'node:child_process';
// Python remains the only process that can read the service key or collect external data.
const backend=spawn(process.execPath,['scripts/python.mjs','scripts/serve.py','--port','4174'],{stdio:'inherit'});
let frontend,closing=false;
const stop=(code=0)=>{if(closing)return;closing=true;frontend?.kill('SIGTERM');backend.kill('SIGTERM');setTimeout(()=>process.exit(code),500).unref();};
backend.on('exit',code=>stop(code||0));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>stop());
for(let attempt=0;attempt<50;attempt++){
 try{const r=await fetch('http://127.0.0.1:4174/api/refresh-status',{signal:AbortSignal.timeout(1000)});if(r.ok)break;}catch{}
 if(attempt===49){console.error('Python 데이터 서버가 시작되지 않았습니다.');stop(1);}
 await new Promise(resolve=>setTimeout(resolve,200));
}
if(!closing){frontend=spawn(process.execPath,['node_modules/vite/bin/vite.js'],{stdio:'inherit'});frontend.on('exit',code=>stop(code||0));}
