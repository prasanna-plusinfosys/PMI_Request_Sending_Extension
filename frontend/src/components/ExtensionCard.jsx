import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { Activity, Users, CheckCircle, TrendingUp, Clock } from 'lucide-react';

export function ExtensionCard({ extension, onSelect }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      const data = await api.getUserStats(extension.userId);
      setStats(data.overall);
      setLoading(false);
         console.log('stats', data.overall);
    };
    fetchStats();
 
    // Refresh every 30 seconds
    const interval = setInterval(fetchStats, 30000);
    return () => clearInterval(interval);
  }, [extension.userId]);

  const successRate = stats?.success_rate || 0;

  return (
    <div
      onClick={() => onSelect(extension)}
      className="group relative cursor-pointer overflow-hidden rounded-xl border border-purple-500/30 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-6 transition-all duration-500 hover:border-purple-400 hover:shadow-lg hover:shadow-purple-500/20"
    >
      {/* Animated background gradient */}
      <div className="absolute inset-0 bg-gradient-to-r from-purple-600/0 via-purple-600/0 to-purple-600/0 opacity-0 transition-opacity duration-500 group-hover:opacity-10" />

      <div className="relative z-10">
        {/* Header */}
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h3 className="text-xl font-bold text-white">{extension.name}</h3>
            <p className="mt-1 text-sm text-purple-200/60">{extension.description}</p>
          </div>
          <div className="rounded-lg bg-purple-500/20 p-3">
            <Activity className="h-6 w-6 text-purple-400" />
          </div>
        </div>

        {/* Stats Grid */}
        {loading ? (
          <div className="space-y-2">
            <div className="h-4 w-full animate-pulse rounded bg-slate-700" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-slate-700" />
          </div>
        ) : stats ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-slate-800/50 p-3">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-cyan-400" />
                  <span className="text-xs text-slate-400">Total Contacts</span>
                </div>
                <p className="mt-1 text-lg font-bold text-white">{stats.total}</p>
              </div>

              <div className="rounded-lg bg-slate-800/50 p-3">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-400" />
                  <span className="text-xs text-slate-400">Accepted</span>
                </div>
                <p className="mt-1 text-lg font-bold text-green-400">{stats.accepted}</p>
              </div>

              <div className="rounded-lg bg-slate-800/50 p-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-blue-400" />
                  <span className="text-xs text-slate-400">Success Rate</span>
                </div>
                <p className="mt-1 text-lg font-bold text-blue-400">{stats.success_rate}%</p>
              </div>

              <div className="rounded-lg bg-slate-800/50 p-3">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-400" />
                  <span className="text-xs text-slate-400">Sent Today</span>
                </div>
                <p className="mt-1 text-lg font-bold text-amber-400">{stats.sent_today}</p>
              </div>
            </div>

            <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-slate-700">
              <div
                className="h-full bg-gradient-to-r from-purple-500 via-pink-500 to-cyan-500 transition-all duration-500"
                style={{
                  width: `${successRate}%`,
                }}
              />
            </div>
          </div>
        ) : null}

        {/* Footer */}
        <div className="mt-6 flex items-center justify-between">
          <span className="text-xs text-slate-400">Click to view details</span>
          <svg
            className="h-5 w-5 text-purple-400 transition-transform duration-500 group-hover:translate-x-1"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
