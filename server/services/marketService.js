const YahooFinance = require('yahoo-finance2').default;
const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey', 'ripHistorical'] });

// ─────────────────────────────────────────────────────────────────
//  LOCAL INDICATOR CALCULATIONS
//  Computed from OHLCV history — no API key needed
// ─────────────────────────────────────────────────────────────────

/** Simple Moving Average */
function calcSMA(closes, period) {
  if (closes.length < period) return null;
  const slice = closes.slice(closes.length - period);
  return parseFloat((slice.reduce((s, v) => s + v, 0) / period).toFixed(2));
}

/** Exponential Moving Average — returns final scalar value */
function calcEMA(closes, period) {
  if (closes.length < period) return null;
  const k = 2 / (period + 1);
  let ema = closes.slice(0, period).reduce((s, v) => s + v, 0) / period;
  for (let i = period; i < closes.length; i++) {
    ema = closes[i] * k + ema * (1 - k);
  }
  return parseFloat(ema.toFixed(2));
}

/** EMA as a full array (needed to build MACD line) */
function calcEMAArray(closes, period) {
  if (closes.length < period) return [];
  const k = 2 / (period + 1);
  const result = new Array(period - 1).fill(null);
  let ema = closes.slice(0, period).reduce((s, v) => s + v, 0) / period;
  result.push(ema);
  for (let i = period; i < closes.length; i++) {
    ema = closes[i] * k + ema * (1 - k);
    result.push(ema);
  }
  return result;
}

/**
 * RSI — Wilder's Smoothing (same as TradingView / industry standard)
 * Default period: 14
 */
function calcRSI(closes, period = 14) {
  if (closes.length < period + 1) return null;

  const changes = [];
  for (let i = 1; i < closes.length; i++) {
    changes.push(closes[i] - closes[i - 1]);
  }

  // Seed with simple average over first `period` bars
  let avgGain = 0, avgLoss = 0;
  for (let i = 0; i < period; i++) {
    if (changes[i] > 0) avgGain += changes[i];
    else avgLoss += Math.abs(changes[i]);
  }
  avgGain /= period;
  avgLoss /= period;

  // Wilder smoothing for remaining bars
  for (let i = period; i < changes.length; i++) {
    const gain = changes[i] > 0 ? changes[i] : 0;
    const loss = changes[i] < 0 ? Math.abs(changes[i]) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) return 100;
  return parseFloat((100 - 100 / (1 + avgGain / avgLoss)).toFixed(2));
}

/**
 * MACD — standard (12, 26, 9)
 * Returns { value, signal, histogram, trend }
 */
function calcMACD(closes) {
  if (closes.length < 35) return null;

  const ema12 = calcEMAArray(closes, 12);
  const ema26 = calcEMAArray(closes, 26);

  // MACD line = EMA12 - EMA26 (only where both exist)
  const macdLine = [];
  for (let i = 0; i < closes.length; i++) {
    if (ema12[i] != null && ema26[i] != null) {
      macdLine.push(ema12[i] - ema26[i]);
    }
  }
  if (macdLine.length < 9) return null;

  // Signal = EMA(9) of MACD line
  const sk = 2 / (9 + 1);
  let signal = macdLine.slice(0, 9).reduce((s, v) => s + v, 0) / 9;
  for (let i = 9; i < macdLine.length; i++) {
    signal = macdLine[i] * sk + signal * (1 - sk);
  }

  const macdValue = macdLine[macdLine.length - 1];
  const histogram = macdValue - signal;

  return {
    value:     parseFloat(macdValue.toFixed(4)),
    signal:    parseFloat(signal.toFixed(4)),
    histogram: parseFloat(histogram.toFixed(4)),
    trend:     histogram > 0 ? 'bullish' : 'bearish',
  };
}

/**
 * ATR — Average True Range, Wilder's smoothing
 * Requires full OHLCV candles array, period = 14
 */
function calcATR(candles, period = 14) {
  if (candles.length < period + 1) return null;

  const trs = [];
  for (let i = 1; i < candles.length; i++) {
    const { high, low } = candles[i];
    const prevClose = candles[i - 1].close;
    trs.push(Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose)));
  }
  if (trs.length < period) return null;

  let atr = trs.slice(0, period).reduce((s, v) => s + v, 0) / period;
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
  }
  return parseFloat(atr.toFixed(4));
}

/**
 * Relative Volume — today's volume vs 20-day average (excluding today).
 * > 1.5 means unusually high conviction; < 0.5 means thin/unconfirmed move.
 */
function calcRelativeVolume(candles, period = 20) {
  if (candles.length < period + 2) return null;
  const len    = candles.length;
  const slice  = candles.slice(len - period - 1, len - 1); // previous `period` days
  const avgVol = slice.reduce((s, c) => s + c.volume, 0) / period;
  if (avgVol === 0) return null;
  return parseFloat((candles[len - 1].volume / avgVol).toFixed(2));
}

/**
 * Candle Pattern Detection — checks the last 3 candles for the most common
 * reversal patterns (priority: 3-candle > 2-candle > 1-candle).
 *
 * Returns { name, signal } where signal is 'bullish' | 'bearish' | 'neutral',
 * or null if no pattern is detected.
 */
function detectCandlePattern(candles) {
  if (candles.length < 3) return null;
  const len = candles.length;
  const c0  = candles[len - 3]; // 2 days ago
  const c1  = candles[len - 2]; // yesterday
  const c2  = candles[len - 1]; // today (latest)

  const body       = (c) => Math.abs(c.close - c.open);
  const range      = (c) => (c.high - c.low) || 0.0001;
  const upperWick  = (c) => c.high - Math.max(c.open, c.close);
  const lowerWick  = (c) => Math.min(c.open, c.close) - c.low;
  const isBull     = (c) => c.close >= c.open;
  const isBear     = (c) => c.close < c.open;
  const midpoint   = (c) => (c.open + c.close) / 2;

  // ── 3-candle patterns ─────────────────────────────────────────

  // Morning Star: big bearish → small indecision → big bullish closing above c0 midpoint
  if (
    isBear(c0) && body(c0) / range(c0) > 0.60 &&
    body(c1) / range(c1) < 0.35 &&
    isBull(c2) && body(c2) / range(c2) > 0.50 &&
    c2.close > midpoint(c0)
  ) return { name: 'Morning Star', signal: 'bullish' };

  // Evening Star: big bullish → small indecision → big bearish closing below c0 midpoint
  if (
    isBull(c0) && body(c0) / range(c0) > 0.60 &&
    body(c1) / range(c1) < 0.35 &&
    isBear(c2) && body(c2) / range(c2) > 0.50 &&
    c2.close < midpoint(c0)
  ) return { name: 'Evening Star', signal: 'bearish' };

  // ── 2-candle patterns ─────────────────────────────────────────

  // Bullish Engulfing: bearish day fully engulfed by larger bullish day
  if (
    isBear(c1) &&
    isBull(c2) &&
    c2.open  <= c1.close &&
    c2.close >= c1.open
  ) return { name: 'Bullish Engulfing', signal: 'bullish' };

  // Bearish Engulfing: bullish day fully engulfed by larger bearish day
  if (
    isBull(c1) &&
    isBear(c2) &&
    c2.open  >= c1.close &&
    c2.close <= c1.open
  ) return { name: 'Bearish Engulfing', signal: 'bearish' };

  // ── 1-candle patterns ─────────────────────────────────────────

  // Hammer: long lower wick (≥2× body), tiny upper wick (≤10% range)
  if (
    body(c2) > 0 &&
    lowerWick(c2) >= body(c2) * 2 &&
    upperWick(c2) <= range(c2) * 0.10
  ) return { name: 'Hammer', signal: 'bullish' };

  // Shooting Star: long upper wick (≥2× body), tiny lower wick (≤10% range)
  if (
    body(c2) > 0 &&
    upperWick(c2) >= body(c2) * 2 &&
    lowerWick(c2) <= range(c2) * 0.10
  ) return { name: 'Shooting Star', signal: 'bearish' };

  // Doji: near-zero body (<10% of range) — market indecision
  if (body(c2) / range(c2) < 0.10) {
    return { name: 'Doji', signal: 'neutral' };
  }

  return null;
}

// ─────────────────────────────────────────────────────────────────
//  YAHOO FINANCE API HELPERS  (no API key required)
// ─────────────────────────────────────────────────────────────────

/** Real-time quote — price, change%, volume, market cap, 52-week range */
async function getQuote(ticker) {
  try {
    const q = await yahooFinance.quote(ticker);
    if (!q) return null;
    return {
      price:         q.regularMarketPrice        ?? null,
      change:        q.regularMarketChange        ?? null,
      changePercent: q.regularMarketChangePercent ?? null,
      volume:        q.regularMarketVolume        ?? null,
      marketCap:     q.marketCap                  ?? null,
      high52w:       q.fiftyTwoWeekHigh           ?? null,
      low52w:        q.fiftyTwoWeekLow            ?? null,
      name:          q.longName || q.shortName    || ticker,
      exchange:      q.fullExchangeName || q.exchange || '',
    };
  } catch (err) {
    console.error(`YF quote error [${ticker}]:`, err.message);
    return null;
  }
}

/**
 * Historical daily OHLCV — unlimited free via Yahoo Finance chart() API.
 * Returns oldest-first so index math works correctly.
 * Requests ~1.5× calendar days to account for weekends/holidays.
 */
async function getHistoricalData(ticker, days = 260) {
  try {
    const period1 = new Date();
    period1.setDate(period1.getDate() - Math.ceil(days * 1.5));
    const result = await yahooFinance.chart(ticker, {
      period1: period1.toISOString().split('T')[0],
      interval: '1d',
    });
    const raw = result?.quotes;
    if (!raw?.length) return null;
    // chart() returns oldest-first; take only the last `days` trading sessions
    return raw
      .slice(-days)
      .map((d) => ({
        date:   new Date(d.date).toISOString().split('T')[0],
        open:   d.open,
        high:   d.high,
        low:    d.low,
        close:  d.close,
        volume: d.volume,
      }));
  } catch (err) {
    console.error(`YF historical error [${ticker}]:`, err.message);
    return null;
  }
}

/**
 * Compute RSI, MACD, SMA50/200, EMA20, ATR, price changes
 * from a single historical OHLCV fetch (1 API call — free tier).
 */
async function getTechnicalIndicators(ticker) {
  const candles = await getHistoricalData(ticker, 260);
  if (!candles || candles.length < 30) return {};

  const closes = candles.map((c) => c.close);
  const len    = closes.length;
  const latest = closes[len - 1];

  const fiveDaysAgo   = closes[Math.max(0, len - 6)];
  const thirtyDaysAgo = closes[Math.max(0, len - 31)];

  const lastCandle = candles[len - 1];

  return {
    rsi:             calcRSI(closes, 14),
    macd:            calcMACD(closes),
    sma50:           len >= 50  ? calcSMA(closes, 50)  : null,
    sma200:          len >= 200 ? calcSMA(closes, 200) : null,
    ema20:           len >= 20  ? calcEMA(closes, 20)  : null,
    atr:             calcATR(candles, 14),
    priceChange5d:   parseFloat(((latest - fiveDaysAgo)   / fiveDaysAgo   * 100).toFixed(2)),
    priceChange1m:   parseFloat(((latest - thirtyDaysAgo) / thirtyDaysAgo * 100).toFixed(2)),
    relativeVolume:  calcRelativeVolume(candles, 20),
    volumeDirection: lastCandle.close >= lastCandle.open ? 'bullish' : 'bearish',
    candlePattern:   detectCandlePattern(candles),
  };
}

/**
 * Analyst price targets + company profile — single quoteSummary call.
 * Combines what previously required two separate FMP calls.
 */
async function getAnalystAndProfile(ticker) {
  try {
    const summary = await yahooFinance.quoteSummary(ticker, {
      modules: ['financialData', 'assetProfile'],
    });
    const fd = summary?.financialData;
    const ap = summary?.assetProfile;
    return {
      priceTarget:     fd?.targetMeanPrice  ?? null,
      priceTargetHigh: fd?.targetHighPrice  ?? null,
      priceTargetLow:  fd?.targetLowPrice   ?? null,
      sector:          ap?.sector           || '',
      industry:        ap?.industry         || '',
    };
  } catch (err) {
    console.error(`YF summary error [${ticker}]:`, err.message);
    return { priceTarget: null, priceTargetHigh: null, priceTargetLow: null, sector: '', industry: '' };
  }
}

const GENERIC_WORDS = new Set([
  'inc', 'corp', 'ltd', 'llc', 'sa', 'se', 'ag', 'nv', 'plc', 'the',
  'and', 'group', 'holdings', 'company', 'international', 'industries',
  'services', 'solutions', 'technologies', 'global',
]);

/**
 * Latest news headlines — filtered to only company-relevant stories.
 * Fetches 10 items, keeps those where headline mentions ticker or company name.
 * Falls back to top 3 unfiltered if nothing matches.
 */
async function getStockNews(ticker, companyName = '') {
  try {
    const result = await yahooFinance.search(ticker, { newsCount: 10, quotesCount: 0 });
    const allNews = result.news || [];
    if (!allNews.length) return [];

    // Keywords: base ticker symbol + meaningful words from company name
    const baseTicker = ticker.split('.')[0].toLowerCase();
    const nameKeywords = companyName
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !GENERIC_WORDS.has(w));

    const keywords = [baseTicker, ...nameKeywords];

    // Score each article by how many keywords appear in the headline (word-boundary match)
    const scored = allNews.map((item) => {
      const h = item.title.toLowerCase();
      const matches = keywords.filter((kw) => new RegExp('\\b' + kw + '\\b').test(h)).length;
      return { item, matches };
    });

    const relevant = scored
      .filter(({ matches }) => matches > 0)
      .sort((a, b) => b.matches - a.matches)
      .slice(0, 5)
      .map(({ item }) => item);

    // No fallback — return empty array if no relevant articles found
    const toReturn = relevant;

    return toReturn.map((item) => ({
      headline:    item.title,
      url:         item.link,
      publishedAt: item.providerPublishTime ? new Date(item.providerPublishTime) : null,
      source:      item.publisher || '',
    }));
  } catch (err) {
    console.error(`YF news error [${ticker}]:`, err.message);
    return [];
  }
}

/** Sector-level news headlines for context in LLM analysis / heatmap */
async function getSectorNews(sectorName) {
  try {
    const result = await yahooFinance.search(sectorName + ' sector stocks', {
      newsCount: 6,
      quotesCount: 0,
    });
    return (result.news || []).slice(0, 5).map((item) => ({
      headline:    item.title,
      url:         item.link,
      publishedAt: item.providerPublishTime ? new Date(item.providerPublishTime) : null,
      source:      item.publisher || '',
    }));
  } catch (err) {
    console.error(`YF sector news error [${sectorName}]:`, err.message);
    return [];
  }
}

// ─────────────────────────────────────────────────────────────────
//  AGGREGATOR — 4 API calls per ticker (quote + historical + summary + news)
//  No rate limits, no API key, refresh as often as needed
// ─────────────────────────────────────────────────────────────────
async function aggregateStockData(ticker, region) {
  // Fetch quote first so we can pass company name to news filter
  const [quote, indicators, summary] = await Promise.all([
    getQuote(ticker),
    getTechnicalIndicators(ticker),
    getAnalystAndProfile(ticker),
  ]);

  // News filtered by company name (requires quote to be resolved first)
  const news = await getStockNews(ticker, quote?.name || '');

  return {
    ticker:        ticker.toUpperCase(),
    region,
    name:          quote?.name      || ticker,
    exchange:      quote?.exchange  || '',
    sector:        summary?.sector  || '',
    industry:      summary?.industry || '',
    price:         quote?.price        ?? null,
    change:        quote?.change       ?? null,
    changePercent: quote?.changePercent ?? null,
    volume:        quote?.volume       ?? null,
    marketCap:     quote?.marketCap    ?? null,
    indicators: {
      ...indicators,
      high52w: quote?.high52w ?? null,
      low52w:  quote?.low52w  ?? null,
    },
    analystRatings: {
      strongBuy:       0,
      buy:             0,
      hold:            0,
      sell:            0,
      strongSell:      0,
      priceTarget:     summary?.priceTarget     ?? null,
      priceTargetHigh: summary?.priceTargetHigh ?? null,
      priceTargetLow:  summary?.priceTargetLow  ?? null,
    },
    news:        news || [],
    lastUpdated: new Date(),
  };
}

module.exports = {
  getQuote,
  getHistoricalData,
  getTechnicalIndicators,
  getAnalystAndProfile,
  getStockNews,
  getSectorNews,
  aggregateStockData,
  yahooFinance,
};
