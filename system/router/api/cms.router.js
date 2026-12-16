const express = require('express');
const cmsController = require('../../controller/api/cms.controller');
const { authenticateSessionOrToken, authorize } = require('../../middleware/auth.middleware');
const validate = require('../../middleware/validate.middleware');
const { recordParamRules, updateRules } = require('../../validation/cms.validation');

const router = express.Router();

// REST API CMS global: hanya admin/editor. Menerima Bearer JWT atau session
// cookie dari form login web (/login) supaya editor di halaman EJS bisa
// menyimpan langsung tanpa menaruh token di browser.
router.use(authenticateSessionOrToken, authorize('admin', 'editor'));

// GET /api/v1/cms - daftar tabel CMS yang didukung editor.
router.get('/', cmsController.tables);

// GET /api/v1/cms/:table/:id - baca satu record CMS.
router.get('/:table/:id', recordParamRules, validate, cmsController.detail);

// PUT /api/v1/cms/:table/:id - update satu kolom editor (`content` default,
// atau `field` di body: title/h1..h6 untuk tabel post) satu record CMS.
router.put('/:table/:id', recordParamRules, updateRules, validate, cmsController.updateContent);

module.exports = router;
