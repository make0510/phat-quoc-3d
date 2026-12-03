import 'dotenv/config';
const [command,id,...reason]=process.argv.slice(2);
const token=process.env.ADMIN_TOKEN;
if(!token) throw new Error('Cần đặt ADMIN_TOKEN trong .env hoặc môi trường shell.');
const base=`http://127.0.0.1:${process.env.PORT??2567}/api/admin`;
if(!['history','undo','workshop-history','workshop-undo','projects','approve'].includes(command)) throw new Error('Dùng: npm run admin -- history [before-ISO] | undo <placement-id> <lý do> | projects | approve <project-id>');
const action=command.replace('workshop-',''),route=command.startsWith('workshop-')?'workshop/':'';
const endpoint=command==='approve'?'projects/approve':route+action;
const response=await fetch(`${base}/${endpoint}${action==='history'&&id?`?before=${encodeURIComponent(id)}`:''}`,{
  method:action==='undo'||command==='approve'?'POST':'GET',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
  body:command==='approve'?JSON.stringify({project:id}):action==='undo'?JSON.stringify({placementId:id,reason:reason.join(' ')}):undefined,
});
const result=await response.json();console.log(JSON.stringify(result,null,2));if(!response.ok)process.exitCode=1;
