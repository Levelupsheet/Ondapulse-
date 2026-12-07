// Return only bounded provider codes and stage names, never credentials, URLs, raw response bodies or stack traces.
const safeCode=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,79}$/.test(x)?x:null;
export class SandboxDiagnostic extends Error{
 constructor(stage,http=null,code=null,issue=null){super('Sandbox operation failed');this.stage=stage;this.http=http;this.code=safeCode(code);this.issue=safeCode(issue);}
}
export async function providerFailure(stage,r){
 let d={};try{d=await r.json();}catch{}
 return new SandboxDiagnostic(stage,Number.isInteger(r.status)?r.status:null,d.name||d.error,d.details?.[0]?.issue);
}
export function diagnostic(e,stage){
 if(e instanceof SandboxDiagnostic)return {stage:e.stage,http:e.http,code:e.code,issue:e.issue};
 return {stage,code:safeCode(e?.code)||null};
}
