import {pathToFileURL} from 'node:url';

export async function discoverModels(provider, key, request=fetch) {
  if (!['openai','gemini'].includes(provider) || typeof key!=='string' || !key.trim()) {
    throw Error('Select openai or gemini and configure its server-side API key');
  }
  const google=provider==='gemini';
  const endpoint=google?'https://generativelanguage.googleapis.com/v1beta/models':'https://api.openai.com/v1/models';
  const headers=google?{'x-goog-api-key':key}:{Authorization:'Bearer '+key};
  const seen=new Set();
  const models=new Map();
  let token='';
  do {
    const url=new URL(endpoint);
    if (google) url.searchParams.set('pageSize','100');
    if (token) url.searchParams.set('pageToken',token);
    const response=await request(url,{headers,redirect:'error',signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw Error(provider+' model discovery HTTP '+response.status);
    const page=await response.json();
    const records=google?page.models:page.data;
    if (!Array.isArray(records)) throw Error('Invalid model catalog');
    for (const entry of records) {
      const id=google?entry.name?.replace(/^models\//,''):entry.id;
      if (typeof id!=='string' || !id.length) throw Error('Missing model ID');
      models.set(id,{id,provider,inputTokenLimit:entry.inputTokenLimit??null,
        outputTokenLimit:entry.outputTokenLimit??null,methods:entry.supportedGenerationMethods??[]});
    }
    token=google?page.nextPageToken:'';
    if(token && (typeof token!=='string'||seen.has(token)||seen.size>=49)) throw Error('Invalid model pagination');
    if(token)seen.add(token);
  } while(token);
  return [...models.values()].sort((a,b)=>a.id.localeCompare(b.id));
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const provider=process.argv[2];
  try {
    const rows=await discoverModels(provider,provider==='gemini'?process.env.GEMINI_API_KEY:process.env.OPENAI_API_KEY);
    console.log(JSON.stringify({provider,observedAt:new Date().toISOString(),models:rows},null,2));
  } catch(error){console.error(error.message);process.exitCode=1;}
}
