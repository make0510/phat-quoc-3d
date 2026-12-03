import { readdir, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
const files=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
const blocked=/(^|\/)(node_modules|dist|outputs|\.data|\.local-backups|\.publication|\.security-review|__pycache__|screenshots)(\/|$)|(^|\/)\.env(?!\.example$)|portrait-surface\.json|face-captures\.json|portrait-(an-lac|front|neck)\.|expression-(faces|mouths)\.|scripts\/portrait\/|\.(pem|key|p12|pfx|pyc|sqlite|dump|tar|zip)$/i;
const findings=files.filter(p=>blocked.test(p));
const secret=/(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[0-9A-Z]{16}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/;
for(const path of files){const b=await readFile(path);if(!b.includes(0)&&secret.test(b.toString()))findings.push(path+' (possible credential)');}
if(findings.length){console.error('Public-file check failed:',findings);process.exitCode=1;}else console.log(`Public-file check passed: ${files.length} tracked files.`);
