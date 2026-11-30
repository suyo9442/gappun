import {defineConfig} from 'vitest/config';
import react from '@vitejs/plugin-react';
import {readFileSync} from 'node:fs';
export default defineConfig({base:'./',
 plugins:[react(),{name:'third-party-notices',generateBundle(){this.emitFile({type:'asset',fileName:'THIRD_PARTY_NOTICES.txt',source:readFileSync(new URL('./THIRD_PARTY_NOTICES.txt',import.meta.url),'utf8')});}}], publicDir:false,
 server:{host:'127.0.0.1',port:4173,strictPort:true,proxy:{'/data.json':'http://127.0.0.1:4174','/policies.json':'http://127.0.0.1:4174','/guidance.json':'http://127.0.0.1:4174','/api/':'http://127.0.0.1:4174'}},
 build:{outDir:'web-dist',emptyOutDir:true},
 test:{include:['tests/react/**/*.test.ts'],environment:'node'},
});
