import React, { useState } from 'react';
import { FileSearch, Webhook, Play, Search } from 'lucide-react';
import { payengineApi } from '../services/payengineApi';
import { formatNaira } from '../utils/payengineHelpers';
import EnvelopeViewer from './EnvelopeViewer';
import StatusBadge from './StatusBadge';

export default function LedgerWebhookPanel({
  config,
  activities,
  wallets,
  onCreditWebhook,
  onRecordActivity,
}) {
  const [txRef, setTxRef] = useState('BC233656404D');
  const [submitting, setSubmitting] = useState(false);
  const [envelope, setEnvelope] = useState(null);

  const [filterQuery, setFilterQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const defaultAcct = wallets[0]?.account_number || '1100700609';
  const [webhookAmount, setWebhookAmount] = useState('1700000.0');
  const [senderName, setSenderName] = useState('Pelumi');
  const [senderBank, setSenderBank] = useState('UBA');
  const [recipientName, setRecipientName] = useState('Deborah');
  const [webhookNarration, setWebhookNarration] = useState(
    'T Klassic Venture 3 003949 2057FNBP NG'
  );
  const [lastWebhookEvent, setLastWebhookEvent] = useState(null);

  const handleFindTransaction = async (e) => {
    e.preventDefault();
    if (submitting || !txRef.trim()) return;
    setSubmitting(true);

    try {
      const res = await payengineApi.findTransaction(txRef.trim(), config);
      setEnvelope(res);

      onRecordActivity({
        action: 'Ledger Transaction Lookup',
        reference: txRef.trim(),
        amount: res.data?.amount ?? 0,
        status: res.status_label,
        code: res.response_code,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulateWebhook = (e) => {
    e.preventDefault();
    const numericAmount = Number(webhookAmount) || 0;
    const generatedTxRef = String(Math.floor(10000000000 + Math.random() * 90000000000));
    const sessionId = String(Math.floor(1000000 + Math.random() * 9000000));

    const payload = {
      event: 'events.credit.transaction',
      data: {
        amount: numericAmount,
        account_number: defaultAcct,
        transaction_reference: generatedTxRef,
        transaction_date: new Date().toISOString(),
        description: webhookNarration.trim(),
        narration: webhookNarration.trim(),
        sender_account_number: '1100700609',
        sender_account_name: senderName.trim() || 'Sender',
        sender_bank: senderBank.trim() || 'UBA',
        recipient_account_number: '2105147291',
        recipient_account_Name: recipientName.trim() || 'Merchant',
        session_id: sessionId,
      },
    };

    setLastWebhookEvent(payload);
    onCreditWebhook(payload.data);
    onRecordActivity({
      action: 'Credit Webhook Settled',
      reference: generatedTxRef,
      amount: numericAmount,
      status: 'Successful',
      code: '00',
    });
  };

  const filteredActivities = activities.filter((item) => {
    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    const q = filterQuery.trim().toLowerCase();
    const matchesText =
      !q ||
      item.action.toLowerCase().includes(q) ||
      String(item.reference).toLowerCase().includes(q) ||
      String(item.code).toLowerCase().includes(q);
    return matchesStatus && matchesText;
  });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleFindTransaction}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <FileSearch className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Reconcile Transaction by Reference
              </h2>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                POST /transaction.findTransaction
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Queries full ledger and settlement details using the system-generated <code className="font-mono">transaction_reference</code> rather than the client <code className="font-mono">initiation_reference</code>.
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={txRef}
              onChange={(e) => setTxRef(e.target.value)}
              required
              placeholder="BC233656404D"
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition"
            >
              {submitting ? 'Searching...' : 'Find Ledger Record'}
            </button>
          </div>
        </form>

        <form
          onSubmit={handleSimulateWebhook}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Webhook className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Simulate Inbound Credit Webhook
              </h2>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                event: &quot;events.credit.transaction&quot;
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Amount (NGN)
              </label>
              <input
                type="number"
                step="0.01"
                value={webhookAmount}
                onChange={(e) => setWebhookAmount(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Sender Name
              </label>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Sender Bank
              </label>
              <input
                type="text"
                value={senderBank}
                onChange={(e) => setSenderBank(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Recipient Name
              </label>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Narration / Description
              </label>
              <input
                type="text"
                value={webhookNarration}
                onChange={(e) => setWebhookNarration(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition"
          >
            <Play className="h-4 w-4" />
            <span>Trigger Credit Settlement & Credit Active Wallet</span>
          </button>
        </form>
      </div>

      {lastWebhookEvent && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Last Dispatched Webhook Payload (events.credit.transaction)
          </h3>
          <pre className="max-h-56 overflow-auto rounded-xl bg-slate-950 p-3.5 text-xs font-mono text-emerald-300">
            {JSON.stringify(lastWebhookEvent, null, 2)}
          </pre>
        </div>
      )}

      <EnvelopeViewer envelope={envelope} title="Ledger Reconciliation Response" />

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Session Operations & Settlement Log
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Filter by reference, action, or PayEngine settlement status.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs">
              <Search className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Search reference or action..."
                className="w-40 bg-transparent text-slate-800 dark:text-slate-100 focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="Successful">Successful</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Failed">Failed</option>
            </select>
          </div>
        </div>

        {filteredActivities.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            No matching operations found in the current session log.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-semibold">Action</th>
                  <th className="py-2.5 pr-4 font-semibold">Reference</th>
                  <th className="py-2.5 pr-4 font-semibold">Amount</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 font-semibold">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filteredActivities.map((row) => (
                  <tr key={row.id} className="text-slate-800 dark:text-slate-200">
                    <td className="py-3 pr-4 font-medium">{row.action}</td>
                    <td className="py-3 pr-4 font-mono text-[11px]">{row.reference}</td>
                    <td className="py-3 pr-4 font-mono">
                      {row.amount > 0 ? formatNaira(row.amount) : '—'}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={row.status} code={row.code} />
                    </td>
                    <td className="py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {row.time}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}