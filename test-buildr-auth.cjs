const assert = require('node:assert/strict');
const {createBuildrAuth} = require('./buildr-auth.cjs');
(async()=>{
 let time=100000, active=true, calls=[];
 const gate=createBuildrAuth({clientId:'test-client',redirectUri:'https://example.test/',now:()=>time,fetchImpl:async(url,options)=>{
  calls.push({url,options});
  return {ok:true,json:async()=>url.endsWith('/token')?{access_token:'private-token',token_type:'Bearer',expires_in:3600}:{sub:'user',organization_id:'org',membership_status:active?'ACTIVE':'INACTIVE'}};
 }});
 async function request(path,cookie='',method='GET',origin='') {
  const r={writeHead(status,headers){this.status=status;this.headers=headers;},end(body){this.body=body;}};
  r.allowed=await gate({method,headers:{cookie,origin}},r,new URL(path,'https://example.test'));return r;
 }
 const cookie=r=>r.headers['Set-Cookie'].split(';')[0];
 const unauth=await request('/');assert.equal(unauth.status,401);assert.equal(unauth.allowed,false);assert.equal(unauth.headers['Cache-Control'],'no-store');
 const login=await request('/auth/login');const location=new URL(login.headers.Location),state=location.searchParams.get('state');
 assert.equal(location.searchParams.get('code_challenge_method'),'S256');assert.match(login.headers['Set-Cookie'],/HttpOnly; Secure; SameSite=Lax/);
 assert.equal((await request('/?code=fake&state='+state)).status,400);assert.equal(calls.length,0);
 const result=await request('/?code=valid&state='+state,cookie(login));assert.equal(result.status,303);assert.equal(result.headers.Location,'/');
 const session=result.headers['Set-Cookie'][0].split(';')[0];assert(!session.includes('private-token'));
 assert.equal(calls[0].options.body.get('redirect_uri'),'https://example.test/');assert.equal(calls[0].options.body.get('client_id'),'test-client');
 assert.equal(require('node:crypto').createHash('sha256').update(calls[0].options.body.get('code_verifier')).digest('base64url'),location.searchParams.get('code_challenge'));
 assert.equal((await request('/?code=valid&state='+state,cookie(login))).status,400);
 assert.equal((await request('/',session)).allowed,true);
 assert.equal((await request('/auth/logout',session,'POST','https://evil.test')).status,403);
 active=false;assert.equal((await request('/',session)).status,403);assert.equal((await request('/',session)).status,401);
 const expiry=await request('/auth/login');time+=600001;assert.equal((await request('/?code=x&state='+new URL(expiry.headers.Location).searchParams.get('state'),cookie(expiry))).status,400);
 console.log('Buildr gate: anonymous denial, PKCE, cookie binding, replay/expiry rejection, server-only token, active-member recheck and logout origin passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
