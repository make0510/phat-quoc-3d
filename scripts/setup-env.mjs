import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root=new URL('../',import.meta.url),path=new URL('.env',root);
try {
  const example=await readFile(new URL('.env.example',root),'utf8');
  await writeFile(path,example.replace('LOCAL_DATABASE_PASSWORD=',`LOCAL_DATABASE_PASSWORD=${randomBytes(32).toString('hex')}`),{flag:'wx',mode:0o600});
  console.log('Created private .env with a random local database password.');
} catch(error) {
  if(error.code==='EEXIST')console.log('Existing .env retained without changes.');
  else throw error;
}
