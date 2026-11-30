// Prefer a project venv; use the installed Codex runtime on this local Mac.
import {existsSync} from 'node:fs';
import {homedir} from 'node:os';
import {spawn,spawnSync} from 'node:child_process';
const options=[process.env.FIRST_EXERCISE_PYTHON,'.venv/bin/python3',`${homedir()}/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3`,'python3'].filter(Boolean);
const python=options.find(p=>(!p.includes('/')||existsSync(p))&&spawnSync(p,['-c','import lxml'],{stdio:'ignore'}).status===0);
if(!python){console.error('Python + lxml이 필요합니다: python3 -m venv .venv && .venv/bin/pip install -r requirements.txt');process.exit(1);}
const child=spawn(python,process.argv.slice(2),{stdio:'inherit'});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal));
child.on('exit',code=>process.exit(code??1));
