export const URL='https://qhmijfssakqkozazbpjm.supabase.co';
export const KEY='sb_publishable_C_urmx1dMBsr41Jsq38V9w_G7-neGdX';
export async function rpc(name,args={},jwt){const r=await fetch(`${URL}/rest/v1/rpc/${name}`,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json',...(jwt?{Authorization:`Bearer ${jwt}`}:{})},body:JSON.stringify(args)});const d=await r.json();if(!r.ok||d?.success===false)throw Error(d?.message||'Request failed');return d;}
