import { createLib } from './lib.mjs';
import { MM_SHEET_HTML } from './mm-sheet-template.mjs';

export async function handleSheet(request, env) {
  const { getAuth, selectRows, text } = createLib(env);
  if (request.method !== 'GET') return text('Method not allowed', 405);
  try {
    const auth = await getAuth(request);
    if (!auth || auth.role !== 'member' || auth.member.status !== 'active') {
      return text('প্রথমে Member Login করুন।', 401);
    }
    if (new Date(auth.member.expires_at).getTime() <= Date.now()) {
      return text('আপনার ৩০ দিনের Access মেয়াদ শেষ হয়েছে। Member Account-এ ফিরে যান।', 403);
    }
    const rows = await selectRows('mm_states', {
      select: 'state', member_id: `eq.${auth.member_id}`, limit: '1'
    });
    const safeState = JSON.stringify(rows[0]?.state || null)
      .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
    const bridge = `<script>
(function(){
  'use strict';
  const KEY='trader_milon_money_sheet_v2';
  const saved=${safeState};
  try { if(saved && typeof saved==='object') localStorage.setItem(KEY, JSON.stringify(saved)); } catch(e) {}
  const nativeSet=Storage.prototype.setItem;
  let syncTimer=null;
  Storage.prototype.setItem=function(key,value){
    nativeSet.call(this,key,value);
    if(key===KEY){
      clearTimeout(syncTimer);
      syncTimer=setTimeout(function(){
        let parsed; try { parsed=JSON.parse(value); } catch(e) { return; }
        fetch('/api',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'save_mm_state',state:parsed})}).catch(function(){});
      },500);
    }
  };
})();
</script>`;
    const html = MM_SHEET_HTML.replace('</head>', `${bridge}\n</head>`);
    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate, private',
        'Pragma': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'"
      }
    });
  } catch (error) {
    console.error('Sheet Worker error:', error.message);
    return text('Sheet server-এ সমস্যা হয়েছে। পরে চেষ্টা করুন।', 503);
  }
}
