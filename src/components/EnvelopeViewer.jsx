import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Copy, Check, Terminal } from 'lucide-react';
import StatusBadge from './StatusBadge';

export default function EnvelopeViewer({ envelope, title = 'Latest API Response' }) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!envelope) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-sm text-slate-500 dark:text-slate-400">
        No API call executed yet in this panel. Run an action above to inspect the PayEngine response envelope.
      </div>
    );
  }

  const copyTrace = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(envelope, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in restricted contexts
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/80 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            {title}
          </span>
          <StatusBadge status={envelope.status_label} code={envelope.response_code} />
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-md bg-slate-200/80 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-mono text-slate-600 dark:text-slate-300">
            {envelope.source || 'sandbox'}
          </span>
          <button
            type="button"
            onClick={copyTrace}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy JSON'}</span>
          </button>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
          >
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            <span>{expanded ? 'Hide Payload' : 'Raw JSON'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        <div className="rounded-lg bg-white dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 p-2.5">
          <p className="text-slate-400">Response Type</p>
          <p className="font-mono font-medium text-slate-800 dark:text-slate-100 truncate">
            {envelope.response_type}
          </p>
        </div>
        <div className="rounded-lg bg-white dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 p-2.5">
          <p className="text-slate-400">HTTP Status / Code</p>
          <p className="font-mono font-medium text-slate-800 dark:text-slate-100">
            {envelope.response_status} · {envelope.response_code}
          </p>
        </div>
        <div className="rounded-lg bg-white dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 p-2.5">
          <p className="text-slate-400">Request Trace ID</p>
          <p className="font-mono font-medium text-slate-800 dark:text-slate-100 truncate">
            {envelope.request_id}
          </p>
        </div>
      </div>

      <div className="text-xs text-slate-700 dark:text-slate-300">
        <span className="font-semibold">{envelope.response_message}:</span>{' '}
        <span className="text-slate-600 dark:text-slate-400">{envelope.response_description}</span>
      </div>

      {expanded && (
        <pre className="max-h-64 overflow-auto rounded-lg bg-slate-950 p-3 text-xs font-mono text-emerald-300">
          {JSON.stringify(envelope, null, 2)}
        </pre>
      )}
    </div>
  );
}