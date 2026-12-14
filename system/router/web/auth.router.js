const express = require('express');
const authController = require('../../controller/web/auth.controller');
const { loginRules } = require('../../validation/auth.validation');
const { requireSessionUser } = require('../../middleware/session.middleware');

const router = express.Router();

// Autentikasi website berbasis session (data disimpan di req.session.user)
router.get('/login', authController.form);
router.post('/login', loginRules, authController.login);
router.post('/logout', authController.logout);

// Contoh halaman terkunci: tamu diarahkan ke /login?next=/akun
router.get('/akun', requireSessionUser, authController.account);

module.exports = router;
