const express = require('express');
const {
    addExpense,
    getDailySummary,
    getExpenses,
} = require('../controllers/stockExpenseController');

const router = express.Router();

router.post('/', addExpense);
router.get('/summary', getDailySummary);
router.get('/', getExpenses);

module.exports = router;
