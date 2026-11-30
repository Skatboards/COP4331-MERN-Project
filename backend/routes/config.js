const express = require('express');
const crypto = require('node:crypto');
const { boardTimezone, launchDate } = require('../lib/seeds');

const router = express.Router();

// Public runtime rules used by clients. Never add secrets to this response.
router.get('/', (req, res) => {
  const config = {
    launchDate: launchDate(),
    boardTimezone: boardTimezone()
  };
  const etag = `"${crypto.createHash('sha256').update(JSON.stringify(config)).digest('hex')}"`;

  // Native clients can always read response headers. Expose ETag as well so
  // the Expo web build can use the same conditional-request behavior.
  res.set('Access-Control-Expose-Headers', 'ETag');
  res.set('Cache-Control', 'public, max-age=0, must-revalidate');
  res.set('ETag', etag);
  if (req.fresh) return res.status(304).end();

  res.json(config);
});

module.exports = router;
