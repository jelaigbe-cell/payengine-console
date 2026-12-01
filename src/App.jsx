import React, { useEffect, useState } from 'react';
import {
  Users,
  ArrowDownLeft,
  Send,
  FileSearch,
} from 'lucide-react';
import TopBar from './components/TopBar';
import CustomerWalletPanel from './components/CustomerWalletPanel';
import CollectionsPanel from './components/CollectionsPanel';
import BankTransferPanel from './components/BankTransferPanel';
import LedgerWebhookPanel from './components/LedgerWebhookPanel';
import { getRemainingCooldownSeconds } from './services/payengineApi';
import { formatNaira } from './utils/payengineHelpers';

const INITIAL_WALLETS = [
  {
    wallet_id: 'WAL-99RBR7PW',
    account_number: '1100700609',
    account_name: 'Corporate Treasury Main',
    bank_name: 'BankingComponent MFB',
    currency: 'NGN',
    balance: 1450000,
    customer_id: 'CUS-8829104A',
  },
  {
    wallet_id: 'WAL-OQHWXUSI',
    account_number: '2104489102',
    account_name: 'Receivables & Collections',
    bank_name: 'BankingComponent MFB',
    currency: 'NGN',
    balance: 320000,
    customer_id: 'CUS-8829104A',
  },
];

const INITIAL_ACTIVITIES = [
  {
    id: 'init-1',
    action: 'Treasury Wallet Provisioned',
    reference: 'WAL-99RBR7PW',
    amount: 1450000,
    status: 'Successful',
    code: '00',
    time: 'Just now',
  },
];

function getAutoDarkMode() {
  const hour = new Date().getHours();
  return hour >= 19 || hour < 6;
}

const TABS = [
  { id: 'collections', label: 'Collections & Checkout', Icon: ArrowDownLeft },
  { id: 'transfers', label: 'Vendor Transfers', Icon: Send },
  { id: 'wallets', label: 'Clients & Wallets', Icon: Users },
  { id: 'ledger', label: 'Ledger & Webhooks', Icon: FileSearch },
];

export default function App() {
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('pe_theme_override');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return getAutoDarkMode();
  });

  const [config, setConfig] = useState({
    apiKey: import.meta.env.VITE_PAYENGINE_API_KEY || 'test_key_marchant0001',
    bearerToken: import.meta.env.VITE_PAYENGINE_BEARER_TOKEN || '',
    mode: 'hybrid',
  });

  const [activeTab, setActiveTab] = useState('collections');
  const [wallets, setWallets] = useState(INITIAL_WALLETS);
  const [activeWalletId, setActiveWalletId] = useState(INITIAL_WALLETS[0].wallet_id);
  const [activities, setActivities] = useState(INITIAL_ACTIVITIES);
  const [cooldownSeconds, setCooldownSeconds] = useState(() =>
    getRemainingCooldownSeconds()
  );

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    const interval = setInterval(() => {
      setCooldownSeconds(getRemainingCooldownSeconds());
    }, 500);
    return () => clearInterval(interval);
  }, []);

  const handleToggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      localStorage.setItem('pe_theme_override', next ? 'dark' : 'light');
      return next;
    });
  };

  const handleAddWallets = (incomingWallets, selectFirst = false) => {
    setWallets((prev) => {
      const map = new Map(prev.map((w) => [w.wallet_id, w]));
      for (const item of incomingWallets) {
        if (item?.wallet_id) {
          const existing = map.get(item.wallet_id);
          map.set(item.wallet_id, {
            ...existing,
            ...item,
            balance: Number(item.balance ?? existing?.balance ?? 0),
          });
        }
      }
      return Array.from(map.values());
    });

    if (selectFirst && incomingWallets[0]?.wallet_id) {
      setActiveWalletId(incomingWallets[0].wallet_id);
    }
  };

  const handleCreditWalletBalance = (walletId, amount) => {
    const creditAmount = Number(amount || 0);
    if (creditAmount <= 0) return;

    setWallets((prev) =>
      prev.map((w) =>
        w.wallet_id === (walletId || activeWalletId)
          ? { ...w, balance: Number(w.balance || 0) + creditAmount }
          : w
      )
    );
  };

  const handleDebitWalletBalance = (walletId, amount) => {
    const debitAmount = Number(amount || 0);
    if (debitAmount <= 0) return;

    setWallets((prev) =>
      prev.map((w) =>
        w.wallet_id === (walletId || activeWalletId)
          ? { ...w, balance: Math.max(0, Number(w.balance || 0) - debitAmount) }
          : w
      )
    );
  };

  const handleCreditWebhook = (webhookData) => {
    const creditAmount = Number(webhookData?.amount || 0);
    if (creditAmount <= 0) return;

    setWallets((prev) =>
      prev.map((w) => {
        const matchesAcct =
          webhookData?.account_number &&
          String(w.account_number) === String(webhookData.account_number);
        const isTarget = matchesAcct || w.wallet_id === activeWalletId;
        return isTarget
          ? { ...w, balance: Number(w.balance || 0) + creditAmount }
          : w;
      })
    );
  };

  const handleRecordActivity = (entry) => {
    setActivities((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        ...entry,
      },
      ...prev,
    ]);
  };

  const totalBalance = wallets.reduce((sum, w) => sum + Number(w.balance || 0), 0);
  const successfulCount = activities.filter((a) => a.status === 'Successful').length;

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <TopBar
        config={config}
        onChangeConfig={setConfig}
        darkMode={darkMode}
        onToggleDarkMode={handleToggleDarkMode}
        cooldownSeconds={cooldownSeconds}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Combined Treasury Liquidity
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              {formatNaira(totalBalance)}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Virtual Accounts Provisioned
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              {wallets.length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Settled Ledger Operations
            </p>
            <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
              {successfulCount}
            </p>
          </div>
        </div>

        <nav
          aria-label="Treasury modules"
          className="flex gap-2 overflow-x-auto pb-1"
        >
          {TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {activeTab === 'collections' && (
          <CollectionsPanel
            config={config}
            wallets={wallets}
            activeWalletId={activeWalletId}
            onSelectWallet={setActiveWalletId}
            cooldownSeconds={cooldownSeconds}
            onCreditWalletBalance={handleCreditWalletBalance}
            onRecordActivity={handleRecordActivity}
          />
        )}

        {activeTab === 'transfers' && (
          <BankTransferPanel
            config={config}
            wallets={wallets}
            activeWalletId={activeWalletId}
            onSelectWallet={setActiveWalletId}
            cooldownSeconds={cooldownSeconds}
            onTriggerCooldown={() => setCooldownSeconds(getRemainingCooldownSeconds())}
            onDebitWalletBalance={handleDebitWalletBalance}
            onRecordActivity={handleRecordActivity}
          />
        )}

        {activeTab === 'wallets' && (
          <CustomerWalletPanel
            config={config}
            wallets={wallets}
            activeWalletId={activeWalletId}
            onSelectWallet={setActiveWalletId}
            onAddWallets={handleAddWallets}
            onRecordActivity={handleRecordActivity}
          />
        )}

        {activeTab === 'ledger' && (
          <LedgerWebhookPanel
            config={config}
            activities={activities}
            wallets={wallets}
            onCreditWebhook={handleCreditWebhook}
            onRecordActivity={handleRecordActivity}
          />
        )}
      </main>
    </div>
  );
}