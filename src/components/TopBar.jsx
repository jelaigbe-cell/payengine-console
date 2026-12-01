import React from 'react';
import { Moon, Sun, ShieldCheck, KeyRound, SlidersHorizontal } from 'lucide-react';

export default function TopBar({
  config,
  onChangeConfig,
  darkMode,
  onToggleDarkMode,
  cooldownSeconds,
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-xs font-bold tracking-wider text-white">
                  PE
                </span>
                <div>
                  <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                    PayEngine Console
                  </h1>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    BaaS Core Banking · <span className="font-mono">sandbox.bankingcomponent.com/payengine/v1</span>
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label="Toggle color theme"
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 transition"
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {cooldownSeconds > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                Cooldown: {cooldownSeconds}s
              </span>
            )}

            <label className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs">
              <KeyRound className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={config.apiKey}
                onChange={(e) => onChangeConfig({ ...config, apiKey: e.target.value })}
                placeholder="api-key"
                aria-label="PayEngine API Key"
                className="w-36 sm:w-44 bg-transparent font-mono text-slate-800 dark:text-slate-100 focus:outline-none"
              />
            </label>

            <label className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs">
              <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="password"
                value={config.bearerToken}
                onChange={(e) => onChangeConfig({ ...config, bearerToken: e.target.value })}
                placeholder="Bearer token (optional)"
                aria-label="Bearer Token"
                className="w-32 sm:w-40 bg-transparent font-mono text-slate-800 dark:text-slate-100 focus:outline-none"
              />
            </label>

            <label className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs">
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={config.mode}
                onChange={(e) => onChangeConfig({ ...config, mode: e.target.value })}
                aria-label="Request Mode"
                className="bg-transparent font-medium text-slate-800 dark:text-slate-100 focus:outline-none"
              >
                <option value="hybrid">Hybrid (Live + Fallback)</option>
                <option value="live">Live Sandbox Only</option>
                <option value="simulation">Simulation Mode</option>
              </select>
            </label>

            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label="Toggle color theme"
              className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 transition"
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}