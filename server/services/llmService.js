/**
 * LLM Service — Groq (free tier, OpenAI-compatible API)
 *
 * Free tier limits (as of 2025):
 *   llama-3.3-70b-versatile  →  6,000 tokens/min,  500,000 tokens/day
 *   llama-3.1-8b-instant     →  20,000 tokens/min, 500,000 tokens/day  (fast fallback)
 *
 * Sign up and create a key at: https://console.groq.com
 * Set GROQ_API_KEY in server/.env
 */

const axios = require('axios');

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

// Primary model first, smaller model as fallback
const MODEL_FALLBACKS = [
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
];

async function analyzeStock(stockData, sectorContext = null) {
  const macdTrend = stockData.indicators?.macd?.trend ?? 'N/A';
  const macdHist  = stockData.indicators?.macd?.histogram ?? 'N/A';
  const smaTrend  =
    stockData.indicators?.sma50 != null && stockData.indicators?.sma200 != null
      ? stockData.indicators.sma50 > stockData.indicators.sma200
        ? 'Golden Cross (Bullish)'
        : 'Death Cross (Bearish)'
      : 'N/A';

  const systemPrompt = `You are an expert financial analyst. Respond ONLY with valid JSON — no markdown, no code fences, no extra text.`;

  const userPrompt = `Analyze this stock and respond with a JSON object:

Stock: ${stockData.ticker} — ${stockData.name || 'Unknown'}
Region: ${stockData.region} | Exchange: ${stockData.exchange || 'N/A'}
Sector: ${stockData.sector || 'Unknown'} | Market Cap: ${stockData.marketCap ? '$' + (stockData.marketCap / 1e9).toFixed(2) + 'B' : 'N/A'}

Technical Indicators:
- RSI (14): ${stockData.indicators?.rsi ?? 'N/A'}
- MACD: ${macdTrend} (histogram: ${macdHist})
- SMA50 vs SMA200: ${smaTrend}
- EMA20: ${stockData.indicators?.ema20 ?? 'N/A'}
- ATR: ${stockData.indicators?.atr ?? 'N/A'}
- Volume (relative to 20-day avg): ${stockData.indicators?.relativeVolume != null ? stockData.indicators.relativeVolume + 'x (' + stockData.indicators.volumeDirection + ' candle)' : 'N/A'}
- Candle Pattern (last 3 days): ${stockData.indicators?.candlePattern ? stockData.indicators.candlePattern.name + ' — ' + stockData.indicators.candlePattern.signal : 'None detected'}

Price:
- Current: $${stockData.price ?? 'N/A'}
- Daily change: ${stockData.changePercent ?? 'N/A'}%
- 5-day change: ${stockData.indicators?.priceChange5d ?? 'N/A'}%
- 1-month change: ${stockData.indicators?.priceChange1m ?? 'N/A'}%
- 52w High: ${stockData.indicators?.high52w ?? 'N/A'} | 52w Low: ${stockData.indicators?.low52w ?? 'N/A'}

Analyst Price Targets:
- Consensus: ${stockData.analystRatings?.priceTarget ? '$' + stockData.analystRatings.priceTarget : 'N/A'}
- High: ${stockData.analystRatings?.priceTargetHigh ? '$' + stockData.analystRatings.priceTargetHigh : 'N/A'}
- Low: ${stockData.analystRatings?.priceTargetLow ? '$' + stockData.analystRatings.priceTargetLow : 'N/A'}
- Upside vs consensus: ${stockData.analystRatings?.priceTarget && stockData.price ? ((stockData.analystRatings.priceTarget - stockData.price) / stockData.price * 100).toFixed(1) + '%' : 'N/A'}
${stockData.news?.length > 0 ? `
Recent Company News (factor these into your analysis):
${stockData.news.slice(0, 5).map((n, i) => `${i + 1}. [${n.source}] ${n.headline}`).join('\n')}
` : ''}${sectorContext ? `
Sector Context — ${sectorContext.sector}:
- Sector peer avg daily change: ${sectorContext.avgChange}%
- Sector peer avg analyst score: ${sectorContext.avgScore}/100
- Peer tickers in sector: ${sectorContext.peerTickers.join(', ')}
${sectorContext.news?.length > 0 ? `- Sector news:\n${sectorContext.news.slice(0, 3).map((n, i) => `  ${i + 1}. [${n.source}] ${n.headline}`).join('\n')}` : ''}
` : ''}
Respond with this exact JSON shape:
{
  "summary": "2-3 sentence analysis of current position and outlook",
  "riskLevel": "Low",
  "recommendation": "Buy",
  "score": 72,
  "keyFactors": ["factor1", "factor2", "factor3"],
  "catalysts": ["upside catalyst 1", "upside catalyst 2"],
  "risks": ["risk 1", "risk 2"]
}

Rules:
- riskLevel: exactly one of Low | Medium | High
- recommendation: exactly one of Strong Buy | Buy | Hold | Sell | Strong Sell
- score: integer 0–100`;

  let lastError;

  for (const model of MODEL_FALLBACKS) {
    try {
      const res = await axios.post(
        GROQ_URL,
        {
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user',   content: userPrompt   },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.3,
          max_tokens: 512,
        },
        {
          headers: {
            Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
            'Content-Type': 'application/json',
          },
          timeout: 15000,
        },
      );

      const responseText = res.data.choices[0].message.content.trim();
      console.log(`[LLM] Used model: ${model}`);

      const analysis = JSON.parse(responseText);
      return {
        summary:        analysis.summary        || '',
        riskLevel:      analysis.riskLevel      || 'Medium',
        recommendation: analysis.recommendation || 'Hold',
        score:          typeof analysis.score === 'number' ? analysis.score : 50,
        keyFactors:     analysis.keyFactors     || [],
        catalysts:      analysis.catalysts      || [],
        risks:          analysis.risks          || [],
        rawResponse:    responseText,
      };
    } catch (err) {
      const status = err.response?.status;
      const msg    = err.response?.data?.error?.message || err.message;
      console.warn(`[LLM] ${model} failed (HTTP ${status}): ${msg}`);
      lastError = err;
    }
  }

  throw lastError;
}

module.exports = { analyzeStock };
