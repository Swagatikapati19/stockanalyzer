const User = require('../models/User');
const Watchlist = require('../models/Watchlist');
const StocksCache = require('../models/StocksCache');

const getWatchlist = async (req, res) => {
  try {
    const watchlist = await Watchlist.findOne({ userId: req.user.id });
    const tickers = watchlist?.stocks || [];

    const stocks = tickers.length > 0
      ? await StocksCache.find({ ticker: { $in: tickers } })
      : [];

    res.json({ tickers, stocks });
  } catch (err) {
    console.error('getWatchlist error:', err);
    res.status(500).json({ error: 'Failed to get watchlist' });
  }
};

const addToWatchlist = async (req, res) => {
  try {
    const { ticker } = req.body;
    if (!ticker) return res.status(400).json({ error: 'Ticker is required' });

    const t = ticker.toUpperCase();

    await Watchlist.findOneAndUpdate(
      { userId: req.user.id },
      { $addToSet: { stocks: t } },
      { upsert: true, new: true }
    );

    await User.findByIdAndUpdate(req.user.id, { $addToSet: { watchlist: t } });

    res.json({ message: `${t} added to watchlist` });
  } catch (err) {
    console.error('addToWatchlist error:', err);
    res.status(500).json({ error: 'Failed to add to watchlist' });
  }
};

const removeFromWatchlist = async (req, res) => {
  try {
    const { ticker } = req.body;
    if (!ticker) return res.status(400).json({ error: 'Ticker is required' });

    const t = ticker.toUpperCase();

    await Watchlist.findOneAndUpdate(
      { userId: req.user.id },
      { $pull: { stocks: t } }
    );

    await User.findByIdAndUpdate(req.user.id, { $pull: { watchlist: t } });

    res.json({ message: `${t} removed from watchlist` });
  } catch (err) {
    console.error('removeFromWatchlist error:', err);
    res.status(500).json({ error: 'Failed to remove from watchlist' });
  }
};

module.exports = { getWatchlist, addToWatchlist, removeFromWatchlist };
