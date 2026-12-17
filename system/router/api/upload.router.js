const express = require('express');
const uploadController = require('../../controller/api/upload.controller');
const { authenticateSessionOrToken, authorize } = require('../../middleware/auth.middleware');
const validate = require('../../middleware/validate.middleware');
const { uploadClipboardImage } = require('../../middleware/upload.middleware');
const { clipboardRules } = require('../../validation/upload.validation');

const router = express.Router();

// Upload endpoint for the CMS editors: admin/editor only, accepting the same
// Bearer JWT or website session cookie as `/api/v1/cms`.
router.use(authenticateSessionOrToken, authorize('admin', 'editor'));

// POST /api/v1/uploads/clipboard - store one clipboard image (multipart field
// `image`) and record it in the `clipboard` table. Multer parses the multipart
// text fields (`tableName`, `tableField`, `tableId`) before validation runs.
router.post('/clipboard', uploadClipboardImage, clipboardRules, validate, uploadController.clipboard);

module.exports = router;
