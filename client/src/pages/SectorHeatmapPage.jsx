import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ExternalLink, TrendingUp, TrendingDown, RefreshCw, Newspaper, Star, Search, X, Plus } from 'lucide-react';
import Navbar from '../components/Navbar';
import api from '../services/api';
import { formatPrice, formatPercent } from '../lib/utils';

// ── Colour mapping by daily change % ────────────────────────────
function heatColor(change) {
  if (change == null) return { bg: '#1e293b', border: '#334155', text: '#94a3b8', label: '#64748b' };
  if (change >=  3)   return { bg: '#14532d', border: '#166534', text: '#4ade80', label: '#86efac' };
  if (change >=  1.5) return { bg: '#166534', border: '#15803d', text: '#4ade80', label: '#86efac' };
  if (change >=  0.3) return { bg: '#15803d', border: '#16a34a', text: '#bbf7d0', label: '#86efac' };
  if (change >=  0)   return { bg: '#1a3d2b', border: '#065f46', text: '#6ee7b7', label: '#4ade80' };
  if (change >= -0.3) return { bg: '#3d1a1a', border: '#5f2020', text: '#fca5a5', label: '#f87171' };
  if (change >= -1.5) return { bg: '#7f1d1d', border: '#991b1b', text: '#fca5a5', label: '#f87171' };
  if (change >= -3)   return { bg: '#991b1b', border: '#b91c1c', text: '#fef2f2', label: '#fca5a5' };
  return               { bg: '#450a0a', border: '#7f1d1d', text: '#fca5a5', label: '#f87171' };
}

// ── Score badge color ────────────────────────────────────────────
function scoreBadgeClass(score) {
  if (score >= 80) return 'bg-emerald-500/20 text-emerald-400';
  if (score >= 65) return 'bg-green-500/20 text-green-400';
  if (score >= 45) return 'bg-yellow-500/20 text-yellow-400';
  if (score >= 25) return 'bg-orange-500/20 text-orange-400';
  return 'bg-red-500/20 text-red-400';
}

// ── Individual stock tile ────────────────────────────────────────
function StockTile({ stock, flex }) {
  const navigate = useNavigate();
  const c = heatColor(stock.changePercent);

  return (
    <div
      onClick={() => navigate(`/stock/${stock.ticker}`)}
      style={{
        flex,
        minWidth: '80px',
        maxWidth: '180px',
        background: c.bg,
        border: stock.isCustom
          ? '2px solid #fbbf24'   // bright amber — only for user-added stocks
          : `1px solid ${c.border}`,
        boxShadow: stock.isCustom ? '0 0 0 1px #fbbf2440' : undefined,
      }}
      className="rounded-lg p-2.5 cursor-pointer hover:brightness-125 transition-all select-none relative"
      title={`${stock.name} — ${formatPrice(stock.price)} (${formatPercent(stock.changePercent)})${stock.isCustom ? ' · Added by you' : ''}`}
    >
      {/* Star badge — only for user-added (non-hardcoded) stocks */}
      {stock.isCustom && (
        <Star className="absolute top-1 right-1 h-3.5 w-3.5 text-yellow-400 fill-yellow-400 drop-shadow" />
      )}
      <p className="font-bold text-white text-sm leading-tight truncate pr-3">{stock.ticker}</p>
      <p style={{ color: c.text }} className="text-xs font-semibold mt-0.5">
        {formatPercent(stock.changePercent)}
      </p>
      {stock.price != null && (
        <p style={{ color: c.label }} className="text-xs mt-0.5 truncate">
          {formatPrice(stock.price)}
        </p>
      )}
      {stock.score != null && (
        <span className={`mt-1 inline-block text-[10px] px-1.5 py-0.5 rounded-full font-medium ${scoreBadgeClass(stock.score)}`}>
          {stock.score}
        </span>
      )}
    </div>
  );
}

// ── Sector card ──────────────────────────────────────────────────
function SectorCard({ data }) {
  const [showNews, setShowNews] = useState(false);
  const isUp = data.avgChange >= 0;
  const totalCap = data.stocks.reduce((s, st) => s + (st.marketCap || 0), 0);
  const customCount = data.stocks.filter((s) => s.isCustom).length;

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-xl overflow-hidden">
      {/* Sector header */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-800 border-b border-slate-700">
        <div className="flex items-center gap-3">
          <h3 className="font-semibold text-white text-sm">{data.sector}</h3>
          <span className="text-xs text-slate-500">{data.stockCount} stocks</span>
          {customCount > 0 && (
            <span className="text-xs text-yellow-400/80 flex items-center gap-0.5">
              <Star className="h-3 w-3 fill-yellow-400/60" />
              {customCount} custom
            </span>
          )}
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1">
            {isUp
              ? <TrendingUp className="h-3.5 w-3.5 text-green-400" />
              : <TrendingDown className="h-3.5 w-3.5 text-red-400" />
            }
            <span className={`text-sm font-semibold ${isUp ? 'text-green-400' : 'text-red-400'}`}>
              {formatPercent(data.avgChange)} avg
            </span>
          </div>
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${scoreBadgeClass(data.avgScore)}`}>
            Score {data.avgScore}
          </span>
          {data.news?.length > 0 && (
            <button
              onClick={() => setShowNews(!showNews)}
              className="flex items-center gap-1 text-xs text-slate-400 hover:text-blue-400 transition-colors"
            >
              <Newspaper className="h-3.5 w-3.5" />
              {showNews ? 'Hide news' : 'News'}
            </button>
          )}
        </div>
      </div>

      {/* Heatmap tiles */}
      <div className="p-3 flex flex-wrap gap-2">
        {data.stocks.map((stock) => {
          const capShare = totalCap > 0 && stock.marketCap > 0
            ? Math.max(1, Math.round((stock.marketCap / totalCap) * 20))
            : 1;
          return <StockTile key={stock.ticker} stock={stock} flex={capShare} />;
        })}
      </div>

      {/* Sector news */}
      {showNews && data.news?.length > 0 && (
        <div className="border-t border-slate-700 px-4 py-3 space-y-2">
          {data.news.map((item, i) => (
            <a
              key={i}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start gap-2 group"
            >
              <div className="flex-1 min-w-0">
                <p className="text-xs text-slate-300 group-hover:text-white line-clamp-1 leading-tight">
                  {item.headline}
                </p>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  {item.source} · {item.publishedAt ? new Date(item.publishedAt).toLocaleDateString() : ''}
                </p>
              </div>
              <ExternalLink className="h-3 w-3 text-slate-600 group-hover:text-blue-400 shrink-0 mt-0.5" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Add-stock search bar ─────────────────────────────────────────
function AddStockBar({ onAdded }) {
  const [query, setQuery]       = useState('');
  const [results, setResults]   = useState([]);
  const [loading, setLoading]   = useState(false);
  const [adding, setAdding]     = useState(null);
  const [addError, setAddError] = useState('');
  const [open, setOpen]         = useState(false);
  const debounceRef             = useRef(null);
  const wrapperRef              = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleInput = (e) => {
    const q = e.target.value;
    setQuery(q);
    clearTimeout(debounceRef.current);
    if (!q.trim()) { setResults([]); setOpen(false); return; }
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.get(`/stocks/search?q=${encodeURIComponent(q)}`);
        setResults(res.data.slice(0, 6));
        setOpen(true);
      } catch (_) {}
      setLoading(false);
    }, 300);
  };

  const addStock = async (ticker) => {
    setAdding(ticker);
    setAddError('');
    try {
      await api.post('/watchlist/add', { ticker });
      setQuery('');
      setResults([]);
      setOpen(false);
      onAdded();
    } catch (err) {
      setAddError(err?.response?.data?.error || 'Failed to add stock');
    }
    setAdding(null);
  };

  return (
    <div ref={wrapperRef} className="relative">
      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-sm w-64">
        <Search className="h-4 w-4 text-slate-400 shrink-0" />
        <input
          value={query}
          onChange={handleInput}
          placeholder="Add stock to heatmap…"
          className="bg-transparent text-white placeholder-slate-500 outline-none w-full text-sm"
        />
        {query && (
          <button onClick={() => { setQuery(''); setResults([]); setOpen(false); }}>
            <X className="h-3.5 w-3.5 text-slate-500 hover:text-white" />
          </button>
        )}
        {loading && <div className="h-3.5 w-3.5 border-b border-blue-400 rounded-full animate-spin shrink-0" />}
      </div>

      {addError && (
        <p className="absolute top-full mt-1 left-0 text-xs text-red-400 bg-slate-900 border border-red-500/30 rounded px-2 py-1 z-50">
          {addError}
        </p>
      )}

      {!addError && open && results.length > 0 && (
        <div className="absolute top-full mt-1 left-0 w-64 bg-slate-800 border border-slate-700 rounded-lg shadow-xl z-50 overflow-hidden">
          {results.map((r) => (
            <div
              key={r.ticker}
              className="flex items-center justify-between px-3 py-2 hover:bg-slate-700 transition-colors group"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">{r.ticker}</p>
                <p className="text-xs text-slate-400 truncate">{r.name}</p>
              </div>
              <button
                onClick={() => addStock(r.ticker)}
                disabled={adding === r.ticker}
                className="ml-2 shrink-0 flex items-center gap-1 text-xs px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50 transition-colors"
              >
                {adding === r.ticker
                  ? <div className="h-3 w-3 border-b border-white rounded-full animate-spin" />
                  : <Plus className="h-3 w-3" />
                }
                Add
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────
export default function SectorHeatmapPage() {
  const [sectors, setSectors]         = useState([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchSectors = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/stocks/sectors');
      setSectors(res.data);
      setLastUpdated(new Date());
    } catch (err) {
      setError('Failed to load sector data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchSectors(); }, []);

  const totalStocks   = sectors.reduce((s, sec) => s + sec.stockCount, 0);
  const overallChange = sectors.length
    ? (sectors.reduce((s, sec) => s + sec.avgChange * sec.stockCount, 0) / Math.max(totalStocks, 1)).toFixed(2)
    : 0;

  return (
    <div className="min-h-screen bg-slate-950">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Page header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Sector Heatmap</h1>
            <p className="text-slate-400 text-sm mt-1">
              {totalStocks} stocks across {sectors.length} sectors
              {lastUpdated && (
                <span className="ml-2 text-slate-600">· Updated {lastUpdated.toLocaleTimeString()}</span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Overall market direction */}
            {!loading && sectors.length > 0 && (
              <div className="text-right">
                <p className="text-xs text-slate-500">Market avg</p>
                <p className={`text-lg font-bold ${Number(overallChange) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {overallChange > 0 ? '+' : ''}{overallChange}%
                </p>
              </div>
            )}
            <AddStockBar onAdded={fetchSectors} />
            <button
              onClick={fetchSectors}
              disabled={loading}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white text-sm transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-2 mb-5 flex-wrap">
          <span className="text-xs text-slate-500">Performance:</span>
          {[
            { label: '>+3%', bg: '#14532d', text: '#4ade80' },
            { label: '+1.5%', bg: '#166534', text: '#4ade80' },
            { label: '+0.3%', bg: '#15803d', text: '#bbf7d0' },
            { label: '~0%', bg: '#1e293b', text: '#94a3b8' },
            { label: '-0.3%', bg: '#3d1a1a', text: '#fca5a5' },
            { label: '-1.5%', bg: '#7f1d1d', text: '#fca5a5' },
            { label: '<-3%', bg: '#450a0a', text: '#fca5a5' },
          ].map((l) => (
            <span
              key={l.label}
              style={{ background: l.bg, color: l.text, borderColor: l.text + '40' }}
              className="text-xs px-2 py-0.5 rounded border font-medium"
            >
              {l.label}
            </span>
          ))}
          <span className="text-xs text-slate-500 ml-2">Tile size = market cap</span>
          <span className="flex items-center gap-1 text-xs text-slate-500 ml-2">
            <Star className="h-3 w-3 text-yellow-400 fill-yellow-400" /> = your watchlist
          </span>
        </div>

        {error && (
          <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm mb-6">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-36 bg-slate-800 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {sectors.map((sec) => (
              <SectorCard key={sec.sector} data={sec} />
            ))}
          </div>
        )}

        <p className="text-center text-slate-600 text-xs mt-8">
          For educational purposes only. Not financial advice.
        </p>
      </div>
    </div>
  );
}
