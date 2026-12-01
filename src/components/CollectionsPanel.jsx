import React, { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  RefreshCw,
  Copy,
  Check,
  ShieldCheck,
  Receipt,
  Clock,
} from 'lucide-react';
import { payengineApi } from '../services/payengineApi';
import {
  formatNaira,
  generateInitiationReference,
} from '../utils/payengineHelpers';
import EnvelopeViewer from './EnvelopeViewer';
import StatusBadge from './StatusBadge';

export default function CollectionsPanel({
  config,
  wallets,
  activeWalletId,
  onSelectWallet,
  cooldownSeconds,
  onCreditWalletBalance,
  onRecordActivity,
}) {
  const [payerName, setPayerName] = useState('Apex Logistics Ltd');
  const [invoiceRef, setInvoiceRef] = useState('INV-2026-084');
  const [amount, setAmount] = useState('45000');
  const [fee, setFee] = useState('100');
  const [narration, setNarration] = useState('Invoice INV-2026-084 Settlement');
  const [reference, setReference] = useState(() => generateInitiationReference());

  const [submitting, setSubmitting] = useState('');
  const [activeOrder, setActiveOrder] = useState(null);
  const [orderHistory, setOrderHistory] = useState([]);
  const [envelope, setEnvelope] = useState(null);
  const [copiedField, setCopiedField] = useState('');

  const selectedWallet =
    wallets.find((w) => w.wallet_id === activeWalletId) || wallets[0] || null;

  useEffect(() => {
    if (!activeOrder?.expiresAt) return;

    const timer = setInterval(() => {
      const remainingMs = new Date(activeOrder.expiresAt).getTime() - Date.now();
      if (remainingMs <= 0) {
        setActiveOrder((prev) =>
          prev ? { ...prev, expired: true, remainingText: 'Expired (30m window closed)' } : null
        );
        clearInterval(timer);
        return;
      }
      const totalSeconds = Math.floor(remainingMs / 1000);
      const mins = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
      const secs = String(totalSeconds % 60).padStart(2, '0');
      setActiveOrder((prev) => (prev ? { ...prev, remainingText: `${mins}:${secs}` } : null));
    }, 1000);

    return () => clearInterval(timer);
  }, [activeOrder?.expiresAt]);

  const copyValue = async (key, text) => {
    try {
      await navigator.clipboard.writeText(String(text));
      setCopiedField(key);
      setTimeout(() => setCopiedField(''), 1500);
    } catch {
      // Ignore clipboard failures in restricted browser frames
    }
  };

  const handleInitiateCollection = async (e) => {
    e.preventDefault();
    if (submitting || cooldownSeconds > 0 || !selectedWallet) return;

    setSubmitting('initiate');
    const refToUse = reference.trim() || generateInitiationReference();
    const numericAmount = Number(amount);
    const numericFee = Number(fee || 0);

    try {
      const res = await payengineApi.initiateCheckout(
        {
          initiation_reference: refToUse,
          fee: numericFee,
          amount: numericAmount,
          wallet_id: selectedWallet.wallet_id,
          narration: narration.trim(),
        },
        config
      );
      setEnvelope(res);

      if (res.response_status === 200) {
        const expiresAt =
          res.data?.expires_at || new Date(Date.now() + 30 * 60 * 1000).toISOString();

        const order = {
          reference: refToUse,
          invoiceRef: invoiceRef.trim(),
          payerName: payerName.trim(),
          amount: numericAmount,
          fee: numericFee,
          narration: narration.trim(),
          wallet: selectedWallet,
          status: res.status_label || 'In Progress',
          code: res.response_code,
          expiresAt,
          expired: false,
          remainingText: '30:00',
          settledRef: '',
        };

        setActiveOrder(order);
        setOrderHistory((prev) => [order, ...prev]);
        setReference(generateInitiationReference());

        onRecordActivity({
          action: `Collection Order Created (${invoiceRef.trim() || 'Checkout'})`,
          reference: refToUse,
          amount: numericAmount,
          status: order.status,
          code: res.response_code,
        });
      }
    } finally {
      setSubmitting('');
    }
  };

  const handleVerifyStatus = async (targetRef) => {
    if (submitting || !targetRef) return;

    setSubmitting('verify');
    try {
      const res = await payengineApi.verifyPaymentStatus(targetRef, config);
      setEnvelope(res);

      const settledTxRef = res.data?.transaction_reference || '';
      const isNowSuccessful = res.status_label === 'Successful';

      const targetOrder =
        (activeOrder?.reference === targetRef ? activeOrder : null) ||
        orderHistory.find((o) => o.reference === targetRef);

      if (isNowSuccessful && targetOrder && targetOrder.status !== 'Successful') {
        onCreditWalletBalance(targetOrder.wallet?.wallet_id, targetOrder.amount);
      }

      setActiveOrder((prev) =>
        prev && prev.reference === targetRef
          ? {
              ...prev,
              status: res.status_label || prev.status,
              code: res.response_code,
              settledRef: settledTxRef || prev.settledRef,
            }
          : prev
      );

      setOrderHistory((prev) =>
        prev.map((item) =>
          item.reference === targetRef
            ? {
                ...item,
                status: res.status_label || item.status,
                code: res.response_code,
                settledRef: settledTxRef || item.settledRef,
              }
            : item
        )
      );

      onRecordActivity({
        action: 'Collection Status Verified',
        reference: settledTxRef || targetRef,
        amount: targetOrder?.amount ?? 0,
        status: res.status_label,
        code: res.response_code,
      });
    } finally {
      setSubmitting('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleInitiateCollection}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <ArrowDownLeft className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Initialize Collection / Checkout Order
              </h2>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                POST /payment.initiate (payment_type: &quot;CHECKOUT&quot;)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Client / Payer Name
              </label>
              <input
                type="text"
                value={payerName}
                onChange={(e) => setPayerName(e.target.value)}
                required
                placeholder="Apex Logistics Ltd"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Invoice / Order ID
              </label>
              <input
                type="text"
                value={invoiceRef}
                onChange={(e) => {
                  setInvoiceRef(e.target.value);
                  setNarration(`Invoice ${e.target.value} Settlement`);
                }}
                placeholder="INV-2026-084"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Destination Collection Wallet
            </label>
            <select
              value={selectedWallet?.wallet_id || ''}
              onChange={(e) => onSelectWallet(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
            >
              {wallets.map((w) => (
                <option key={w.wallet_id} value={w.wallet_id}>
                  {w.account_name} — {w.account_number} ({formatNaira(w.balance ?? 0)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Receivable Amount (NGN)
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Processing Fee (NGN)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Narration
            </label>
            <input
              type="text"
              value={narration}
              onChange={(e) => setNarration(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Initiation Reference (17–18 digits)
              </label>
              <button
                type="button"
                onClick={() => setReference(generateInitiationReference())}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Regenerate</span>
              </button>
            </div>
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting === 'initiate' || cooldownSeconds > 0 || !selectedWallet}
            className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition"
          >
            {cooldownSeconds > 0
              ? `Cooldown Active (${cooldownSeconds}s)`
              : submitting === 'initiate'
              ? 'Initializing Collection...'
              : 'Create Payment Order'}
          </button>
        </form>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Payment Order & Settlement Verification
                  </h3>
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    POST /payment.verifyStatus
                  </p>
                </div>
              </div>
              {activeOrder && (
                <StatusBadge status={activeOrder.status} code={activeOrder.code} />
              )}
            </div>

            {activeOrder ? (
              <>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Client / Invoice:</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {activeOrder.payerName} {activeOrder.invoiceRef ? `(${activeOrder.invoiceRef})` : ''}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Receivable Total:</span>
                    <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                      {formatNaira(activeOrder.amount)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Virtual Account:</span>
                    <span className="font-mono text-slate-800 dark:text-slate-200">
                      {activeOrder.wallet?.account_number} ({activeOrder.wallet?.bank_name || 'BankingComponent MFB'})
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Beneficiary Name:</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {activeOrder.wallet?.account_name}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500 shrink-0">Initiation Ref:</span>
                    <button
                      type="button"
                      onClick={() => copyValue('ref', activeOrder.reference)}
                      className="inline-flex items-center gap-1 font-mono text-slate-800 dark:text-slate-200 hover:text-emerald-600"
                    >
                      <span>{activeOrder.reference}</span>
                      {copiedField === 'ref' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-slate-400" />
                      )}
                    </button>
                  </div>

                  {activeOrder.settledRef && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                        Ledger Tx Ref:
                      </span>
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                        {activeOrder.settledRef}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <Clock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>30-Minute Validity Window:</span>
                  </span>
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                    {activeOrder.remainingText}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      copyValue(
                        'details',
                        `Account: ${activeOrder.wallet?.account_number} | Bank: ${activeOrder.wallet?.bank_name || 'BankingComponent MFB'} | Amount: ${formatNaira(activeOrder.amount)} | Ref: ${activeOrder.reference}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    {copiedField === 'details' ? (
                      <>
                        <Check className="h-4 w-4 text-emerald-500" />
                        <span>Copied Details</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        <span>Copy Virtual Account Details</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleVerifyStatus(activeOrder.reference)}
                    disabled={submitting === 'verify'}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60 transition"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>{submitting === 'verify' ? 'Verifying...' : 'Verify Settlement Status'}</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-sm text-slate-500 dark:text-slate-400">
                Create a payment order on the left to reserve an <code className="font-mono">initiation_reference</code>, display virtual wallet funding details, and poll <code className="font-mono">POST /payment.verifyStatus</code>.
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Manual Status Check by Initiation Reference
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                id="manual-verify-ref"
                placeholder="Enter 17–18 digit initiation_reference"
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={submitting === 'verify'}
                onClick={() => {
                  const inputEl = document.getElementById('manual-verify-ref');
                  if (inputEl?.value.trim()) {
                    handleVerifyStatus(inputEl.value.trim());
                  }
                }}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                Verify
              </button>
            </div>
          </div>
        </div>
      </div>

      {orderHistory.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Initiated Collection Orders ({orderHistory.length})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-4 font-semibold">Client / Invoice</th>
                  <th className="py-2 pr-4 font-semibold">Initiation Ref</th>
                  <th className="py-2 pr-4 font-semibold">Amount</th>
                  <th className="py-2 pr-4 font-semibold">Status</th>
                  <th className="py-2 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {orderHistory.map((ord) => (
                  <tr key={ord.reference} className="text-slate-800 dark:text-slate-200">
                    <td className="py-2.5 pr-4 font-medium">
                      {ord.payerName} {ord.invoiceRef ? `· ${ord.invoiceRef}` : ''}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[11px]">{ord.reference}</td>
                    <td className="py-2.5 pr-4 font-mono">{formatNaira(ord.amount)}</td>
                    <td className="py-2.5 pr-4">
                      <StatusBadge status={ord.status} code={ord.code} />
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleVerifyStatus(ord.reference)}
                        disabled={submitting === 'verify'}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      >
                        Verify
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <EnvelopeViewer envelope={envelope} title="Collections & Verification Response" />
    </div>
  );
}