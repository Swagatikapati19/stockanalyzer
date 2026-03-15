const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const optionalAuth = require('../middleware/optionalAuth');
const { getStocks, getStockDetail, searchStocks, refreshStock, getSectors } = require('../controllers/stockController');

router.get('/',        getStocks);               // GET /api/stocks?region=US|EU
router.get('/search',  searchStocks);            // GET /api/stocks/search?q=tesla
router.get('/sectors', optionalAuth, getSectors); // GET /api/stocks/sectors (personalised when authenticated)
router.get('/:ticker', getStockDetail);
router.post('/:ticker/refresh', auth, refreshStock);

module.exports = router;
