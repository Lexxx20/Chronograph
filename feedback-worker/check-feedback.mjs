// Local simulations only. All outgoing HTTP is intercepted in this process.
import assert from 'node:assert/strict';
import test from 'node:test';
import worker from './worker.mjs';

const env={TELEGRAM_BOT_TOKEN:'00000:'+'mock'.repeat(8),TELEGRAM_FEEDBACK_CHAT_ID:'0'};
const good=JSON.stringify({
  kind:'bug',subject:'Проверка',details:'Окно не открывается',version:'1.2.52',
  profile:'do-not-forward',email:'person@example.invalid'
});
const submit=(ip,body=good)=>worker.fetch(new Request('https://example.invalid/feedback',{
  method:'POST',headers:{Origin:'https://appassets.androidplatform.net',
    'CF-Connecting-IP':ip,'Content-Type':'application/json','User-Agent':'private-agent'},
  body,duplex:'half'
}),env);

const responses=[];
globalThis.fetch=async (url,options)=>{
  responses.push({url,options});
  return Response.json({ok:true,result:{message_id:123}});
};

test('Handles an interrupted request and invalid UTF-8 before delivery',async()=>{
  const broken=new ReadableStream({start(c){c.error(Error('disconnected'));}});
  assert.equal((await submit('192.0.2.1',broken)).status,400);
  const bytes=new TextEncoder().encode(good);
  bytes[bytes.indexOf(208)]=255;
  assert.equal((await submit('192.0.2.1',bytes)).status,400);
  assert.equal(responses.length,0);
});

test('Concurrent requests use one quota and forward only reviewed fields',async()=>{
  const replies=await Promise.all(Array.from({length:4},()=>submit('192.0.2.2')));
  assert.deepEqual(replies.map(r=>r.status).sort(),[201,201,201,429]);
  assert.equal(responses.length,3);
  for(const {options} of responses){
    assert.equal(options.redirect,'manual');
    assert.deepEqual(options.headers,{'Content-Type':'application/json'});
    assert.deepEqual(JSON.parse(options.body),{
      chat_id:'0',text:'Чумной дозор · Хронограф 1.2.52\nБаг: Проверка\n\nОкно не открывается',
      link_preview_options:{is_disabled:true}
    });
  }
  assert.equal((await submit('192.0.2.3')).status,201);
});

test('Timeout covers both sending and reading the response, without retry',async t=>{
  let timers=0;
  t.mock.method(globalThis,'setTimeout',(fn,ms)=>{
    assert.equal(ms,8000);
    timers++;
    queueMicrotask(fn);
    return 17;
  });
  const clear=t.mock.method(globalThis,'clearTimeout',()=>{});
  let attempts=0;
  t.mock.method(globalThis,'fetch',async (_url,{signal})=>{
    attempts++;
    const stalled=new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('timeout')),{once:true}));
    return attempts===1?stalled:{ok:true,json:()=>stalled};
  });
  for(let n=0;n<2;n++){
    const reply=await submit('192.0.2.4');
    assert.equal(reply.status,502);
    assert.deepEqual(await reply.json(),{error:'delivery_failed'});
  }
  assert.equal(attempts,2);
  assert.equal(timers,2);
  assert.equal(clear.mock.callCount(),2);
});

test('A rejected upstream response never echoes submitted text',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response(good,{status:503}));
  const reply=await submit('192.0.2.5');
  assert.equal(reply.status,502);
  assert.deepEqual(await reply.json(),{error:'telegram_rejected',status:503});
});

test('Only explicit confirmation with a usable message number counts as delivery',async t=>{
  const fixtures=[
    new Response('not JSON'),
    Response.json(null),
    Response.json({ok:'false',result:{message_id:123}}),
    ...[undefined,0,-1,'123',1.5,Number.MAX_SAFE_INTEGER+1].map(message_id=>
      Response.json({ok:true,result:{message_id}}))
  ];
  const transport=t.mock.method(globalThis,'fetch',async()=>fixtures.shift());
  const count=fixtures.length;
  for(let i=0;i<count;i++){
    const reply=await submit('192.0.2.'+(10+i));
    assert.equal(reply.status,502);
    assert.deepEqual(await reply.json(),{error:'delivery_failed'});
  }
  assert.equal(transport.mock.callCount(),count);
});

test('A UTF-8 character may span chunks, the size limit still counts bytes',async t=>{
  const bytes=new TextEncoder().encode(good);
  const split=bytes.indexOf(208)+1;
  function chunked(extra){
    return new ReadableStream({start(c){
      c.enqueue(bytes.slice(0,split));
      c.enqueue(bytes.slice(split));
      c.enqueue(new Uint8Array(extra).fill(32));
      c.close();
    }});
  }
  const transport=t.mock.method(globalThis,'fetch',async()=>Response.json({ok:true,result:{message_id:13}}));
  assert.equal((await submit('192.0.2.30',chunked(4096-bytes.length))).status,201);
  assert.equal((await submit('192.0.2.30',chunked(4097-bytes.length))).status,400);
  assert.equal(transport.mock.callCount(),1);
});

test('The address quota expires and rejected requests do not extend it',async t=>{
  const now=Date.now();
  let elapsed=0;
  t.mock.method(Date,'now',()=>now+elapsed);
  const transport=t.mock.method(globalThis,'fetch',async()=>Response.json({ok:true,result:{message_id:15}}));
  const send=()=>submit('192.0.2.31');
  for(let i=0;i<3;i++)assert.equal((await send()).status,201);
  elapsed=599000;
  assert.equal((await send()).status,429);
  elapsed=600000;
  assert.equal((await send()).status,201);
  assert.equal(transport.mock.callCount(),4);
});
