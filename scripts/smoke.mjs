import assert from 'node:assert/strict';
import pages from '../src/app/pages.json' with {type:'json'};

const target = new URL(process.argv[2] || process.env.GCW_PUBLIC_URL);
assert.equal(target.href, target.origin + '/', 'Use a public site origin only');
assert.equal(target.protocol, 'https:');

async function read(path) {
  const response = await fetch(new URL(path, target), {
    redirect: 'error', signal: AbortSignal.timeout(20000)
  });
  assert.equal(response.status, 200, path + ' returned HTTP ' + response.status);
  console.log('OK', path);
  return response;
}

for (const [path,[heading]] of Object.entries(pages)) {
  if (path === '404') continue;
  const html = await (await read('/'+path)).text();
  assert.ok(html.includes('<title>'+heading+' | Gateway CW</title>'), 'Unexpected page at /'+path);
  assert.ok(html.includes('rel="canonical" href="'+target.origin+'/'+path+'"'), 'Check canonical URLs');
}
const sitemap = await (await read('/sitemap.xml')).text();
assert.ok(sitemap.includes(target.origin+'/history'));
assert.ok(!sitemap.includes('/admin'));
assert.equal((await (await read('/api/health')).json()).status, 'ok');
const activity = await (await read('/api/gateway-cw/activity')).json();
assert.ok('session' in activity && 'frequency' in activity);
const stats = await (await read('/api/gateway-cw/community/stats')).json();
assert.ok(Number.isInteger(stats.members) && Number.isInteger(stats.nets));
