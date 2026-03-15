const StocksCache = require('../models/StocksCache');
const Watchlist = require('../models/Watchlist');
const { aggregateStockData, yahooFinance, getSectorNews } = require('../services/marketService');
const { calculateScore } = require('../services/scoringService');

const US_TICKERS = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'META', 'NVDA', 'TSLA', 'JPM', 'JNJ', 'V', 'WMT', 'PG'];
const EU_TICKERS = ['SAP.DE', 'ASML.AS', 'MC.PA', 'NESN.SW', 'SIE.DE', 'AIR.PA', 'BMW.DE', 'BAYN.DE', 'OR.PA', 'BNP.PA'];

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes — matches cron schedule

function isCacheStale(lastUpdated) {
  return !lastUpdated || Date.now() - new Date(lastUpdated).getTime() > CACHE_TTL_MS;
}

async function fetchAndCacheTicker(ticker, region) {
  const data = await aggregateStockData(ticker, region);
  const { score, recommendation } = calculateScore(data.indicators, data.analystRatings, data.price);
  data.score = score;
  data.recommendation = recommendation;

  await StocksCache.findOneAndUpdate(
    { ticker: ticker.toUpperCase() },
    { ...data, lastUpdated: new Date() },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return { ...data, score, recommendation };
}

const getStocks = async (req, res) => {
  try {
    const region = (req.query.region || 'US').toUpperCase();
    const tickers = region === 'EU' ? EU_TICKERS : US_TICKERS;

    // Check cache
    const cached = await StocksCache.find({ ticker: { $in: tickers } });
    const cachedMap = {};
    cached.forEach((s) => { cachedMap[s.ticker] = s; });

    const stale = tickers.filter((t) => !cachedMap[t.toUpperCase()] || isCacheStale(cachedMap[t.toUpperCase()]?.lastUpdated));

    // Refresh stale tickers in parallel — Yahoo Finance has no rate limits
    if (stale.length > 0) {
      const regionForTicker = region === 'EU' ? 'EU' : 'US';
      await Promise.all(stale.map((t) => fetchAndCacheTicker(t, regionForTicker).catch((e) => {
        console.error(`Failed to fetch ${t}:`, e.message);
      })));
    }

    const stocks = await StocksCache.find({ ticker: { $in: tickers } }).sort({ score: -1 });
    res.json(stocks);
  } catch (err) {
    console.error('getStocks error:', err);
    res.status(500).json({ error: 'Failed to fetch stocks' });
  }
};

const getStockDetail = async (req, res) => {
  try {
    const ticker = req.params.ticker.toUpperCase();
    let stock = await StocksCache.findOne({ ticker });

    if (!stock || isCacheStale(stock.lastUpdated)) {
      const region = EU_TICKERS.includes(ticker) ? 'EU' : 'US';
      await fetchAndCacheTicker(ticker, region);
      stock = await StocksCache.findOne({ ticker });
    }

    if (!stock) return res.status(404).json({ error: 'Stock not found' });
    res.json(stock);
  } catch (err) {
    console.error('getStockDetail error:', err);
    res.status(500).json({ error: 'Failed to fetch stock detail' });
  }
};

const searchStocks = async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) return res.json([]);

    // 1. Search the local cache first (fast)
    const regex = new RegExp(q, 'i');
    const cached = await StocksCache.find({
      $or: [{ ticker: regex }, { name: regex }],
    }).limit(5);

    const cachedTickers = new Set(cached.map((s) => s.ticker));

    // 2. Search Yahoo Finance for anything not in cache
    let yahooResults = [];
    try {
      const yfResult = await yahooFinance.search(q, { quotesCount: 8, newsCount: 0 });
      yahooResults = (yfResult.quotes || [])
        .filter((r) => r.symbol && r.quoteType === 'EQUITY' && !cachedTickers.has(r.symbol.toUpperCase()))
        .slice(0, 5)
        .map((r) => ({
          ticker:         r.symbol.toUpperCase(),
          name:           r.shortname || r.longname || r.symbol,
          exchange:       r.exchange || '',
          price:          null,
          changePercent:  null,
          score:          null,
          recommendation: null,
          indicators:     {},
          fromSearch:     true, // flag: not in cache, limited data
        }));
    } catch (yfErr) {
      console.error('Yahoo search error:', yfErr.message);
    }

    res.json([...cached, ...yahooResults]);
  } catch (err) {
    console.error('searchStocks error:', err);
    res.status(500).json({ error: 'Search failed' });
  }
};

const refreshStock = async (req, res) => {
  try {
    const ticker = req.params.ticker.toUpperCase();
    const region = EU_TICKERS.includes(ticker) ? 'EU' : 'US';
    const data = await fetchAndCacheTicker(ticker, region);
    res.json(data);
  } catch (err) {
    console.error('refreshStock error:', err);
    res.status(500).json({ error: 'Failed to refresh stock' });
  }
};

const getSectors = async (req, res) => {
  try {
    const allStocks = await StocksCache.find({}).sort({ score: -1 });

    // If authenticated, load the user's custom (watchlist) tickers
    let customTickers = new Set();
    if (req.user) {
      const wl = await Watchlist.findOne({ userId: req.user.id });
      (wl?.stocks || []).forEach((t) => customTickers.add(t.toUpperCase()));
    }

    const HARDCODED = new Set([...US_TICKERS.map((t) => t.toUpperCase()), ...EU_TICKERS.map((t) => t.toUpperCase())]);

    // Only show hardcoded stocks + THIS user's watchlist additions.
    // Filter out custom stocks that belong to other users (they're cached but not visible here).
    const stocksWithFlag = allStocks
      .filter((s) => HARDCODED.has(s.ticker) || customTickers.has(s.ticker))
      .map((s) => {
        const plain = s.toObject();
        plain.isWatchlisted = customTickers.has(plain.ticker);
        plain.isCustom      = plain.isWatchlisted && !HARDCODED.has(plain.ticker);
        return plain;
      });

    // Also fetch any watchlist stocks not yet in cache, then live-fetch them
    const cachedTickers = new Set(allStocks.map((s) => s.ticker));
    const missing = [...customTickers].filter((t) => !HARDCODED.has(t) && !cachedTickers.has(t));
    if (missing.length > 0) {
      const fresh = await Promise.all(
        missing.map(async (t) => {
          try {
            const data = await aggregateStockData(t, 'US');
            const { score, recommendation } = calculateScore(data.indicators, data.analystRatings, data.price);
            data.score = score; data.recommendation = recommendation;
            await StocksCache.findOneAndUpdate(
              { ticker: t },
              { ...data, lastUpdated: new Date() },
              { upsert: true, new: true, setDefaultsOnInsert: true }
            );
            return { ...data, isWatchlisted: true, isCustom: true };
          } catch (e) {
            console.error(`getSectors live-fetch failed [${t}]:`, e.message);
            return null;
          }
        })
      );
      fresh.filter(Boolean).forEach((s) => stocksWithFlag.push(s));
    }


    // Group by sector — custom stocks are included in tiles but excluded from avg stats
    const sectorMap = {};
    for (const stock of stocksWithFlag) {
      const sector = stock.sector || 'Other';
      if (!sectorMap[sector]) {
        sectorMap[sector] = { sector, stocks: [], totalChange: 0, totalScore: 0, totalMarketCap: 0, count: 0 };
      }
      sectorMap[sector].stocks.push(stock);
      // Only count non-custom stocks toward averages
      if (!stock.isCustom) {
        sectorMap[sector].totalChange    += stock.changePercent || 0;
        sectorMap[sector].totalScore     += stock.score || 0;
        sectorMap[sector].totalMarketCap += stock.marketCap || 0;
        sectorMap[sector].count++;
      }
    }

    // Compute averages + build sector news by aggregating individual stock news
    const sectors = Object.values(sectorMap).map((s) => {
      // Collect all news from stocks in this sector, deduplicate by URL, sort newest first
      const seen = new Set();
      const aggregatedNews = s.stocks
        .flatMap((stock) => stock.news || [])
        .filter((n) => {
          if (!n.url || seen.has(n.url)) return false;
          seen.add(n.url);
          return true;
        })
        .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0))
        .slice(0, 6);

      return {
        sector:         s.sector,
        stockCount:     s.stocks.length,
        avgChange:      s.count > 0 ? parseFloat((s.totalChange / s.count).toFixed(2)) : 0,
        avgScore:       s.count > 0 ? Math.round(s.totalScore / s.count) : 0,
        totalMarketCap: s.totalMarketCap,
        stocks:         s.stocks,
        news:           aggregatedNews,
      };
    });

    sectors.sort((a, b) => b.totalMarketCap - a.totalMarketCap);
    res.json(sectors);
  } catch (err) {
    console.error('getSectors error:', err);
    res.status(500).json({ error: 'Failed to fetch sectors' });
  }
};

module.exports = { getStocks, getStockDetail, searchStocks, refreshStock, getSectors };
