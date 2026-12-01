import React, { useEffect, useState } from 'react';
import {
  Send,
  Building2,
  UserCheck,
  Lock,
  RefreshCw,
  Timer,
} from 'lucide-react';
import { payengineApi } from '../services/payengineApi';
import {
  formatNaira,
  generateInitiationReference,
} from '../utils/payengineHelpers';
import EnvelopeViewer from './EnvelopeViewer';
import StatusBadge from './StatusBadge';

export default function BankTransferPanel({
  config,
  wallets,
  activeWalletId,
  onSelectWallet,
  cooldownSeconds,
  onTriggerCooldown,
  onDebitWalletBalance,
  onRecordActivity,
}) {
  const [banks, setBanks] = useState([]);
  const [loadingBanks, setLoadingBanks] = useState(false);

  const [bankCode, setBankCode] = useState('000');
  const [accountNumber, setAccountNumber] = useState('2222222221');
  const [resolvedName, setResolvedName] = useState('');
  const [lookupDone, setLookupDone] = useState(false);

  const [amount, setAmount] = useState('10000');
  const [fee, setFee] = useState('100');
  const [narration, setNarration] = useState('Vendor Payment - Inv 402');
  const [reference, setReference] = useState(() => generateInitiationReference());

  const [stagedTransfer, setStagedTransfer] = useState(null);
  const [transactionPin, setTransactionPin] = useState('1234');

  const [submitting, setSubmitting] = useState('');
  const [envelope, setEnvelope] = useState(null);

  const selectedWallet =
    wallets.find((w) => w.wallet_id === activeWalletId) || wallets[0] || null;

  const loadBanks = async () => {
    setLoadingBanks(true);
    try {
      const res = await payengineApi.getBankList(config);
      if (Array.isArray(res.data) && res.data.length > 0) {
        const normalizedBanks = res.data
          .map((b, idx) => {
            const code = b?.bank_code ?? b?.code ?? b?.nip_code ?? '';
            const name = b?.bank_name ?? b?.name ?? '';
            return {
              bank_code: String(code || `BANK_${idx}`),
              bank_name: String(name || `Bank ${code || idx + 1}`),
            };
          })
          .filter((b) => b.bank_code);

        setBanks(normalizedBanks);
        if (
          normalizedBanks.length > 0 &&
          !normalizedBanks.some((b) => String(b.bank_code) === String(bankCode))
        ) {
          setBankCode(String(normalizedBanks[0].bank_code));
        }
      }
    } finally {
      setLoadingBanks(false);
    }
  };

  useEffect(() => {
    loadBanks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAccountLookup = async () => {
    if (submitting || !bankCode || !accountNumber.trim()) return;
    setSubmitting('lookup');
    setLookupDone(false);

    try {
      const res = await payengineApi.lookupAccountNumber(
        {
          bank_code: String(bankCode),
          account_number: accountNumber.trim(),
        },
        config
      );
      setEnvelope(res);

      if (res.response_status === 200 && res.data?.account_name) {
        setResolvedName(res.data.account_name);
        setLookupDone(true);
      } else {
        setResolvedName('');
      }
    } finally {
      setSubmitting('');
    }
  };

  const handleStageTransfer = async (e) => {
    e.preventDefault();
    if (submitting || cooldownSeconds > 0 || !selectedWallet) return;

    const finalAccountName = resolvedName.trim() || 'Verified Beneficiary';
    const refToUse = reference.trim() || generateInitiationReference();

    setSubmitting('stage');
    try {
      const res = await payengineApi.initiateBankTransfer(
        {
          initiation_reference: refToUse,
          fee: Number(fee || 0),
          amount: Number(amount),
          wallet_id: selectedWallet.wallet_id,
          narration: narration.trim(),
          receiver_bank_code: String(bankCode),
          receiver_account_name: finalAccountName,
          receiver_account_number: accountNumber.trim(),
        },
        config
      );
      setEnvelope(res);

      if (res.source !== 'client-guard') {
        onTriggerCooldown();
      }

      if (res.response_status === 200) {
        setStagedTransfer({
          initiation_reference: refToUse,
          wallet_id: selectedWallet.wallet_id,
          amount: Number(amount),
          fee: Number(fee || 0),
          bank_code: String(bankCode),
          receiver_account_number: accountNumber.trim(),
          receiver_account_name: finalAccountName,
          narration: narration.trim(),
          status: res.status_label || 'Pending',
          code: res.response_code,
          settledReference: '',
        });
        setReference(generateInitiationReference());

        onRecordActivity({
          action: 'Vendor Transfer Staged',
          reference: refToUse,
          amount: Number(amount),
          status: res.status_label || 'Pending',
          code: res.response_code,
        });
      }
    } finally {
      setSubmitting('');
    }
  };

  const handleAuthorizeTransfer = async (e) => {
    e.preventDefault();
    if (submitting || !stagedTransfer || !transactionPin.trim()) return;

    setSubmitting('authorize');
    try {
      const res = await payengineApi.authorizeBankTransfer(
        {
          transaction_pin: transactionPin.trim(),
          initiation_reference: stagedTransfer.initiation_reference,
        },
        config
      );
      setEnvelope(res);

      const settledRef = res.data?.transaction_reference || '';
      if (res.status_label === 'Successful' && stagedTransfer.status !== 'Successful') {
        onDebitWalletBalance(
          stagedTransfer.wallet_id,
          stagedTransfer.amount + stagedTransfer.fee
        );
      }

      setStagedTransfer((prev) =>
        prev
          ? {
            ...prev,
            status: res.status_label || prev.status,
            code: res.response_code,
            settledReference: settledRef,
          }
          : null
      );

      onRecordActivity({
        action: 'Vendor Transfer Settled',
        reference: settledRef || stagedTransfer.initiation_reference,
        amount: stagedTransfer.amount,
        status: res.status_label,
        code: res.response_code,
      });
    } finally {
      setSubmitting('');
    }
  };

  const progressPercent = Math.max(0, Math.min(100, (cooldownSeconds / 11) * 100));

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              11-Second Anti-Duplicate Initiation Cooldown
            </span>
          </div>
          <span
            className={`text-xs font-mono font-semibold ${cooldownSeconds > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-600 dark:text-emerald-400'
              }`}
          >
            {cooldownSeconds > 0 ? `${cooldownSeconds}s remaining` : 'Ready to initiate'}
          </span>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className={`h-full transition-all duration-500 ${cooldownSeconds > 0 ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
            style={{ width: `${cooldownSeconds > 0 ? progressPercent : 100}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleStageTransfer}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Send className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Stage Outbound Bank Transfer
                </h2>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  POST /payment.initiate (payment_type: &quot;BANK_TRANSFER&quot;)
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={loadBanks}
              disabled={loadingBanks}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingBanks ? 'animate-spin' : ''}`} />
              <span>Banks</span>
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Source Disbursement Wallet
            </label>
            <select
              value={selectedWallet?.wallet_id || ''}
              onChange={(e) => onSelectWallet(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
            >
              {wallets.map((w) => (
                <option key={w.wallet_id} value={w.wallet_id}>
                  {w.account_name} — {formatNaira(w.balance ?? 0)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                <Building2 className="h-3.5 w-3.5 text-slate-400" />
                <span>Destination Bank</span>
              </label>
              <select
                value={bankCode}
                onChange={(e) => {
                  setBankCode(e.target.value);
                  setLookupDone(false);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              >
                {banks.map((b, idx) => (
                  <option key={`${b.bank_code}-${idx}`} value={b.bank_code}>
                    {b.bank_name} ({b.bank_code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                10-Digit NUBAN Account
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={10}
                  value={accountNumber}
                  onChange={(e) => {
                    setAccountNumber(e.target.value);
                    setLookupDone(false);
                  }}
                  required
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAccountLookup}
                  disabled={submitting === 'lookup'}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60 transition"
                >
                  <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                  <span>{submitting === 'lookup' ? '...' : 'Resolve'}</span>
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Receiver Account Name {lookupDone ? '(Verified via NUBAN Lookup)' : ''}
            </label>
            <input
              type="text"
              value={resolvedName}
              onChange={(e) => setResolvedName(e.target.value)}
              placeholder="Click Resolve or enter beneficiary account name"
              required
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Amount (NGN)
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
                Fee (NGN)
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
                Initiation Reference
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
            disabled={submitting === 'stage' || cooldownSeconds > 0 || !selectedWallet}
            className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition"
          >
            {cooldownSeconds > 0
              ? `Wait ${cooldownSeconds}s (Cooldown)`
              : submitting === 'stage'
                ? 'Staging Transfer...'
                : 'Stage Bank Transfer'}
          </button>
        </form>

        <form
          onSubmit={handleAuthorizeTransfer}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 flex flex-col justify-between space-y-4"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Step 2: Authorize & Settle Transfer
                  </h3>
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    POST /payment.bankTransfer
                  </p>
                </div>
              </div>
              {stagedTransfer && (
                <StatusBadge status={stagedTransfer.status} code={stagedTransfer.code} />
              )}
            </div>

            {stagedTransfer ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Beneficiary:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {stagedTransfer.receiver_account_name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Account / Bank:</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200">
                    {stagedTransfer.receiver_account_number} ({stagedTransfer.bank_code})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Amount + Fee:</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">
                    {formatNaira(stagedTransfer.amount)} + {formatNaira(stagedTransfer.fee)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 shrink-0">Initiation Ref:</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200 truncate">
                    {stagedTransfer.initiation_reference}
                  </span>
                </div>
                {stagedTransfer.settledReference && (
                  <div className="flex justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                      Transaction Ref:
                    </span>
                    <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                      {stagedTransfer.settledReference}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-sm text-slate-500 dark:text-slate-400">
                Stage a transfer on the left first to reserve an <code className="font-mono">initiation_reference</code>, then enter your transaction PIN here to execute it.
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Transaction PIN (Sandbox default: 1234)
              </label>
              <input
                type="password"
                maxLength={6}
                value={transactionPin}
                onChange={(e) => setTransactionPin(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Encoded with 5 layers of Base64 in non-local/dev environments before sending.
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting === 'authorize' || !stagedTransfer}
            className="w-full rounded-xl bg-slate-900 dark:bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50 transition"
          >
            {submitting === 'authorize' ? 'Authorizing Transfer...' : 'Authorize & Execute Transfer'}
          </button>
        </form>
      </div>

      <EnvelopeViewer envelope={envelope} title="Lookup & Bank Transfer Response" />
    </div>
  );
}