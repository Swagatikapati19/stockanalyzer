const LLMReport = require('../models/LLMReport');
const StocksCache = require('../models/StocksCache');
const { analyzeStock } = require('../services/llmService');
const { aggregateStockData, getSectorNews } = require('../services/marketService');

const REPORT_TTL_MS = 60 * 60 * 1000; // 1 hour

const getAnalysis = async (req, res) => {
  try {
    const ticker = req.params.ticker.toUpperCase();

    // Check cached LLM report
    const existing = await LLMReport.findOne({ ticker }).sort({ generatedAt: -1 });
    if (existing && Date.now() - new Date(existing.generatedAt).getTime() < REPORT_TTL_MS) {
      return res.json(existing);
    }

    // Get stock data (from cache or fresh)
    let stockData = await StocksCache.findOne({ ticker });
    if (!stockData) {
      const region = ticker.includes('.') ? 'EU' : 'US';
      stockData = await aggregateStockData(ticker, region);
    }

    // Build sector context — peers' performance + sector news
    let sectorContext = null;
    if (stockData.sector) {
      const [peers, sectorNews] = await Promise.all([
        StocksCache.find({ sector: stockData.sector, ticker: { $ne: ticker } })
          .select('ticker changePercent score'),
        getSectorNews(stockData.sector),
      ]);

      if (peers.length > 0) {
        const avgChange = parseFloat(
          (peers.reduce((s, p) => s + (p.changePercent || 0), 0) / peers.length).toFixed(2)
        );
        const avgScore = Math.round(
          peers.reduce((s, p) => s + (p.score || 0), 0) / peers.length
        );
        sectorContext = {
          sector:      stockData.sector,
          peerTickers: peers.map((p) => p.ticker),
          avgChange,
          avgScore,
          news:        sectorNews,
        };
      }
    }

    // Call LLM with sector context
    const analysis = await analyzeStock(stockData, sectorContext);

    // Save report
    const report = new LLMReport({
      ticker,
      region: stockData.region,
      summary:        analysis.summary,
      riskLevel:      analysis.riskLevel,
      recommendation: analysis.recommendation,
      score:          analysis.score,
      keyFactors:     analysis.keyFactors,
      catalysts:      analysis.catalysts,
      risks:          analysis.risks,
      rawResponse:    analysis.rawResponse,
    });
    await report.save();

    res.json(report);
  } catch (err) {
    console.error('getAnalysis error:', err);
    res.status(500).json({ error: 'Failed to generate analysis: ' + err.message });
  }
};

module.exports = { getAnalysis };
