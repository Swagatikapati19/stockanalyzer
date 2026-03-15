/**
 * Hybrid scoring engine: combines technical indicators, analyst price targets,
 * and price momentum into a 0–100 score with a recommendation label.
 *
 * Scoring breakdown (baseline = 50):
 *   RSI              ±15
 *   MACD             ±15
 *   SMA cross        ±10
 *   Price target     ±20   (analyst consensus vs current price)
 *   1-month change   ±10
 *   Volume confirm   ±8    (relative volume × direction)
 *   Candle pattern   ±7    (Morning Star, Engulfing, Hammer, etc.)
 *   ──────────────────────
 *   Theoretical max   135  → clamped to 100
 *   Theoretical min   -35  → clamped to   0
 *
 * Thresholds:
 *   80+  Strong Buy
 *   65+  Buy
 *   45+  Hold
 *   25+  Sell
 *    0+  Strong Sell
 */
function calculateScore(indicators = {}, analystRatings = {}, currentPrice = null) {
  let score = 50;

  // --- RSI (±15) ---
  if (indicators.rsi != null) {
    if      (indicators.rsi < 30) score += 15;  // oversold
    else if (indicators.rsi < 40) score +=  8;
    else if (indicators.rsi > 70) score -= 10;  // overbought
    else if (indicators.rsi > 60) score -=  5;
  }

  // --- MACD (±15) ---
  if (indicators.macd) {
    if (indicators.macd.histogram > 0) score += 15;
    else                               score -= 15;
  }

  // --- SMA50 vs SMA200 (±10) ---
  if (indicators.sma50 != null && indicators.sma200 != null) {
    if (indicators.sma50 > indicators.sma200) score += 10;  // golden cross
    else                                      score -= 10;  // death cross
  }

  // --- Analyst price-target upside (±20) ---
  const price = currentPrice ?? indicators.price ?? null;
  if (analystRatings.priceTarget != null && price != null) {
    const upside = (analystRatings.priceTarget - price) / price * 100;
    if      (upside >  30) score += 20;
    else if (upside >  15) score += 12;
    else if (upside >   5) score +=  6;
    else if (upside <  -15) score -= 20;
    else if (upside <   -5) score -= 10;
  }

  // --- 1-month price momentum (±10) ---
  if (indicators.priceChange1m != null) {
    if      (indicators.priceChange1m >  5) score += 10;
    else if (indicators.priceChange1m >  2) score +=  5;
    else if (indicators.priceChange1m < -5) score -= 10;
    else if (indicators.priceChange1m < -2) score -=  5;
  }

  // --- Volume confirmation (±8) ---
  // High volume validates the move; low volume questions it
  if (indicators.relativeVolume != null && indicators.volumeDirection) {
    const rv  = indicators.relativeVolume;
    const dir = indicators.volumeDirection;
    const bullish = dir === 'bullish';
    if      (rv > 2.0) score += bullish ?  8 : -8;
    else if (rv > 1.5) score += bullish ?  5 : -5;
    else if (rv > 1.2) score += bullish ?  3 : -3;
    else if (rv < 0.5) score -= 2;  // suspiciously thin volume
  }

  // --- Candle pattern (±7) ---
  if (indicators.candlePattern) {
    const { name, signal } = indicators.candlePattern;
    const strong = ['Morning Star', 'Evening Star', 'Bullish Engulfing', 'Bearish Engulfing'];
    const pts = strong.includes(name) ? 7 : 5;   // 3-candle/engulfing = 7, single = 5
    if      (signal === 'bullish') score += pts;
    else if (signal === 'bearish') score -= pts;
    else                           score -= 2;    // Doji = indecision, slight drag
  }

  // Clamp to 0–100
  score = Math.max(0, Math.min(100, Math.round(score)));

  // Map to label
  let recommendation;
  if      (score >= 80) recommendation = 'Strong Buy';
  else if (score >= 65) recommendation = 'Buy';
  else if (score >= 45) recommendation = 'Hold';
  else if (score >= 25) recommendation = 'Sell';
  else                  recommendation = 'Strong Sell';

  return { score, recommendation };
}

module.exports = { calculateScore };
