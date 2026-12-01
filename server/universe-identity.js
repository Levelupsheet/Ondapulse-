export async function universeAccountForGoogle(idToken, env=process.env, request=fetch) {
  if (!env.SHEET_ID_ONDA_SECRET || !idToken) return null;
  const port=Number(env.UNIVERSE_IDENTITY_PORT||4320);
  if (!Number.isInteger(port)||port<1||port>65535) return null;
  try {
    const result=await request('http://127.0.0.1:'+port+'/internal/v1/identity/google',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(3000),
      headers:{'Content-Type':'application/json','X-Sheet-App':'onda',Authorization:'Bearer '+env.SHEET_ID_ONDA_SECRET},
      body:JSON.stringify({idToken})
    });
    if (!result.ok)return null;
    const {accountId}=await result.json();
    return typeof accountId==='string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(accountId)?accountId:null;
  } catch {return null;}
}
