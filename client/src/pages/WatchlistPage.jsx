import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Star, ArrowRight } from 'lucide-react';
import Navbar from '../components/Navbar';
import StockCard from '../components/StockCard';
import api from '../services/api';

export default function WatchlistPage() {
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchWatchlist = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/watchlist');
      setStocks(res.data.stocks || []);
    } catch (err) {
      setError('Failed to load watchlist.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWatchlist();
  }, [fetchWatchlist]);

  const handleRemove = async (ticker) => {
    try {
      await api.delete('/watchlist/remove', { data: { ticker } });
      setStocks((prev) => prev.filter((s) => s.ticker !== ticker));
    } catch (err) {
      console.error('Remove from watchlist error:', err);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-3 mb-6">
          <Star className="h-6 w-6 text-yellow-400" fill="currentColor" />
          <h1 className="text-2xl font-bold text-white">My Watchlist</h1>
          {!loading && stocks.length > 0 && (
            <span className="text-sm text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
              {stocks.length} stock{stocks.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-36 bg-slate-800 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : stocks.length === 0 ? (
          <div className="text-center py-20">
            <Star className="h-12 w-12 text-slate-700 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-slate-400 mb-2">Your watchlist is empty</h2>
            <p className="text-slate-500 mb-6">Start adding stocks from the dashboard to track them here.</p>
            <Link
              to="/"
              className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-5 py-2.5 rounded-lg text-sm transition-colors"
            >
              Explore Stocks
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {stocks.map((stock) => (
              <StockCard key={stock.ticker} stock={stock} onRemove={handleRemove} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
