const origins = new Set([
  'https://appassets.androidplatform.net',
  'https://chronograph-history-quiz.gamper947341.chatgpt.site'
]);
const limits = [{seconds:600,count:3},{seconds:3600,count:35}];
const submissions = new Map();
// This random key lives only in the current Worker isolate. Never persist it.
let rateKey;
const deliveryTimeoutMs = 8000;

function respond(status, body, origin) {
  const headers = {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin'};
  if (origins.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
  }
  return new Response(body === null ? null : JSON.stringify(body), {status,headers});
}

async function readJson(request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  try {
    let length = 0;
    let raw = '';
    const decoder = new TextDecoder('utf-8', {fatal:true});
    while (true) {
      const {value,done} = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 4096) {
        await reader.cancel();
        return null;
      }
      raw += decoder.decode(value,{stream:true});
    }
    return JSON.parse(raw + decoder.decode());
  } catch {
    // Includes interrupted bodies, malformed UTF-8 and invalid JSON.
    return null;
  } finally {
    reader.releaseLock();
  }
}

function clean(value,max) {
  return typeof value === 'string' && value.trim().length <= max ? value.trim() : '';
}

async function reserve(request) {
  const ip = request.headers.get('CF-Connecting-IP');
  const now = Math.floor(Date.now()/1000);
  let addressKey;
  if (ip) {
    const key = rateKey || await crypto.subtle.generateKey(
      {name:'HMAC',hash:'SHA-256',length:256},false,['sign']
    );
    // Concurrent first requests must use the same winner.
    rateKey ||= key;
    const bytes = await crypto.subtle.sign('HMAC',rateKey,new TextEncoder().encode(ip));
    addressKey = Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2,'0')).join('');
  }
  for (const [key,bucket] of submissions) {
    if (bucket.ends <= now) submissions.delete(key);
  }
  const buckets = limits.flatMap((rule,index) => {
    const key = index ? 'shared' : addressKey;
    return key ? [{key,rule,entry:submissions.get(key) || {used:0,ends:now+rule.seconds}}] : [];
  });
  if (buckets.some(({rule,entry}) => entry.used >= rule.count)) return false;
  for (const {key,entry} of buckets) submissions.set(key,{...entry,used:entry.used+1});
  return true;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const path = new URL(request.url).pathname;
    if (path === '/health' && request.method === 'GET') {
      return respond(200,{available:true},origin);
    }
    if (path !== '/feedback') return respond(404,{error:'not_found'},origin);
    if (!origins.has(origin)) return respond(403,{error:'origin'},origin);
    if (request.method === 'OPTIONS') return respond(204,null,origin);
    if (request.method !== 'POST') return respond(405,{error:'method'},origin);
    if (!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type') || '')) return respond(415,{error:'content_type'},origin);
    const input = await readJson(request);
    const kind = input?.kind;
    const title = clean(input?.subject,80).replace(/[\r\n\t]+/g,' ');
    const details = clean(input?.details,600);
    const version = clean(input?.version,24);
    if (!['bug','idea'].includes(kind) || !title || !details || !/^(?:веб|\d+\.\d+\.\d+)$/.test(version)) {
      return respond(400,{error:'invalid'},origin);
    }
    const token = env.TELEGRAM_BOT_TOKEN;
    const chat = env.TELEGRAM_FEEDBACK_CHAT_ID;
    if (!/^\d{5,16}:[\w-]{25,80}$/.test(token || '') || !/^-?\d{1,20}$/.test(chat || '')) {
      return respond(503,{error:'unavailable'},origin);
    }
    let timer;
    try {
      if (!await reserve(request)) return respond(429,{error:'rate_limited'},origin);
      const controller = new AbortController();
      // Keep the timeout active while decoding the reply. Never resend on timeout.
      timer = setTimeout(()=>controller.abort(),deliveryTimeoutMs);
      const message = await fetch('https://api.telegram.org/bot'+token+'/sendMessage',{
        method:'POST',
        signal:controller.signal,
        redirect:'manual',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          chat_id:chat,
          text:'Чумной дозор · Хронограф '+version+'\n'+(kind === 'idea' ? 'Предложение: ' : 'Баг: ')+title+'\n\n'+details,
          link_preview_options:{is_disabled:true}
        })
      });
      if (!message.ok) return respond(502,{error:'telegram_rejected',status:message.status},origin);
      const result = await message.json();
      const id = result?.result?.message_id;
      if (result?.ok !== true || !Number.isSafeInteger(id) || id <= 0) return respond(502,{error:'delivery_failed'},origin);
      return respond(201,{number:id},origin);
    } catch {
      return respond(502,{error:'delivery_failed'},origin);
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }
};
