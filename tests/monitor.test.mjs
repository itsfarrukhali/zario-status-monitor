import test from 'node:test';
import assert from 'node:assert/strict';
import { probe, updateIncident } from '../monitor.mjs';
test('probes both endpoints and requires dependency readiness',async()=>{
 const results=await probe(async(url)=> url.includes('/api/ready')?new Response(JSON.stringify({success:true,data:{status:'ready',checks:{mongo:'connected',redis:'connected'}}}),{status:200}):new Response('login',{status:200}));
 assert.equal(results.every(item=>item.healthy),true);
});
test('retries a cold/network failure without echoing the exception',async()=>{
 let calls=0;
 const results=await probe(async()=>{calls++;throw new Error('private token value');});
 assert.equal(calls,4); assert.equal(results.every(item=>!item.healthy),true);assert.doesNotMatch(JSON.stringify(results),/private token/);
});
test('opens one incident and does not spam duplicates',async()=>{
 const issues=[];let writes=0;
 const api=async(path,opts)=>{if(!opts)return issues;writes++;const issue={...opts.body,number:1,user:{login:'github-actions[bot]'}};issues.push(issue);return issue;};
 const options={api,repo:'owner/repo',failed:[{name:'API',reason:'timeout'}]};
 assert.equal((await updateIncident(options)).action,'incident_opened');
 assert.equal((await updateIncident(options)).action,'incident_already_open'); assert.equal(writes,1);
});
test('closes the existing incident after recovery',async()=>{
 let update;
 const api=async(path,opts)=>{if(!opts)return [{number:9,user:{login:'github-actions[bot]'},title:'[Zario] Staging availability incident',body:'<!-- zario-availability -->'}];update=opts.body;return {};};
 assert.equal((await updateIncident({api,repo:'owner/repo',failed:[]})).action,'incident_closed');assert.equal(update.state,'closed');
});
test('synthetic recovery never closes a real incident',async()=>{
 const api=async(path,opts)=>{assert.equal(opts,undefined);return [{number:9,user:{login:'github-actions[bot]'},title:'[Zario] Staging availability incident',body:'<!-- zario-availability -->'}];};
 assert.equal((await updateIncident({api,repo:'owner/repo',failed:[],drill:true})).action,'healthy');
});

test('does not let an unrelated public issue suppress a bot incident',async()=>{
 let created=false;
 const api=async(path,options)=>{if(!options)return [{number:7,user:{login:'untrusted-user'},title:'[Zario] Staging availability incident',body:'<!-- zario-availability -->'}];created=true;return {number:8};};
 assert.equal((await updateIncident({api,repo:'owner/repo',failed:[{name:'API',reason:'timeout'}]})).action,'incident_opened');assert.equal(created,true);
});
