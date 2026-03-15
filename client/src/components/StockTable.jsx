import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Star, ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react';
import RatingBadge from './RatingBadge';
import { formatPrice, formatPercent, formatNumber } from '../lib/utils';

function SortHeader({ label, field, sortConfig, onSort }) {
  const isActive = sortConfig.field === field;
  return (
    <th
      onClick={() => onSort(field)}
      className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider cursor-pointer hover:text-slate-200 select-none whitespace-nowrap"
    >
      <div className="flex items-center gap-1">
        {label}
        {isActive ? (
          sortConfig.dir === 'asc' ? <ChevronUp className="h-3 w-3 text-blue-400" /> : <ChevronDown className="h-3 w-3 text-blue-400" />
        ) : (
          <ChevronsUpDown className="h-3 w-3 opacity-30" />
        )}
      </div>
    </th>
  );
}

function SkeletonRow() {
  return (
    <tr className="border-b border-slate-700/50">
      {[...Array(7)].map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 bg-slate-700 rounded animate-pulse" style={{ width: `${60 + Math.random() * 40}%` }} />
        </td>
      ))}
    </tr>
  );
}

function getRsiColor(rsi) {
  if (rsi == null) return 'text-slate-400';
  if (rsi < 30) return 'text-green-400 font-semibold';
  if (rsi > 70) return 'text-red-400 font-semibold';
  return 'text-slate-300';
}

export default function StockTable({ stocks = [], loading = false, onAddToWatchlist, watchlistTickers = [] }) {
  const navigate = useNavigate();
  const [sortConfig, setSortConfig] = useState({ field: 'score', dir: 'desc' });

  const handleSort = (field) => {
    setSortConfig((prev) => ({
      field,
      dir: prev.field === field && prev.dir === 'desc' ? 'asc' : 'desc',
    }));
  };

  const sorted = useMemo(() => {
    const arr = [...stocks];
    arr.sort((a, b) => {
      let av = a[sortConfig.field] ?? (sortConfig.field.startsWith('indicators.') ? a.indicators?.[sortConfig.field.split('.')[1]] : null);
      let bv = b[sortConfig.field] ?? (sortConfig.field.startsWith('indicators.') ? b.indicators?.[sortConfig.field.split('.')[1]] : null);
      if (av == null) return 1;
      if (bv == null) return -1;
      return sortConfig.dir === 'asc' ? (av > bv ? 1 : -1) : (av < bv ? 1 : -1);
    });
    return arr;
  }, [stocks, sortConfig]);

  if (!loading && stocks.length === 0) {
    return (
      <div className="text-center py-16 text-slate-400">
        <p className="text-lg">No stocks found</p>
        <p className="text-sm mt-1">Try adjusting your search or filters</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-700">
      <table className="w-full text-sm">
        <thead className="bg-slate-800/80">
          <tr>
            <SortHeader label="Stock" field="ticker" sortConfig={sortConfig} onSort={handleSort} />
            <SortHeader label="Price" field="price" sortConfig={sortConfig} onSort={handleSort} />
            <SortHeader label="RSI" field="rsi" sortConfig={sortConfig} onSort={handleSort} />
            <th className="px-4 py-3 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">MACD</th>
            <SortHeader label="Score" field="score" sortConfig={sortConfig} onSort={handleSort} />
            <SortHeader label="Volume" field="volume" sortConfig={sortConfig} onSort={handleSort} />
            <th className="px-4 py-3 text-center text-xs font-medium text-slate-400 uppercase tracking-wider">Watch</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-700/50">
          {loading
            ? [...Array(8)].map((_, i) => <SkeletonRow key={i} />)
            : sorted.map((stock) => {
                const isPositive = (stock.changePercent || 0) >= 0;
                const inWatchlist = watchlistTickers.includes(stock.ticker);

                return (
                  <tr
                    key={stock.ticker}
                    onClick={() => navigate(`/stock/${stock.ticker}`)}
                    className="bg-slate-900 hover:bg-slate-800/60 cursor-pointer transition-colors"
                  >
                    {/* Ticker + Name */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div>
                          <p className="font-semibold text-white">{stock.ticker}</p>
                          <p className="text-xs text-slate-400 truncate max-w-[140px]">{stock.name}</p>
                        </div>
                        {stock.exchange && (
                          <span className="text-xs text-slate-500 bg-slate-800 border border-slate-700 px-1.5 py-0.5 rounded hidden sm:inline">
                            {stock.exchange}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Price */}
                    <td className="px-4 py-3">
                      <p className="text-white font-medium">{formatPrice(stock.price)}</p>
                      <p className={`text-xs ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
                        {formatPercent(stock.changePercent)}
                      </p>
                    </td>

                    {/* RSI */}
                    <td className="px-4 py-3">
                      <span className={getRsiColor(stock.indicators?.rsi)}>
                        {stock.indicators?.rsi != null ? stock.indicators.rsi.toFixed(1) : 'N/A'}
                      </span>
                      {stock.indicators?.rsi != null && (
                        <p className="text-xs text-slate-500">
                          {stock.indicators.rsi < 30 ? 'Oversold' : stock.indicators.rsi > 70 ? 'Overbought' : 'Neutral'}
                        </p>
                      )}
                    </td>

                    {/* MACD */}
                    <td className="px-4 py-3">
                      {stock.indicators?.macd?.trend ? (
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                          stock.indicators.macd.trend === 'bullish'
                            ? 'bg-green-500/20 text-green-400'
                            : 'bg-red-500/20 text-red-400'
                        }`}>
                          {stock.indicators.macd.trend === 'bullish' ? 'Bullish' : 'Bearish'}
                        </span>
                      ) : (
                        <span className="text-slate-500">N/A</span>
                      )}
                    </td>

                    {/* Score + Recommendation */}
                    <td className="px-4 py-3">
                      <RatingBadge recommendation={stock.recommendation} score={stock.score} />
                    </td>

                    {/* Volume */}
                    <td className="px-4 py-3 text-slate-300">
                      {formatNumber(stock.volume)}
                    </td>

                    {/* Watchlist button */}
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddToWatchlist && onAddToWatchlist(stock.ticker);
                        }}
                        className={`p-1.5 rounded-full transition-all ${
                          inWatchlist
                            ? 'text-yellow-400 hover:text-yellow-300'
                            : 'text-slate-500 hover:text-yellow-400'
                        }`}
                        title={inWatchlist ? 'In watchlist' : 'Add to watchlist'}
                      >
                        <Star className="h-4 w-4" fill={inWatchlist ? 'currentColor' : 'none'} />
                      </button>
                    </td>
                  </tr>
                );
              })}
        </tbody>
      </table>
    </div>
  );
}
