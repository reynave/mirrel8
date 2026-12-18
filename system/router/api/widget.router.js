const express = require('express');
const widgetController = require('../../controller/api/widget.controller');
const { authenticateSessionOrToken, authorize } = require('../../middleware/auth.middleware');
const validate = require('../../middleware/validate.middleware');
const { createRules, sortingRules } = require('../../validation/widget.validation');

const router = express.Router();

// Semua route widget butuh role admin/editor (session /login atau Bearer token).
router.use(authenticateSessionOrToken, authorize('admin', 'editor'));

router.post('/', createRules, validate, widgetController.create);
// Simpan urutan widget hasil drag & drop: `sorting` di-update per `category`.
router.put('/sorting', sortingRules, validate, widgetController.updateSorting);

module.exports = router;
