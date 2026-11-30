const { test } = require('node:test');
const assert = require('node:assert/strict');
const { app, request } = require('./helpers');
const { boardTimezone, launchDate } = require('../lib/seeds');

test('GET /api/config returns only public runtime board rules', async () => {
  const res = await request(app).get('/api/config').expect(200);

  assert.deepEqual(res.body, {
    launchDate: launchDate(),
    boardTimezone: boardTimezone()
  });
  assert.match(res.headers.etag, /^"[a-f0-9]{64}"$/);
  assert.equal(res.headers['cache-control'], 'public, max-age=0, must-revalidate');
  assert.equal(res.headers['access-control-expose-headers'], 'ETag');
});

test('GET /api/config returns 304 when the cached configuration is unchanged', async () => {
  const first = await request(app).get('/api/config').expect(200);
  const revalidated = await request(app)
    .get('/api/config')
    .set('If-None-Match', first.headers.etag)
    .expect(304);

  assert.equal(revalidated.text, '');
  assert.equal(revalidated.headers.etag, first.headers.etag);
});
