const cron = require('node-cron');
const StocksCache = require('../models/StocksCache');
const { aggregateStockData } = require('../services/marketService');
const { calculateScore } = require('../services/scoringService');

const US_TICKERS = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'META', 'NVDA', 'TSLA', 'JPM', 'JNJ', 'V', 'WMT', 'PG'];
const EU_TICKERS = ['SAP.DE', 'ASML.AS', 'MC.PA', 'NESN.SW', 'SIE.DE', 'AIR.PA', 'BMW.DE', 'BAYN.DE', 'OR.PA', 'BNP.PA'];

async function refreshTicker(ticker, region) {
  try {
    const data = await aggregateStockData(ticker, region);
    const { score, recommendation } = calculateScore(data.indicators, data.analystRatings, data.price);
    await StocksCache.findOneAndUpdate(
      { ticker: ticker.toUpperCase() },
      { ...data, score, recommendation, lastUpdated: new Date() },
      { upsert: true, new: true }
    );
    console.log(`[CRON] Refreshed ${ticker}: score=${score}, rec=${recommendation}`);
  } catch (err) {
    console.error(`[CRON] Failed to refresh ${ticker}:`, err.message);
  }
}

function startStockRefreshJob() {
  // Every 15 minutes — Yahoo Finance has no daily quota, unlimited free requests
  cron.schedule('*/15 * * * *', async () => {
    console.log('[CRON] Starting stock cache refresh...');
    const allTickers = [
      ...US_TICKERS.map((t) => ({ ticker: t, region: 'US' })),
      ...EU_TICKERS.map((t) => ({ ticker: t, region: 'EU' })),
    ];

    // Process all tickers in parallel — no rate limit on Yahoo Finance
    await Promise.all(allTickers.map(({ ticker, region }) => refreshTicker(ticker, region)));

    console.log('[CRON] Stock cache refresh complete.');
  });

  console.log('[CRON] Stock refresh job scheduled (every 15 minutes)');
}

module.exports = { startStockRefreshJob };
