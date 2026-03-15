const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { getWatchlist, addToWatchlist, removeFromWatchlist } = require('../controllers/watchlistController');

router.use(auth); // All watchlist routes are protected

router.get('/', getWatchlist);
router.post('/add', addToWatchlist);
router.delete('/remove', removeFromWatchlist);

module.exports = router;
