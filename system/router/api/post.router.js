const express = require('express');
const postController = require('../../controller/api/post.controller');
const { authenticate, optionalAuthenticate, authorize } = require('../../middleware/auth.middleware');
const validate = require('../../middleware/validate.middleware');
const { listRules, idRule, createRules, updateRules } = require('../../validation/post.validation');

const router = express.Router();

// Baca (publik: status=1; user login: semua + filter)
router.get('/', optionalAuthenticate, listRules, validate, postController.list);
router.get('/:id', optionalAuthenticate, idRule, validate, postController.detail);

// Tulis (admin, editor)
router.post('/', authenticate, authorize('admin', 'editor'), createRules, validate, postController.create);
router.put('/:id', authenticate, authorize('admin', 'editor'), idRule, updateRules, validate, postController.update);
router.delete('/:id', authenticate, authorize('admin', 'editor'), idRule, validate, postController.remove);

module.exports = router;
