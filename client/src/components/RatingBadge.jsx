import React from 'react';
import { cn } from '../lib/utils';

const RATING_STYLES = {
  'Strong Buy': 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
  'Buy': 'bg-green-500/20 text-green-400 border-green-500/40',
  'Hold': 'bg-yellow-500/20 text-yellow-400 border-yellow-500/40',
  'Sell': 'bg-orange-500/20 text-orange-400 border-orange-500/40',
  'Strong Sell': 'bg-red-500/20 text-red-400 border-red-500/40',
};

export default function RatingBadge({ recommendation, score, size = 'sm' }) {
  const style = RATING_STYLES[recommendation] || 'bg-slate-500/20 text-slate-400 border-slate-500/40';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 border rounded-full font-medium',
        size === 'sm' ? 'text-xs px-2.5 py-1' : 'text-sm px-3 py-1.5',
        style
      )}
    >
      {recommendation || 'N/A'}
      {score != null && (
        <span className="opacity-75 font-normal">({score})</span>
      )}
    </span>
  );
}
