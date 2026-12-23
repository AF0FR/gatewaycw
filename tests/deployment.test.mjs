import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';

for (const mode of ['preview','production']) {
  test(mode+' metadata and public deployment checks', async t => {
    const cwd = mkdtempSync(join(tmpdir(),'gcw-build-'));
    t.after(()=>rmSync(cwd,{recursive:true,force:true}));
    const output = join(cwd,'dist/gatewaycw/browser');
    mkdirSync(output,{recursive:true});
    writeFileSync(join(output,'index.html'),'<head><title>Gateway CW</title></head>');
    execFileSync(process.execPath,[resolve('scripts/metadata.mjs')],{cwd,env:{
      VERCEL_ENV:mode, VERCEL_URL:'preview.example',VERCEL_PROJECT_PRODUCTION_URL:'live.example',GCW_ANALYTICS:'true'
    }});
    const page = readFileSync(join(output,'history.html'),'utf8');
    assert.equal(page.includes('noindex'),mode==='preview');
    assert.equal(page.includes('gcw-analytics'),mode==='production');
    assert.ok(page.includes(mode==='preview'?'https://preview.example/history':'https://live.example/history'));
    if(mode==='preview') return;
    const endpoints = {
      '/api/health':{status:'ok'},
      '/api/gateway-cw/activity':{frequency:null,session:null},
      '/api/gateway-cw/community/stats':{members:0,nets:0}
    };
    t.mock.method(globalThis,'fetch',async url=>{
      assert.equal(url.origin,'https://live.example');
      if (url.pathname.startsWith('/api/')) return Response.json(endpoints[url.pathname]);
      const file = url.pathname==='/'?'index.html':url.pathname==='/sitemap.xml'?'sitemap.xml':url.pathname.slice(1)+'.html';
      return new Response(readFileSync(join(output,file)));
    });
    const args = process.argv;
    process.argv = ['node','smoke','https://live.example'];
    t.after(()=>{process.argv=args;});
    await import('../scripts/smoke.mjs');
  });
}

test('Vercel forwards API paths to Render and retains scheduled mail', () => {
  const config = JSON.parse(readFileSync('vercel.json','utf8'));
  assert.equal(config.functions, undefined);
  assert.deepEqual(config.rewrites[0], {
    source:'/api/:path*', destination:'https://gatewaycw.onrender.com/api/:path*'
  });
  assert.ok(config.crons.some(job => job.path === '/api/mail'));
  const ignored = readFileSync('.vercelignore','utf8').split('\n');
  for (const path of ['/api/', '/app/', '/requirements.txt']) assert.ok(ignored.includes(path));
});
