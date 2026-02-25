import React, { useState, useEffect } from 'react';
import { api } from '../api';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { ArrowLeft, Download, RefreshCw, TrendingUp, Users, CheckCircle, Clock, Building2, MapPin } from 'lucide-react';

export function AnalyticsDashboard({ extension, onBack }) {
  const [stats, setStats] = useState(null);
  const [dailyStats, setDailyStats] = useState(null);
  const [comboProgress, setComboProgress] = useState(null);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    fetchAllData();
  }, [extension.userId]);

  useEffect(() => {
    if (stats) {
      fetchDailyData();
    }
  }, [selectedDate, stats]);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [statsData, comboData] = await Promise.all([
        api.getUserStats(extension.userId),
        api.getAllComboProgress(extension.userId),
      ]);
      setStats(statsData);
      setComboProgress(comboData);
    } catch (error) {
      console.error('Error fetching data:', error);
    }
    setLoading(false);
  };

  const fetchDailyData = async () => {
    try {
      const dailyData = await api.getDailyRequests(extension.userId, selectedDate);
      setDailyStats(dailyData);
    } catch (error) {
      console.error('Error fetching daily data:', error);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchAllData();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
        <div className="text-center">
          <div className="h-12 w-12 rounded-full border-4 border-purple-500/30 border-t-purple-500 animate-spin mx-auto mb-4" />
          <p className="text-slate-400">Loading analytics...</p>
        </div>
      </div>
    );
  }

  const overallStats = stats?.overall || {};
  const topCompanies = stats?.top_companies || [];
  const topLocations = stats?.top_locations || [];
  const dailyBreakdown = stats?.daily_breakdown || [];
  const combos = comboProgress?.combos || [];
  const dailyRequests = dailyStats?.requests || [];

  const statCards = [
    {
      title: 'Total Contacts',
      value: overallStats.total || 0,
      icon: Users,
      color: 'cyan',
      subtext: `${overallStats.unique_companies || 0} companies`,
    },
    {
      title: 'Accepted',
      value: overallStats.accepted || 0,
      icon: CheckCircle,
      color: 'green',
      subtext: `Success rate: ${overallStats.success_rate || 0}%`,
    },
    {
      title: 'Pending',
      value: overallStats.pending || 0,
      icon: Clock,
      color: 'amber',
      subtext: `${overallStats.sent_today || 0} sent today`,
    },
    {
      title: 'Success Rate',
      value: `${overallStats.success_rate || 0}%`,
      icon: TrendingUp,
      color: 'purple',
      subtext: `${overallStats.accepted || 0} of ${overallStats.total || 0}`,
    },
  ];

  const pieData = [
    { name: 'Accepted', value: overallStats.accepted || 0, color: '#22c55e' },
    { name: 'Pending', value: overallStats.pending || 0, color: '#f59e0b' },
    { name: 'Not Sent', value: Math.max(0, (overallStats.total || 0) - (overallStats.sent_today || 0)), color: '#ef4444' },
  ].filter(item => item.value > 0);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      {/* Animated background */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 h-80 w-80 rounded-full bg-purple-600/20 blur-3xl animate-pulse" />
        <div className="absolute top-1/2 -left-40 h-80 w-80 rounded-full bg-cyan-600/20 blur-3xl animate-pulse delay-1000" />
      </div>

      <div className="relative z-10">
        {/* Header */}
        <header className="border-b border-slate-800/50 bg-slate-900/30 backdrop-blur-md sticky top-0 z-20">
          <div className="mx-auto max-w-7xl px-6 py-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-4">
                <button
                  onClick={onBack}
                  className="p-2 rounded-lg hover:bg-slate-800/50 transition-colors"
                >
                  <ArrowLeft className="h-6 w-6 text-slate-400" />
                </button>
                <div>
                  <h1 className="text-3xl font-bold text-white">{extension.name}</h1>
                  <p className="text-slate-400 text-sm mt-1">{extension.description}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="p-2 rounded-lg hover:bg-slate-800/50 transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`h-6 w-6 text-slate-400 ${refreshing ? 'animate-spin' : ''}`} />
                </button>
                <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 text-white font-semibold hover:shadow-lg hover:shadow-purple-600/50 transition-all duration-300">
                  <Download className="h-5 w-5" />
                  Export
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-4 border-t border-slate-800/50 pt-4">
              {['overview', 'daily', 'combos', 'insights'].map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-4 py-2 rounded-lg font-medium transition-all ${
                    activeTab === tab
                      ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto max-w-7xl px-6 py-12">
          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <>
              {/* Stats Cards */}
              <div className="grid gap-6 mb-8 md:grid-cols-2 lg:grid-cols-4">
                {statCards.map((card, idx) => (
                  <div
                    key={idx}
                    className="group relative overflow-hidden rounded-xl border border-slate-800 bg-gradient-to-br from-slate-900/80 to-slate-800/50 p-6 backdrop-blur-sm hover:border-slate-700 transition-all duration-300"
                  >
                    <div className="relative z-10">
                      <div className="flex items-start justify-between mb-4">
                        <h3 className="text-sm font-medium text-slate-400">{card.title}</h3>
                        <div className={`p-2 rounded-lg bg-${card.color}-500/20`}>
                          <card.icon className={`h-5 w-5 text-${card.color}-400`} />
                        </div>
                      </div>

                      <div className="mb-4">
                        <p className="text-3xl font-bold text-white">{card.value}</p>
                        <p className={`text-xs mt-2 text-${card.color}-400`}>{card.subtext}</p>
                      </div>

                      <div className="h-1 w-full bg-slate-700 rounded-full overflow-hidden">
                        <div className={`h-full w-3/4 bg-gradient-to-r from-${card.color}-500 to-transparent`} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Charts Section */}
              <div className="grid gap-6 mb-8 lg:grid-cols-3">
                {/* Line Chart - Daily Breakdown */}
                <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-gradient-to-br from-slate-900/80 to-slate-800/50 p-6 backdrop-blur-sm">
                  <h2 className="text-lg font-semibold text-white mb-6">Activity Trend (Last 30 Days)</h2>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={dailyBreakdown}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis stroke="#94a3b8" />
                      <YAxis stroke="#94a3b8" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#1e293b',
                          border: '1px solid #475569',
                          borderRadius: '8px',
                        }}
                        labelStyle={{ color: '#f1f5f9' }}
                      />
                      <Line type="monotone" dataKey="total" stroke="#a78bfa" strokeWidth={3} dot={{ fill: '#a78bfa' }} />
                      <Line type="monotone" dataKey="accepted" stroke="#22c55e" strokeWidth={3} dot={{ fill: '#22c55e' }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                {/* Pie Chart */}
                {pieData.length > 0 && (
                  <div className="rounded-xl border border-slate-800 bg-gradient-to-br from-slate-900/80 to-slate-800/50 p-6 backdrop-blur-sm">
                    <h2 className="text-lg font-semibold text-white mb-6">Status Distribution</h2>
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={2}
                          dataKey="value"
                        >
                          {pieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#1e293b',
                            border: '1px solid #475569',
                            borderRadius: '8px',
                          }}
                          labelStyle={{ color: '#f1f5f9' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="mt-4 space-y-2">
                      {pieData.map((item) => (
                        <div key={item.name} className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-2">
                            <div className="h-3 w-3 rounded-full" style={{ backgroundColor: item.color }} />
                            <span className="text-slate-400">{item.name}</span>
                          </div>
                          <span className="font-semibold text-white">{item.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Top Companies & Locations */}
              <div className="grid gap-6 mb-8 lg:grid-cols-2">
                {/* Companies */}
                {topCompanies.length > 0 && (
                  <div className="rounded-xl border border-slate-800 bg-gradient-to-br from-slate-900/80 to-slate-800/50 p-6 backdrop-blur-sm">
                    <div className="flex items-center gap-2 mb-6">
                      <Building2 className="h-5 w-5 text-pink-400" />
                      <h2 className="text-lg font-semibold text-white">Top Companies</h2>
                    </div>
                    <div className="space-y-3">
                      {topCompanies.slice(0, 10).map((company, idx) => (
                        <div key={idx} className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg">
                          <span className="text-slate-300">{company.company}</span>
                          <span className="px-3 py-1 rounded-full bg-pink-500/20 text-pink-400 font-semibold text-sm">{company.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Locations */}
                {topLocations.length > 0 && (
                  <div className="rounded-xl border border-slate-800 bg-gradient-to-br from-slate-900/80 to-slate-800/50 p-6 backdrop-blur-sm">
                    <div className="flex items-center gap-2 mb-6">
                      <MapPin className="h-5 w-5 text-cyan-400" />
                      <h2 className="text-lg font-semibold text-white">Top Locations</h2>
                    </div>
                    <div className="space-y-3">
                      {topLocations.slice(0, 10).map((location, idx) => (
                        <div key={idx} className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg">
                          <span className="text-slate-300">{location.location}</span>
                          <span className="px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-400 font-semibold text-sm">{location.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* DAILY TAB */}
          {activeTab === 'daily' && (
            <div className="rounded-xl border border-slate-800 bg-gradient-to-br from-slate-900/80 to-slate-800/50 p-6 backdrop-blur-sm">
              <div className="mb-6 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-white">Requests Sent Today</h2>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-white border border-slate-700 focus:border-purple-500 focus:outline-none"
                />
              </div>

              {dailyStats && (
                <div className="mb-6 grid gap-4 grid-cols-3">
                  <div className="bg-slate-800/50 p-4 rounded-lg">
                    <p className="text-slate-400 text-sm">Total Sent</p>
                    <p className="text-2xl font-bold text-white mt-1">{dailyStats.stats?.total || 0}</p>
                  </div>
                  <div className="bg-slate-800/50 p-4 rounded-lg">
                    <p className="text-slate-400 text-sm">Accepted</p>
                    <p className="text-2xl font-bold text-green-400 mt-1">{dailyStats.stats?.accepted || 0}</p>
                  </div>
                  <div className="bg-slate-800/50 p-4 rounded-lg">
                    <p className="text-slate-400 text-sm">Pending</p>
                    <p className="text-2xl font-bold text-amber-400 mt-1">{dailyStats.stats?.pending || 0}</p>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-700">
                      <th className="text-left py-3 px-4 text-slate-400 font-medium">Name</th>
                      <th className="text-left py-3 px-4 text-slate-400 font-medium">Company</th>
                      <th className="text-left py-3 px-4 text-slate-400 font-medium">Location</th>
                      <th className="text-left py-3 px-4 text-slate-400 font-medium">Status</th>
                      <th className="text-left py-3 px-4 text-slate-400 font-medium">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/50">
                    {dailyRequests.length > 0 ? (
                      dailyRequests.map((request, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-3 px-4 text-white">{request.profile_name}</td>
                          <td className="py-3 px-4 text-slate-400">{request.company || '—'}</td>
                          <td className="py-3 px-4 text-slate-400">{request.location || '—'}</td>
                          <td className="py-3 px-4">
                            <span className={`inline-block px-2 py-1 rounded-full text-xs font-semibold ${
                              request.connection_accepted
                                ? 'bg-green-500/20 text-green-400'
                                : 'bg-amber-500/20 text-amber-400'
                            }`}>
                              {request.connection_accepted ? 'Accepted' : 'Sent'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-400 text-xs">
                            {new Date(request.date_time_of_sending).toLocaleTimeString()}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="5" className="py-6 px-4 text-center text-slate-400">
                          No requests sent on {selectedDate}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* COMBOS TAB */}
          {activeTab === 'combos' && (
            <div className="rounded-xl border border-slate-800 bg-gradient-to-br from-slate-900/80 to-slate-800/50 p-6 backdrop-blur-sm">
              <h2 className="text-lg font-semibold text-white mb-6">Industry Combo Progress</h2>
              <div className="space-y-4">
                {combos.length > 0 ? (
                  combos.map((combo, idx) => (
                    <div key={idx} className="border border-slate-700 rounded-lg p-4 hover:border-purple-500/50 transition-colors">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <p className="font-semibold text-white">{combo.combo}</p>
                          <p className="text-sm text-slate-400 mt-1">Pages visited: {combo.page_count}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-2xl font-bold text-purple-400">{combo.page_count}</p>
                          <p className="text-xs text-slate-400 mt-1">
                            {new Date(combo.last_visited).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {combo.visited_pages.slice(0, 10).map((page, pidx) => (
                          <span
                            key={pidx}
                            className="px-2 py-1 bg-purple-500/20 text-purple-300 rounded text-xs font-medium"
                          >
                            Page {page}
                          </span>
                        ))}
                        {combo.visited_pages.length > 10 && (
                          <span className="px-2 py-1 bg-slate-700 text-slate-300 rounded text-xs font-medium">
                            +{combo.visited_pages.length - 10} more
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-400 text-center py-8">No combo progress tracked yet</p>
                )}
              </div>
            </div>
          )}

          {/* INSIGHTS TAB */}
          {activeTab === 'insights' && (
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Key Metrics */}
              <div className="rounded-xl border border-slate-800 bg-gradient-to-br from-slate-900/80 to-slate-800/50 p-6 backdrop-blur-sm">
                <h2 className="text-lg font-semibold text-white mb-6">Key Metrics</h2>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg">
                    <span className="text-slate-300">First Request Date</span>
                    <span className="font-semibold text-white">
                      {overallStats.first_request
                        ? new Date(overallStats.first_request).toLocaleDateString()
                        : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg">
                    <span className="text-slate-300">Last Request Date</span>
                    <span className="font-semibold text-white">
                      {overallStats.last_request
                        ? new Date(overallStats.last_request).toLocaleDateString()
                        : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg">
                    <span className="text-slate-300">Unique Companies</span>
                    <span className="font-semibold text-white">{overallStats.unique_companies || 0}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg">
                    <span className="text-slate-300">Unique Locations</span>
                    <span className="font-semibold text-white">{overallStats.unique_locations || 0}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg">
                    <span className="text-slate-300">Sent Today</span>
                    <span className="font-semibold text-blue-400">{overallStats.sent_today || 0}</span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-lg">
                    <span className="text-slate-300">Sent Earlier</span>
                    <span className="font-semibold text-amber-400">{overallStats.sent_earlier || 0}</span>
                  </div>
                </div>
              </div>

              {/* Insights Summary */}
              <div className="rounded-xl border border-slate-800 bg-gradient-to-br from-slate-900/80 to-slate-800/50 p-6 backdrop-blur-sm">
                <h2 className="text-lg font-semibold text-white mb-6">Insights</h2>
                <div className="space-y-4 text-sm text-slate-300">
                  <div className="p-3 bg-purple-500/10 border border-purple-500/30 rounded-lg">
                    <p className="font-semibold text-purple-300 mb-1">Success Rate</p>
                    <p>You have a {overallStats.success_rate || 0}% success rate. {
                      overallStats.success_rate > 50 
                        ? 'Excellent networking!' 
                        : 'Keep building your network!'
                    }</p>
                  </div>
                  <div className="p-3 bg-cyan-500/10 border border-cyan-500/30 rounded-lg">
                    <p className="font-semibold text-cyan-300 mb-1">Most Active Company</p>
                    <p>{topCompanies[0]?.company || 'N/A'} with {topCompanies[0]?.count || 0} contacts</p>
                  </div>
                  <div className="p-3 bg-green-500/10 border border-green-500/30 rounded-lg">
                    <p className="font-semibold text-green-300 mb-1">Top Location</p>
                    <p>{topLocations[0]?.location || 'N/A'} with {topLocations[0]?.count || 0} contacts</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
