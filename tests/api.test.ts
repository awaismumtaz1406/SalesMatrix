import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
// Exercise the real Vercel entrypoint, not a duplicate mock route.
import app from '../api/[...path]';

test('API health, unknown route and all private endpoints', async () => {
  const server = app.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const base = 'http://127.0.0.1:'+address.port;
    const health = await fetch(base+'/api/health');
    assert.equal(health.status, 200);
    assert.equal((await health.json()).status, 'ok');
    assert.equal(health.headers.get('cache-control'), 'no-store');
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    const unknown = await fetch(base+'/api/unknown');
    assert.equal(unknown.status, 404);
    assert.equal((await unknown.json()).error, 'API route not found');
    for (const route of ['analyze-data','generate-master','generate-medium','generate-copy','generate-taglines']) {
      const result = await fetch(base+'/api/'+route, {method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
      assert.equal(result.status,401,route);
      assert.equal((await result.json()).error,'Authentication required');
    }
    const invalid = await fetch(base+'/api/analyze-data', {method:'POST',headers:{Authorization:'Basic abc','Content-Type':'application/json'},body:'{}'});
    assert.equal(invalid.status,401);
    // The preceding six POSTs count toward the same local abuse window.
    for (let i = 0; i < 14; i++) {
      const response = await fetch(base+'/api/analyze-data', {method:'POST'});
      assert.equal(response.status, 401);
      await response.json();
    }
    const limited = await fetch(base+'/api/analyze-data', {method:'POST'});
    assert.equal(limited.status, 429);
    assert.ok(Number(limited.headers.get('retry-after')) > 0);
    assert.equal((await limited.json()).error, 'Too many requests');
    assert.equal((await fetch(base+'/api/health')).status, 200);
  } finally { await new Promise<void>((resolve,reject)=>server.close(err=>err?reject(err):resolve())); }
});
