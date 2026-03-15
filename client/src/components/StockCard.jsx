import React from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import RatingBadge from './RatingBadge';
import { formatPrice, formatPercent } from '../lib/utils';

export default function StockCard({ stock, onRemove }) {
  const navigate = useNavigate();
  const isPositive = (stock.changePercent || 0) >= 0;

  return (
    <div
      onClick={() => navigate(`/stock/${stock.ticker}`)}
      className="bg-slate-800 border border-slate-700 rounded-xl p-4 cursor-pointer hover:border-blue-500/50 hover:bg-slate-750 transition-all group"
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-white text-lg">{stock.ticker}</span>
            <span className="text-xs text-slate-400 bg-slate-700 px-1.5 py-0.5 rounded">
              {stock.region}
            </span>
          </div>
          <p className="text-slate-400 text-sm truncate max-w-[180px]">{stock.name}</p>
        </div>
        {onRemove && (
          <button
            onClick={(e) => { e.stopPropagation(); onRemove(stock.ticker); }}
            className="text-slate-500 hover:text-red-400 transition-colors p-1 rounded hover:bg-red-400/10"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex items-end justify-between">
        <div>
          <p className="text-xl font-semibold text-white">{formatPrice(stock.price)}</p>
          <p className={`text-sm font-medium ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
            {formatPercent(stock.changePercent)}
          </p>
        </div>
        <RatingBadge recommendation={stock.recommendation} score={stock.score} />
      </div>
    </div>
  );
}
