import 'dotenv/config';
import { startServer } from './app.js';
const databaseUrl=process.env.DATABASE_URL;
if(!databaseUrl) throw new Error('Thiếu DATABASE_URL. Dùng npm run dev để khởi động PostgreSQL cục bộ.');
const server=await startServer({databaseUrl,port:Number(process.env.PORT??2567),host:process.env.HOST??'127.0.0.1',adminToken:process.env.ADMIN_TOKEN});
console.log(`Phật Quốc 3D · http://${process.env.HOST??'127.0.0.1'}:${process.env.PORT??2567} · PostgreSQL ready`);
for(const signal of ['SIGINT','SIGTERM'] as const) process.once(signal,()=>{void server.close().then(()=>process.exit(0));});
