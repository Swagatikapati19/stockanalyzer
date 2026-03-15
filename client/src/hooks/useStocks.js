import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';

export function useStocks(region = 'US') {
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetch = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/stocks?region=${region}`);
      setStocks(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load stocks');
    } finally {
      setLoading(false);
    }
  }, [region]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { stocks, loading, error, refresh: fetch };
}
