const mongoose = require('mongoose');

const StocksCacheSchema = new mongoose.Schema({
  ticker: { type: String, required: true, unique: true, uppercase: true },
  name: String,
  region: { type: String, enum: ['US', 'EU'] },
  exchange: String,
  sector: String,
  industry: String,
  price: Number,
  change: Number,
  changePercent: Number,
  volume: Number,
  marketCap: Number,
  indicators: {
    rsi: Number,
    macd: {
      value: Number,
      signal: Number,
      histogram: Number,
      trend: String,
    },
    sma50: Number,
    sma200: Number,
    ema20: Number,
    atr: Number,
    priceChange5d:   Number,
    priceChange1m:   Number,
    high52w:         Number,
    low52w:          Number,
    relativeVolume:  Number,
    volumeDirection: String,
    candlePattern: {
      name:   String,
      signal: String,
    },
  },
  analystRatings: {
    strongBuy:       { type: Number, default: 0 },
    buy:             { type: Number, default: 0 },
    hold:            { type: Number, default: 0 },
    sell:            { type: Number, default: 0 },
    strongSell:      { type: Number, default: 0 },
    priceTarget:     Number,
    priceTargetHigh: Number,
    priceTargetLow:  Number,
  },
  news: [
    {
      headline: String,
      url: String,
      publishedAt: Date,
      source: String,
    },
  ],
  score: Number,
  recommendation: String,
  lastUpdated: { type: Date, default: Date.now },
});

// TTL index — documents expire 15 minutes after lastUpdated (matches cron schedule)
StocksCacheSchema.index({ lastUpdated: 1 }, { expireAfterSeconds: 900 });
// Text search index
StocksCacheSchema.index({ name: 'text', ticker: 'text' });

module.exports = mongoose.model('StocksCache', StocksCacheSchema);
