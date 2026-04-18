const express = require('express');
const router = express.Router();
const { verifyTx } = require('../controllers/verifyTxController');

router.post('/verify-tx', verifyTx);

module.exports = router;