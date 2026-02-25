import React from 'react';
import { ExtensionCard } from './ExtensionCard';
import { Zap, Settings, Bell } from 'lucide-react';

export function ExtensionManager({ extensions, onSelectExtension }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      {/* Animated background elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 h-80 w-80 rounded-full bg-purple-600/20 blur-3xl animate-pulse" />
        <div className="absolute top-1/2 -left-40 h-80 w-80 rounded-full bg-cyan-600/20 blur-3xl animate-pulse delay-1000" />
        <div className="absolute bottom-0 right-1/3 h-80 w-80 rounded-full bg-pink-600/20 blur-3xl animate-pulse delay-500" />
      </div>

      {/* Content */}
      <div className="relative z-10">
        {/* Header */}
        <header className="border-b border-slate-800/50 bg-slate-900/30 backdrop-blur-md">
          <div className="mx-auto max-w-7xl px-6 py-8">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500">
                    <Zap className="h-6 w-6 text-white" />
                  </div>
                  <h1 className="text-4xl font-bold bg-gradient-to-r from-purple-400 via-pink-400 to-cyan-400 bg-clip-text text-transparent">
                    Extension Hub
                  </h1>
                </div>
                <p className="text-slate-400">Manage and monitor all your automation extensions</p>
              </div>

              <div className="flex items-center gap-4">
                <button className="p-2 rounded-lg hover:bg-slate-800/50 transition-colors">
                  <Bell className="h-6 w-6 text-slate-400 hover:text-slate-200" />
                </button>
                <button className="p-2 rounded-lg hover:bg-slate-800/50 transition-colors">
                  <Settings className="h-6 w-6 text-slate-400 hover:text-slate-200" />
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Extensions Grid */}
        <main className="mx-auto max-w-7xl px-6 py-12">
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-slate-200 mb-2">Active Extensions</h2>
            <p className="text-slate-400 text-sm">You have {extensions.length} active extension{extensions.length !== 1 ? 's' : ''}</p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {extensions.map((extension) => (
              <ExtensionCard
                key={extension.id}
                extension={extension}
                onSelect={onSelectExtension}
              />
            ))}
          </div>

          {/* Empty state fallback */}
          {extensions.length === 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-12 text-center">
              <Zap className="mx-auto h-12 w-12 text-slate-600 mb-4" />
              <h3 className="text-xl font-semibold text-slate-300 mb-2">No Extensions</h3>
              <p className="text-slate-400">Add your first extension to get started</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
