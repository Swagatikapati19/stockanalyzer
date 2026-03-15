import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

const GUEST_USER = { name: 'Guest', role: 'guest', isGuest: true };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session on mount
  useEffect(() => {
    const token = localStorage.getItem('token');
    const isGuest = localStorage.getItem('guestSession') === 'true';

    if (isGuest) {
      setUser(GUEST_USER);
      setLoading(false);
    } else if (token) {
      api.get('/auth/profile')
        .then((res) => setUser(res.data))
        .catch(() => localStorage.removeItem('token'))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('token', res.data.token);
    localStorage.removeItem('guestSession');
    setUser(res.data.user);
    return res.data;
  };

  const register = async (name, email, password) => {
    const res = await api.post('/auth/register', { name, email, password });
    localStorage.setItem('token', res.data.token);
    localStorage.removeItem('guestSession');
    setUser(res.data.user);
    return res.data;
  };

  const loginAsGuest = () => {
    localStorage.setItem('guestSession', 'true');
    localStorage.removeItem('token');
    setUser(GUEST_USER);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('guestSession');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, loginAsGuest, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
