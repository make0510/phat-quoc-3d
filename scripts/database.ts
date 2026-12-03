import 'dotenv/config';
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import { mkdir, chmod } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import pg from 'pg';
// This launcher owns ordered shutdown: game connections first, PostgreSQL last.
// Disable only the package's signal hooks (not its exit/crash cleanup).
const packageRequire=createRequire(import.meta.resolve('embedded-postgres'));
const exitHook=packageRequire('async-exit-hook') as {unhookEvent:(event:string)=>void};
for(const signal of ['SIGINT','SIGTERM','SIGHUP'])exitHook.unhookEvent(signal);
export async function localDatabase(directory='.data/postgres',port=Number(process.env.LOCAL_DATABASE_PORT??55432)) {
  const databaseDir=resolve(directory);await mkdir(databaseDir,{recursive:true});
  const password=process.env.LOCAL_DATABASE_PASSWORD;
  if(!password)throw new Error('Run pnpm run setup to create a private .env before starting PostgreSQL.');
  const db=new EmbeddedPostgres({databaseDir,port,user:'phatquoc',password,persistent:true,
    authMethod:'scram-sha-256',initdbFlags:['--locale=C','--encoding=UTF8'],
    postgresFlags:['-h','127.0.0.1','-k',databaseDir],
    onLog:()=>{},onError:(msg)=>{if(String(msg).includes('FATAL')||String(msg).includes('ERROR'))console.error(String(msg));},
  });
  if(!existsSync(resolve(databaseDir,'PG_VERSION'))) await db.initialise();
  // Keep PostgreSQL outside the foreground process group: terminal Ctrl+C must
  // first drain game transactions, then stop the database, not signal both at once.
  const platform=process.platform==='win32'?'windows':process.platform;
  const binaries=await import(pathToFileURL(packageRequire.resolve(`@embedded-postgres/${platform}-${process.arch}`)).href) as {postgres:string};
  await chmod(binaries.postgres,0o755);
  const child=spawn(binaries.postgres,['-D',databaseDir,'-p',String(port),'-h','127.0.0.1','-k',''],{
    detached:process.platform!=='win32',env:{...process.env,LC_MESSAGES:'C'},stdio:['ignore','ignore','pipe'],
  });
  const emergencyStop=()=>{if(child.exitCode===null)child.kill('SIGTERM');};
  process.once('exit',emergencyStop);
  await new Promise<void>((done,fail)=>{
    let log='';const timer=setTimeout(()=>{emergencyStop();fail(new Error(`PostgreSQL startup timed out: ${log}`));},15000);
    child.stderr.on('data',chunk=>{log=(log+String(chunk)).slice(-2000);if(log.includes('database system is ready to accept connections')){clearTimeout(timer);done();}});
    child.once('error',e=>{clearTimeout(timer);fail(e);});child.once('exit',code=>{clearTimeout(timer);fail(new Error(`PostgreSQL exited (${code}): ${log}`));});
  });
  const stop=async()=>{
    process.removeListener('exit',emergencyStop);
    if(child.exitCode!==null||child.signalCode!==null)return;
    await new Promise<void>(done=>{child.once('exit',()=>done());child.kill('SIGINT');});
  };
  const client=new pg.Client({host:'127.0.0.1',port,user:'phatquoc',password,database:'postgres'});await client.connect();
  const exists=await client.query("SELECT 1 FROM pg_database WHERE datname='phatquoc'");
  if(!exists.rowCount) await client.query('CREATE DATABASE phatquoc');await client.end();
  return {url:`postgres://phatquoc:${encodeURIComponent(password)}@127.0.0.1:${port}/phatquoc`,stop};
}
