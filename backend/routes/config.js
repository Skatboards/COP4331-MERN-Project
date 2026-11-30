const express = require('express');
const { boardTimezone, launchDate } = require('../lib/seeds');

const router = express.Router();

// Public runtime rules used by clients. Never add secrets to this response.
router.get('/', (req, res) => {
  res.json({
    launchDate: launchDate(),
    boardTimezone: boardTimezone()
  });
});

module.exports = router;
