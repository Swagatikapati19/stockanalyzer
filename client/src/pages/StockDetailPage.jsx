import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Star, RefreshCw, TrendingUp, TrendingDown, AlertCircle, Zap, Shield, ExternalLink } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import Navbar from '../components/Navbar';
import RatingBadge from '../components/RatingBadge';
import api from '../services/api';
import { formatPrice, formatPercent, formatNumber } from '../lib/utils';

function InfoCard({ title, children }) {
  return (
    <div className="bg-slate-900 border border-slate-700 rounded-xl p-5">
      <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">{title}</h3>
      {children}
    </div>
  );
}

function MetricRow({ label, value, highlight }) {
  return (
    <div className="flex justify-between items-center py-1.5 border-b border-slate-800 last:border-0">
      <span className="text-slate-400 text-sm">{label}</span>
      <span className={`text-sm font-medium ${highlight || 'text-slate-200'}`}>{value ?? 'N/A'}</span>
    </div>
  );
}

export default function StockDetailPage() {
  const { ticker } = useParams();
  const navigate = useNavigate();

  const [stock, setStock] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [loadingStock, setLoadingStock] = useState(true);
  const [loadingAnalysis, setLoadingAnalysis] = useState(true);
  const [inWatchlist, setInWatchlist] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchAll = async () => {
      setLoadingStock(true);
      setLoadingAnalysis(true);
      setError('');

      try {
        const stockRes = await api.get(`/stocks/${ticker}`);
        setStock(stockRes.data);
        setLoadingStock(false);

        // Check watchlist
        const wlRes = await api.get('/watchlist');
        setInWatchlist((wlRes.data.tickers || []).includes(ticker.toUpperCase()));

        // Fetch LLM analysis separately
        const analysisRes = await api.get(`/analysis/${ticker}`);
        setAnalysis(analysisRes.data);
      } catch (err) {
        setError(err.response?.data?.error || 'Failed to load stock data.');
        console.error(err);
      } finally {
        setLoadingStock(false);
        setLoadingAnalysis(false);
      }
    };

    fetchAll();
  }, [ticker]);

  const toggleWatchlist = async () => {
    try {
      if (inWatchlist) {
        await api.delete('/watchlist/remove', { data: { ticker } });
        setInWatchlist(false);
      } else {
        await api.post('/watchlist/add', { ticker });
        setInWatchlist(true);
      }
    } catch (err) {
      console.error('Watchlist error:', err);
    }
  };

  const isPositive = (stock?.changePercent || 0) >= 0;

  const analystData = stock ? [
    { name: 'Strong Buy', value: stock.analystRatings?.strongBuy || 0, color: '#10b981' },
    { name: 'Buy', value: stock.analystRatings?.buy || 0, color: '#22c55e' },
    { name: 'Hold', value: stock.analystRatings?.hold || 0, color: '#eab308' },
    { name: 'Sell', value: stock.analystRatings?.sell || 0, color: '#f97316' },
    { name: 'Strong Sell', value: stock.analystRatings?.strongSell || 0, color: '#ef4444' },
  ] : [];

  const smaTrend = stock?.indicators?.sma50 && stock?.indicators?.sma200
    ? stock.indicators.sma50 > stock.indicators.sma200 ? 'Golden Cross' : 'Death Cross'
    : null;

  return (
    <div className="min-h-screen bg-slate-950">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Back */}
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-slate-400 hover:text-slate-200 transition-colors mb-6 text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        {error && (
          <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm mb-6">
            {error}
          </div>
        )}

        {loadingStock ? (
          <div className="animate-pulse space-y-4">
            <div className="h-10 bg-slate-800 rounded w-64" />
            <div className="h-24 bg-slate-800 rounded" />
            <div className="grid grid-cols-2 gap-4">
              <div className="h-48 bg-slate-800 rounded" />
              <div className="h-48 bg-slate-800 rounded" />
            </div>
          </div>
        ) : stock && (
          <>
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h1 className="text-3xl font-bold text-white">{stock.ticker}</h1>
                  <span className={`text-xs px-2 py-1 rounded-full border font-medium ${
                    stock.region === 'US'
                      ? 'bg-blue-500/20 text-blue-400 border-blue-500/30'
                      : 'bg-purple-500/20 text-purple-400 border-purple-500/30'
                  }`}>
                    {stock.region}
                  </span>
                  {stock.exchange && (
                    <span className="text-xs text-slate-400 bg-slate-800 border border-slate-700 px-2 py-0.5 rounded">
                      {stock.exchange}
                    </span>
                  )}
                </div>
                <p className="text-slate-300 text-lg">{stock.name}</p>
                {stock.sector && <p className="text-slate-500 text-sm">{stock.sector} · {stock.industry}</p>}
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={toggleWatchlist}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-all text-sm font-medium ${
                    inWatchlist
                      ? 'bg-yellow-500/20 border-yellow-500/40 text-yellow-400 hover:bg-yellow-500/30'
                      : 'bg-slate-800 border-slate-600 text-slate-300 hover:border-yellow-500/40 hover:text-yellow-400'
                  }`}
                >
                  <Star className="h-4 w-4" fill={inWatchlist ? 'currentColor' : 'none'} />
                  {inWatchlist ? 'Watchlisted' : 'Add to Watchlist'}
                </button>
              </div>
            </div>

            {/* Price card */}
            <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 mb-6">
              <div className="flex flex-wrap items-center gap-8">
                <div>
                  <p className="text-4xl font-bold text-white">{formatPrice(stock.price)}</p>
                  <div className={`flex items-center gap-1 mt-1 ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
                    {isPositive ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                    <span className="font-medium">{formatPercent(stock.changePercent)} today</span>
                  </div>
                </div>
                <div className="flex gap-6 text-sm">
                  <div>
                    <p className="text-slate-400">Volume</p>
                    <p className="text-white font-medium">{formatNumber(stock.volume)}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Market Cap</p>
                    <p className="text-white font-medium">{formatNumber(stock.marketCap)}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">52W High</p>
                    <p className="text-white font-medium">{formatPrice(stock.indicators?.high52w)}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">52W Low</p>
                    <p className="text-white font-medium">{formatPrice(stock.indicators?.low52w)}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Two-column layout */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              {/* Technical Indicators */}
              <InfoCard title="Technical Indicators">
                <MetricRow
                  label="RSI (14)"
                  value={stock.indicators?.rsi != null ? `${stock.indicators.rsi.toFixed(1)} — ${stock.indicators.rsi < 30 ? 'Oversold' : stock.indicators.rsi > 70 ? 'Overbought' : 'Neutral'}` : null}
                  highlight={stock.indicators?.rsi < 30 ? 'text-green-400' : stock.indicators?.rsi > 70 ? 'text-red-400' : undefined}
                />
                <MetricRow
                  label="MACD Trend"
                  value={stock.indicators?.macd?.trend ? stock.indicators.macd.trend.charAt(0).toUpperCase() + stock.indicators.macd.trend.slice(1) : null}
                  highlight={stock.indicators?.macd?.trend === 'bullish' ? 'text-green-400' : stock.indicators?.macd?.trend === 'bearish' ? 'text-red-400' : undefined}
                />
                <MetricRow
                  label="MACD Histogram"
                  value={stock.indicators?.macd?.histogram != null ? stock.indicators.macd.histogram.toFixed(4) : null}
                />
                <MetricRow
                  label="SMA 50"
                  value={stock.indicators?.sma50 != null ? formatPrice(stock.indicators.sma50) : null}
                />
                <MetricRow
                  label="SMA 200"
                  value={stock.indicators?.sma200 != null ? formatPrice(stock.indicators.sma200) : null}
                />
                {smaTrend && (
                  <MetricRow
                    label="SMA Signal"
                    value={smaTrend}
                    highlight={smaTrend === 'Golden Cross' ? 'text-green-400' : 'text-red-400'}
                  />
                )}
                <MetricRow
                  label="EMA 20"
                  value={stock.indicators?.ema20 != null ? formatPrice(stock.indicators.ema20) : null}
                />
                <MetricRow
                  label="5-Day Change"
                  value={stock.indicators?.priceChange5d != null ? formatPercent(stock.indicators.priceChange5d) : null}
                  highlight={stock.indicators?.priceChange5d >= 0 ? 'text-green-400' : 'text-red-400'}
                />
                <MetricRow
                  label="1-Month Change"
                  value={stock.indicators?.priceChange1m != null ? formatPercent(stock.indicators.priceChange1m) : null}
                  highlight={stock.indicators?.priceChange1m >= 0 ? 'text-green-400' : 'text-red-400'}
                />
              </InfoCard>

              {/* AI Analysis */}
              <InfoCard title="AI Analysis">
                {loadingAnalysis ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-slate-400 text-sm">
                      <RefreshCw className="h-4 w-4 animate-spin text-blue-400" />
                      Generating AI analysis...
                    </div>
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="h-4 bg-slate-800 rounded animate-pulse" />
                    ))}
                  </div>
                ) : analysis ? (
                  <div className="space-y-4">
                    {/* Score + Recommendation */}
                    <div className="flex items-center gap-4">
                      <div className="text-center">
                        <p className="text-4xl font-bold text-white">{analysis.score}</p>
                        <p className="text-xs text-slate-400 mt-0.5">Score</p>
                      </div>
                      <div>
                        <RatingBadge recommendation={analysis.recommendation} score={null} size="md" />
                        <div className={`mt-1.5 text-xs font-medium px-2 py-0.5 rounded-full w-fit ${
                          analysis.riskLevel === 'Low' ? 'bg-green-500/20 text-green-400' :
                          analysis.riskLevel === 'High' ? 'bg-red-500/20 text-red-400' :
                          'bg-yellow-500/20 text-yellow-400'
                        }`}>
                          {analysis.riskLevel} Risk
                        </div>
                      </div>
                    </div>

                    <p className="text-slate-300 text-sm leading-relaxed">{analysis.summary}</p>

                    {analysis.keyFactors?.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-slate-400 uppercase mb-2 flex items-center gap-1">
                          <Zap className="h-3 w-3" /> Key Factors
                        </p>
                        <ul className="space-y-1">
                          {analysis.keyFactors.map((f, i) => (
                            <li key={i} className="text-sm text-slate-300 flex items-start gap-2">
                              <span className="text-blue-400 mt-0.5">•</span> {f}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                      {analysis.catalysts?.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-green-400 mb-1.5">Catalysts</p>
                          <ul className="space-y-1">
                            {analysis.catalysts.map((c, i) => (
                              <li key={i} className="text-xs text-slate-300 flex items-start gap-1.5">
                                <TrendingUp className="h-3 w-3 text-green-400 mt-0.5 shrink-0" /> {c}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {analysis.risks?.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-red-400 mb-1.5">Risks</p>
                          <ul className="space-y-1">
                            {analysis.risks.map((r, i) => (
                              <li key={i} className="text-xs text-slate-300 flex items-start gap-1.5">
                                <AlertCircle className="h-3 w-3 text-red-400 mt-0.5 shrink-0" /> {r}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-400 text-sm">Analysis not available.</p>
                )}
              </InfoCard>
            </div>

            {/* Analyst Ratings */}
            {analystData.some((d) => d.value > 0) && (
              <InfoCard title="Analyst Ratings">
                <div className="h-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analystData} layout="vertical">
                      <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 12 }} />
                      <YAxis type="category" dataKey="name" tick={{ fill: '#94a3b8', fontSize: 12 }} width={80} />
                      <Tooltip
                        contentStyle={{ background: '#1e293b', border: '1px solid #334155', color: '#f1f5f9' }}
                        cursor={{ fill: 'rgba(148,163,184,0.05)' }}
                      />
                      <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                        {analystData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </InfoCard>
            )}

            {/* Recent News */}
            {stock.news?.length > 0 && (
              <div className="mt-6">
                <InfoCard title="Recent News">
                  <div className="space-y-3">
                    {stock.news.map((item, i) => (
                      <a
                        key={i}
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-start gap-3 p-3 rounded-lg hover:bg-slate-800 transition-colors group"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-slate-200 group-hover:text-white line-clamp-2">
                            {item.headline}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">
                            {item.source} · {item.publishedAt ? new Date(item.publishedAt).toLocaleDateString() : ''}
                          </p>
                        </div>
                        <ExternalLink className="h-3.5 w-3.5 text-slate-500 group-hover:text-blue-400 shrink-0 mt-0.5" />
                      </a>
                    ))}
                  </div>
                </InfoCard>
              </div>
            )}

            <p className="text-center text-slate-600 text-xs mt-6">
              For educational purposes only. Not financial advice.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
