import React from 'react';
import { CheckCircle2, Clock, Loader2, XCircle } from 'lucide-react';

const STYLE_MAP = {
  Successful: {
    classes:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    Icon: CheckCircle2,
  },
  Pending: {
    classes:
      'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
    Icon: Clock,
  },
  'In Progress': {
    classes:
      'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30',
    Icon: Loader2,
  },
  Failed: {
    classes:
      'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30',
    Icon: XCircle,
  },
};

export default function StatusBadge({ status = 'Pending', code }) {
  const entry = STYLE_MAP[status] || STYLE_MAP.Pending;
  const { classes, Icon } = entry;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${classes}`}
    >
      <Icon
        className={`h-3.5 w-3.5 ${status === 'In Progress' ? 'animate-spin' : ''}`}
      />
      <span>{status}</span>
      {code ? <span className="opacity-75">({code})</span> : null}
    </span>
  );
}