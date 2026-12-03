import { localDatabase } from './database.js';
const db=await localDatabase();console.log('PostgreSQL ready at 127.0.0.1:55432 · data in .data/postgres');
for(const signal of ['SIGINT','SIGTERM','SIGHUP'] as const) process.once(signal,()=>{void db.stop().then(()=>process.exit(0));});
setInterval(()=>{},60_000);
