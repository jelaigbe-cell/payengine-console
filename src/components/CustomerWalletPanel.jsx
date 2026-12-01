import React, { useState } from 'react';
import { UserPlus, Search, Wallet, Check, Sparkles } from 'lucide-react';
import { payengineApi } from '../services/payengineApi';
import { formatNaira } from '../utils/payengineHelpers';
import EnvelopeViewer from './EnvelopeViewer';

const INITIAL_CUSTOMER_FORM = {
  first_name: '',
  middle_name: '',
  last_name: '',
  email: '',
  phone_number: '',
  gender: 'male',
  date_of_birth: '1992-04-18',
  bvn: '',
  nin: '',
};

export default function CustomerWalletPanel({
  config,
  wallets,
  activeWalletId,
  onSelectWallet,
  onAddWallets,
  onRecordActivity,
}) {
  const [form, setForm] = useState(INITIAL_CUSTOMER_FORM);
  const [lookupId, setLookupId] = useState('CUS-8829104A');
  const [walletAccountName, setWalletAccountName] = useState('');
  const [walletCustomerId, setWalletCustomerId] = useState('CUS-8829104A');
  const [submitting, setSubmitting] = useState('');
  const [envelope, setEnvelope] = useState(null);
  const [copiedId, setCopiedId] = useState('');

  const handleField = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const fillSampleCustomer = () => {
    const stamp = String(Date.now()).slice(-6);
    setForm({
      first_name: 'Tunde',
      middle_name: 'Ade',
      last_name: 'Bakare',
      email: `tunde.${stamp}@enterprise.ng`,
      phone_number: `080${Math.floor(10000000 + Math.random() * 90000000)}`,
      gender: 'male',
      date_of_birth: '1992-04-18',
      bvn: `22${Math.floor(100000000 + Math.random() * 900000000)}`,
      nin: `10${Math.floor(100000000 + Math.random() * 900000000)}`,
    });
  };

  const handleCreateCustomer = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting('create-customer');

    try {
      const res = await payengineApi.createCustomer(form, config);
      setEnvelope(res);

      if (res.response_status === 200 && res.data) {
        const createdCustomerId = res.data.customer_id;
        if (createdCustomerId) {
          setLookupId(createdCustomerId);
          setWalletCustomerId(createdCustomerId);
        }
        if (res.data.default_wallet) {
          onAddWallets(
            [
              {
                ...res.data.default_wallet,
                customer_id: createdCustomerId,
              },
            ],
            true
          );
        }
        onRecordActivity({
          action: 'Client Profile Created',
          reference: createdCustomerId || 'N/A',
          amount: res.data.default_wallet?.balance ?? 0,
          status: res.status_label,
          code: res.response_code,
        });
      }
    } finally {
      setSubmitting('');
    }
  };

  const handleFindCustomer = async (e) => {
    e.preventDefault();
    if (submitting || !lookupId.trim()) return;
    setSubmitting('find-customer');

    try {
      const res = await payengineApi.findCustomer(lookupId.trim(), config);
      setEnvelope(res);

      if (res.response_status === 200 && res.data) {
        setWalletCustomerId(res.data.customer_id || lookupId.trim());
        if (Array.isArray(res.data.wallets) && res.data.wallets.length > 0) {
          onAddWallets(
            res.data.wallets.map((w) => ({
              ...w,
              customer_id: res.data.customer_id || lookupId.trim(),
            }))
          );
        }
        onRecordActivity({
          action: 'Client Profile Retrieved',
          reference: res.data.customer_id || lookupId.trim(),
          amount: 0,
          status: res.status_label,
          code: res.response_code,
        });
      }
    } finally {
      setSubmitting('');
    }
  };

  const handleCreateWallet = async (e) => {
    e.preventDefault();
    if (submitting || !walletAccountName.trim() || !walletCustomerId.trim()) return;
    setSubmitting('create-wallet');

    try {
      const res = await payengineApi.createWallet(
        {
          account_name: walletAccountName.trim(),
          customer_id: walletCustomerId.trim(),
        },
        config
      );
      setEnvelope(res);

      if (res.response_status === 200 && res.data) {
        onAddWallets([res.data], true);
        setWalletAccountName('');
        onRecordActivity({
          action: 'Virtual Sub-Account Created',
          reference: res.data.wallet_id || res.data.account_number,
          amount: res.data.balance ?? 0,
          status: res.status_label,
          code: res.response_code,
        });
      }
    } finally {
      setSubmitting('');
    }
  };

  const copyAccountNumber = async (acct) => {
    try {
      await navigator.clipboard.writeText(acct);
      setCopiedId(acct);
      setTimeout(() => setCopiedId(''), 1500);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleCreateCustomer}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Onboard Customer & Primary Wallet
                </h2>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  POST /customer.create
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={fillSampleCustomer}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span>Fill Sample KYC</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                First Name
              </label>
              <input
                type="text"
                name="first_name"
                value={form.first_name}
                onChange={handleField}
                required
                placeholder="Tunde"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Middle Name
              </label>
              <input
                type="text"
                name="middle_name"
                value={form.middle_name}
                onChange={handleField}
                placeholder="Ade"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Last Name
              </label>
              <input
                type="text"
                name="last_name"
                value={form.last_name}
                onChange={handleField}
                required
                placeholder="Bakare"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Email Address
              </label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleField}
                required
                placeholder="tunde@enterprise.ng"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                name="phone_number"
                value={form.phone_number}
                onChange={handleField}
                required
                placeholder="08012345678"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Gender
              </label>
              <select
                name="gender"
                value={form.gender}
                onChange={handleField}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Date of Birth
              </label>
              <input
                type="date"
                name="date_of_birth"
                value={form.date_of_birth}
                onChange={handleField}
                required
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                BVN (11 digits)
              </label>
              <input
                type="text"
                name="bvn"
                value={form.bvn}
                onChange={handleField}
                required
                maxLength={11}
                placeholder="22123456789"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                NIN (11 digits)
              </label>
              <input
                type="text"
                name="nin"
                value={form.nin}
                onChange={handleField}
                required
                maxLength={11}
                placeholder="10123456789"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting === 'create-customer'}
            className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition"
          >
            {submitting === 'create-customer' ? 'Creating Customer...' : 'Create Customer'}
          </button>
        </form>

        <div className="space-y-6">
          <form
            onSubmit={handleFindCustomer}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Search className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Find Customer Profile
                </h2>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  POST /customer.findCustomer
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={lookupId}
                onChange={(e) => setLookupId(e.target.value)}
                placeholder="Enter customer_id (e.g. CUS-8829104A)"
                required
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting === 'find-customer'}
                className="rounded-lg bg-slate-900 dark:bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60 transition"
              >
                {submitting === 'find-customer' ? 'Searching...' : 'Lookup'}
              </button>
            </div>
          </form>

          <form
            onSubmit={handleCreateWallet}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Provision Virtual Sub-Account
                </h2>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  POST /wallet.create
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Account Name
                </label>
                <input
                  type="text"
                  value={walletAccountName}
                  onChange={(e) => setWalletAccountName(e.target.value)}
                  required
                  placeholder="Operations Payroll Account"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Customer ID
                </label>
                <input
                  type="text"
                  value={walletCustomerId}
                  onChange={(e) => setWalletCustomerId(e.target.value)}
                  required
                  placeholder="CUS-8829104A"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting === 'create-wallet'}
              className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition"
            >
              {submitting === 'create-wallet' ? 'Provisioning Wallet...' : 'Create Virtual Account'}
            </button>
          </form>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Provisioned Treasury Wallets ({wallets.length})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Select a wallet to set it as the active account for inbound collections and outbound vendor transfers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {wallets.map((w) => {
            const isSelected = w.wallet_id === activeWalletId;
            return (
              <div
                key={w.wallet_id}
                onClick={() => onSelectWallet(w.wallet_id)}
                className={`cursor-pointer rounded-xl border p-4 transition ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-500/5 dark:bg-emerald-500/10'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {w.account_name}
                    </p>
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {w.wallet_id}
                    </p>
                  </div>
                  {isSelected && (
                    <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-medium text-white">
                      Active
                    </span>
                  )}
                </div>

                <p className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
                  {formatNaira(w.balance ?? 0)}
                </p>

                <div className="mt-2 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-mono">NUBAN: {w.account_number}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      copyAccountNumber(w.account_number);
                    }}
                    className="inline-flex items-center gap-1 rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                  >
                    {copiedId === w.account_number ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-500" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <span>Copy</span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <EnvelopeViewer envelope={envelope} title="Customer & Wallet API Response" />
    </div>
  );
}