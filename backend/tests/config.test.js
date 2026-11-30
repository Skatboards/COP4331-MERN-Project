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
});
