const express = require('express');
const router = express.Router();
const { submitTrialRequest } = require('./trial-request');

// Public form on /free-trial. It can only add a request; reading them needs an admin login.
router.post('/free-trial', submitTrialRequest);

module.exports = router;
