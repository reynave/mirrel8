const express = require('express');
const healthController = require('../../controller/api/health.controller');

const router = express.Router();

// GET /api/v1/health
router.get('/', healthController.check);

module.exports = router;
