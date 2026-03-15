import React, { useState, useEffect, useCallback } from 'react';
import Navbar from '../components/Navbar';
import StockTable from '../components/StockTable';
import SearchBar from '../components/SearchBar';
import api from '../services/api';

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState('US');
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [watchlistTickers, setWatchlistTickers] = useState([]);

  // Fetch stocks for active tab
  const fetchStocks = useCallback(async (region) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/stocks?region=${region}`);
      setStocks(res.data);
    } catch (err) {
      setError('Failed to load stocks. Please try again.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch user's watchlist
  const fetchWatchlist = useCallback(async () => {
    try {
      const res = await api.get('/watchlist');
      setWatchlistTickers(res.data.tickers || []);
    } catch (err) {
      // Not critical — user may not be logged in or watchlist may be empty
    }
  }, []);

  useEffect(() => {
    fetchStocks(activeTab);
    fetchWatchlist();
  }, [activeTab, fetchStocks, fetchWatchlist]);

  // Handle search
  const handleSearch = useCallback(async (query) => {
    setSearchQuery(query);
    if (!query) { setSearchResults([]); return; }

    setSearchLoading(true);
    try {
      const res = await api.get(`/stocks/search?q=${encodeURIComponent(query)}`);
      setSearchResults(res.data);
    } catch (err) {
      console.error('Search error:', err);
    } finally {
      setSearchLoading(false);
    }
  }, []);

  const handleAddToWatchlist = async (ticker) => {
    try {
      if (watchlistTickers.includes(ticker)) {
        await api.delete('/watchlist/remove', { data: { ticker } });
        setWatchlistTickers((prev) => prev.filter((t) => t !== ticker));
      } else {
        await api.post('/watchlist/add', { ticker });
        setWatchlistTickers((prev) => [...prev, ticker]);
      }
    } catch (err) {
      console.error('Watchlist error:', err);
    }
  };

  const displayStocks = searchQuery ? searchResults : stocks;
  const isLoading = searchQuery ? searchLoading : loading;

  return (
    <div className="min-h-screen bg-slate-950">
      <Navbar />

      {/* Hero */}
      <div className="bg-gradient-to-b from-slate-900 to-slate-950 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <h1 className="text-3xl font-bold text-white mb-2">Stock Analysis Platform</h1>
          <p className="text-slate-400 mb-6">
            AI-powered analysis of US & EU stocks — technical indicators, analyst ratings, and LLM insights.
          </p>
          <SearchBar onSearch={handleSearch} placeholder="Search by ticker or company name..." />
        </div>
      </div>

      {/* Main content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {!searchQuery && (
          /* Tab switcher */
          <div className="flex gap-1 mb-6 bg-slate-800/50 p-1 rounded-lg w-fit">
            {['US', 'EU'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-6 py-2 rounded-md text-sm font-medium transition-all ${
                  activeTab === tab
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab === 'US' ? '🇺🇸 US Stocks' : '🇪🇺 EU Stocks'}
              </button>
            ))}
          </div>
        )}

        {searchQuery && (
          <div className="mb-4 text-slate-400 text-sm">
            Showing results for "<span className="text-white">{searchQuery}</span>"
            {searchResults.length > 0 && ` — ${searchResults.length} found`}
          </div>
        )}

        {error && (
          <div className="mb-4 p-4 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
            {error}
            <button
              onClick={() => fetchStocks(activeTab)}
              className="ml-3 text-blue-400 hover:underline"
            >
              Retry
            </button>
          </div>
        )}

        <StockTable
          stocks={displayStocks}
          loading={isLoading}
          onAddToWatchlist={handleAddToWatchlist}
          watchlistTickers={watchlistTickers}
        />

        <p className="text-center text-slate-600 text-xs mt-6">
          For educational purposes only. Not financial advice.
        </p>
      </div>
    </div>
  );
}
