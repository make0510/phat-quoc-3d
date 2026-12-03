import 'dotenv/config';
import { startServer } from '../server/app.js';
import { localDatabase } from './database.js';

// The native window owns this process. Keep the same world as the command launcher.
let db: Awaited<ReturnType<typeof localDatabase>> | undefined;
let server: Awaited<ReturnType<typeof startServer>> | undefined;
let stopping: Promise<void> | undefined;
const startup = (async () => {
  if (!process.env.DATABASE_URL) db = await localDatabase();
  server = await startServer({databaseUrl: process.env.DATABASE_URL ?? db!.url,
    port: 5173, host: '127.0.0.1', adminToken: process.env.ADMIN_TOKEN});
  console.log('PHATQUOC_READY http://localhost:5173');
})();
function shutdown(code = 0) {
  return stopping ??= (async () => {
    await startup.catch(() => {});
    try { await server?.close(); }
    finally { await db?.stop(); }
    console.log('PHATQUOC_STOPPED');
    process.exit(code);
  })().catch(error => { console.error('Shutdown failed:', error.message); process.exit(1); });
}
for (const signal of ['SIGINT','SIGTERM','SIGHUP'] as const) process.once(signal, () => { void shutdown(); });
void startup.catch(error => { console.error('Không mở được game:', error.message); void shutdown(1); });
const parent = Number(process.env.PHATQUOC_PARENT_PID);
if (Number.isSafeInteger(parent) && parent > 1) setInterval(() => {
  try { process.kill(parent, 0); } catch { void shutdown(); }
}, 2000).unref();
