import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { TrendingUp, ArrowLeft, Copy, Check } from 'lucide-react';
import api from '../services/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resetUrl, setResetUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      if (res.data.resetUrl) {
        setResetUrl(res.data.resetUrl);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(resetUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 text-white font-bold text-2xl mb-2">
            <TrendingUp className="h-7 w-7 text-blue-400" />
            StockAnalyzer
          </div>
          <p className="text-slate-400 text-sm">Reset your password</p>
        </div>

        <div className="bg-slate-900 border border-slate-700 rounded-2xl p-8">
          {!resetUrl ? (
            <>
              {error && (
                <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
                  {error}
                </div>
              )}

              <p className="text-slate-400 text-sm mb-5">
                Enter your email address and we'll generate a password reset link for you.
              </p>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-600 text-slate-100 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder-slate-500"
                    placeholder="you@example.com"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-lg py-2.5 text-sm transition-colors"
                >
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                      Generating link...
                    </span>
                  ) : 'Send Reset Link'}
                </button>
              </form>
            </>
          ) : (
            <div className="space-y-4">
              <div className="p-3 bg-green-500/10 border border-green-500/30 rounded-lg text-green-400 text-sm">
                Reset link generated successfully.
              </div>

              <p className="text-slate-400 text-sm">
                Use the link below to reset your password. It expires in <span className="text-slate-300 font-medium">1 hour</span>.
              </p>

              <div className="bg-slate-800 border border-slate-600 rounded-lg p-3 flex items-center gap-2">
                <p className="text-blue-400 text-xs break-all flex-1">{resetUrl}</p>
                <button
                  onClick={handleCopy}
                  className="shrink-0 text-slate-400 hover:text-slate-200 transition-colors"
                  title="Copy link"
                >
                  {copied ? <Check className="h-4 w-4 text-green-400" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>

              <Link
                to={resetUrl.replace(window.location.origin, '')}
                className="block w-full text-center bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg py-2.5 text-sm transition-colors"
              >
                Go to Reset Page
              </Link>
            </div>
          )}
        </div>

        <p className="text-center text-slate-400 text-sm mt-6">
          <Link to="/login" className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 font-medium">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
