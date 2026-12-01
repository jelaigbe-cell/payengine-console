import {
  encryptString,
  generateInitiationReference,
  resolveResponseCode,
} from '../utils/payengineHelpers';

const BASE_URL =
  import.meta.env.VITE_PAYENGINE_BASE_URL ||
  'https://sandbox.bankingcomponent.com/payengine/v1';

const DEFAULT_API_KEY =
  import.meta.env.VITE_PAYENGINE_API_KEY || 'test_key_marchant0001';

const COOLDOWN_MS = 11000;
let lastInitiationTimestamp = 0;

const FALLBACK_BANKS = [
  { bank_code: '000', bank_name: 'PayEngine Sandbox Bank' },
  { bank_code: '058', bank_name: 'Guaranty Trust Bank (GTBank)' },
  { bank_code: '044', bank_name: 'Access Bank' },
  { bank_code: '057', bank_name: 'Zenith Bank' },
  { bank_code: '033', bank_name: 'United Bank for Africa (UBA)' },
  { bank_code: '011', bank_name: 'First Bank of Nigeria' },
  { bank_code: '035', bank_name: 'Wema Bank' },
  { bank_code: '50211', bank_name: 'Kuda Microfinance Bank' },
  { bank_code: '999992', bank_name: 'OPay Digital Services' },
  { bank_code: '999991', bank_name: 'PalmPay' },
];

export function getRemainingCooldownSeconds() {
  const elapsed = Date.now() - lastInitiationTimestamp;
  if (elapsed >= COOLDOWN_MS) return 0;
  return Math.ceil((COOLDOWN_MS - elapsed) / 1000);
}

function makeTraceId() {
  return `R${Date.now()}${Math.random().toString(16).slice(2, 8).toUpperCase()}`;
}

function normalizeEnvelope(raw, fallbackStatus = 200) {
  const code = raw?.response_code ?? (fallbackStatus === 200 ? '00' : '4401');
  const mapped = resolveResponseCode(code);

  return {
    response_status: raw?.response_status ?? fallbackStatus,
    response_type:
      raw?.response_type ??
      (fallbackStatus === 200 ? 'REQUEST_SUCCESSFUL' : 'REQUEST_FAILED'),
    response_code: String(code),
    response_message: raw?.response_message ?? mapped.description,
    response_description: raw?.response_description ?? mapped.description,
    data: raw?.data ?? [],
    request_id: raw?.request_id ?? makeTraceId(),
    status_label: mapped.status,
    retryable: mapped.retryable,
  };
}

async function request(
  path,
  { method = 'POST', body = null, requiresBearer = false, config = {}, mockResponder }
) {
  const apiKey = config.apiKey || DEFAULT_API_KEY;
  const bearerToken = config.bearerToken || import.meta.env.VITE_PAYENGINE_BEARER_TOKEN || '';
  const mode = config.mode || 'hybrid'; // 'live' | 'hybrid' | 'simulation'

  const headers = {
    'api-key': apiKey,
    'Content-Type': 'application/json',
  };

  if (requiresBearer && bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }

  if (mode === 'simulation' && mockResponder) {
    await new Promise((r) => setTimeout(r, 450));
    const simulated = await mockResponder();
    return { ...normalizeEnvelope(simulated, simulated.response_status || 200), source: 'simulation' };
  }

  try {
    const response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    const json = await response.json();
    const normalized = normalizeEnvelope(json, response.ok ? 200 : 400);
    return { ...normalized, source: 'sandbox' };
  } catch (err) {
    if (mode === 'hybrid' && mockResponder) {
      const simulated = await mockResponder();
      return {
        ...normalizeEnvelope(simulated, simulated.response_status || 200),
        source: 'fallback-simulation',
        network_note: err.message,
      };
    }

    return {
      ...normalizeEnvelope(
        {
          response_status: 400,
          response_type: 'NETWORK_OR_CORS_ERROR',
          response_code: '4412',
          response_message: 'Unable to reach PayEngine Sandbox',
          response_description: err.message || 'Network or CORS restriction blocked the request.',
          data: [],
        },
        400
      ),
      source: 'error',
    };
  }
}

export const payengineApi = {
  // 1. Customer Endpoints
  createCustomer(payload, config) {
    return request('/customer.create', {
      method: 'POST',
      requiresBearer: true,
      body: {
        nin: payload.nin,
        bvn: payload.bvn,
        email: payload.email,
        gender: payload.gender,
        last_name: payload.last_name,
        middle_name: payload.middle_name || '',
        first_name: payload.first_name,
        phone_number: payload.phone_number,
        date_of_birth: payload.date_of_birth,
      },
      config,
      mockResponder: () => {
        const customerId = `CUS-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
        const walletId = `WAL-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
        const accountNumber = `110${Math.floor(1000000 + Math.random() * 9000000)}`;
        return {
          response_status: 200,
          response_type: 'CUSTOMER_CREATED_SUCCESSFULLY',
          response_code: '00',
          response_message: 'Customer onboarded and default wallet provisioned',
          response_description: 'KYC profile created and primary virtual account assigned.',
          data: {
            customer_id: customerId,
            first_name: payload.first_name,
            last_name: payload.last_name,
            email: payload.email,
            phone_number: payload.phone_number,
            kyc_tier: 'TIER_2',
            default_wallet: {
              wallet_id: walletId,
              account_number: accountNumber,
              account_name: `${payload.first_name} ${payload.last_name}`,
              bank_name: 'BankingComponent MFB',
              currency: 'NGN',
              balance: 250000,
            },
          },
        };
      },
    });
  },

  findCustomer(customerId, config) {
    return request('/customer.findCustomer', {
      method: 'POST',
      requiresBearer: true,
      body: { customer_id: customerId },
      config,
      mockResponder: () => ({
        response_status: 200,
        response_type: 'CUSTOMER_FETCHED_SUCCESSFULLY',
        response_code: '00',
        response_message: 'Customer profile retrieved',
        response_description: `Fetched profile and wallet metadata for ${customerId}.`,
        data: {
          customer_id: customerId,
          first_name: 'Adebayo',
          last_name: 'Okafor',
          email: 'merchant@storefront.ng',
          phone_number: '08012345678',
          kyc_tier: 'TIER_2',
          wallets: [
            {
              wallet_id: 'WAL-99RBR7PW',
              account_number: '1100700609',
              account_name: 'Adebayo Okafor Stores',
              bank_name: 'BankingComponent MFB',
              currency: 'NGN',
              balance: 485000,
            },
          ],
        },
      }),
    });
  },

  // 2. Wallet Endpoint
  createWallet(payload, config) {
    return request('/wallet.create', {
      method: 'POST',
      requiresBearer: true,
      body: {
        account_name: payload.account_name,
        customer_id: payload.customer_id,
      },
      config,
      mockResponder: () => ({
        response_status: 200,
        response_type: 'WALLET_CREATED_SUCCESSFULLY',
        response_code: '00',
        response_message: 'Virtual wallet provisioned',
        response_description: 'New virtual bank account linked to customer.',
        data: {
          wallet_id: `WAL-${Math.random().toString(36).slice(2, 10).toUpperCase()}`,
          account_number: `210${Math.floor(1000000 + Math.random() * 9000000)}`,
          account_name: payload.account_name,
          customer_id: payload.customer_id,
          bank_name: 'BankingComponent MFB',
          currency: 'NGN',
          balance: 0,
        },
      }),
    });
  },

  // 3. Lookup Endpoints
  getBankList(config) {
    return request('/lookup.bankList', {
      method: 'GET',
      requiresBearer: true,
      config,
      mockResponder: () => ({
        response_status: 200,
        response_type: 'BANK_LIST_RETRIEVED',
        response_code: '00',
        response_message: 'Supported banks fetched',
        response_description: 'Loaded commercial banks, MFBs, and mobile money operators.',
        data: FALLBACK_BANKS,
      }),
    });
  },

  lookupAccountNumber({ bank_code, account_number }, config) {
    return request('/lookup.accountNumber', {
      method: 'POST',
      requiresBearer: true,
      body: { bank_code, account_number },
      config,
      mockResponder: () => {
        if (!/^\d{10}$/.test(account_number)) {
          return {
            response_status: 400,
            response_type: 'INVALID_ACCOUNT_NUMBER',
            response_code: '4402',
            response_message: 'Validation Error',
            response_description: 'Account number must be a valid 10-digit NUBAN.',
            data: [],
          };
        }
        const resolvedName =
          account_number === '2222222221'
            ? 'SANDBOX TEST BENEFICIARY'
            : 'CHINEDU EMEKA ENTERPRISES';
        return {
          response_status: 200,
          response_type: 'ACCOUNT_RESOLVED_SUCCESSFULLY',
          response_code: '00',
          response_message: 'Account enquiry successful',
          response_description: 'NUBAN account verified against bank code.',
          data: {
            bank_code,
            account_number,
            account_name: resolvedName,
          },
        };
      },
    });
  },

  // 4. Payment Endpoints
  initiateCheckout(payload, config) {
    const remaining = getRemainingCooldownSeconds();
    if (remaining > 0) {
      return Promise.resolve({
        ...normalizeEnvelope(
          {
            response_status: 400,
            response_type: 'DUPLICATE_TRANSFER_DETECTED',
            response_code: '4402',
            response_message: 'Transaction Cooldown Active',
            response_description: `Please wait ${remaining}s before initiating another transaction.`,
            data: [],
          },
          400
        ),
        source: 'client-guard',
      });
    }

    const initiation_reference = payload.initiation_reference || generateInitiationReference();
    lastInitiationTimestamp = Date.now();

    return request('/payment.initiate', {
      method: 'POST',
      requiresBearer: false,
      body: {
        initiation_reference,
        fee: Number(payload.fee ?? 100),
        amount: Number(payload.amount),
        wallet_id: payload.wallet_id,
        currency: 'NGN',
        narration: payload.narration,
        payment_type: 'CHECKOUT',
      },
      config,
      mockResponder: () => ({
        response_status: 200,
        response_type: 'PAYMENT_INITIATED',
        response_code: '4413',
        response_message: 'Checkout session initialized',
        response_description: 'Payment reference reserved. Valid for 30 minutes.',
        data: {
          initiation_reference,
          payment_type: 'CHECKOUT',
          wallet_id: payload.wallet_id,
          amount: Number(payload.amount),
          fee: Number(payload.fee ?? 100),
          currency: 'NGN',
          narration: payload.narration,
          status: 'In Progress',
          expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        },
      }),
    });
  },

  initiateBankTransfer(payload, config) {
    const remaining = getRemainingCooldownSeconds();
    if (remaining > 0) {
      return Promise.resolve({
        ...normalizeEnvelope(
          {
            response_status: 400,
            response_type: 'DUPLICATE_TRANSFER_DETECTED',
            response_code: '4402',
            response_message: 'Transaction Cooldown Active',
            response_description: `Please wait ${remaining}s before initiating another transfer.`,
            data: [],
          },
          400
        ),
        source: 'client-guard',
      });
    }

    const initiation_reference = payload.initiation_reference || generateInitiationReference();
    lastInitiationTimestamp = Date.now();

    return request('/payment.initiate', {
      method: 'POST',
      requiresBearer: false,
      body: {
        initiation_reference,
        fee: Number(payload.fee ?? 100),
        wallet_id: payload.wallet_id,
        amount: Number(payload.amount),
        currency: 'NGN',
        narration: payload.narration,
        payment_type: 'BANK_TRANSFER',
        receiver_bank_code: payload.receiver_bank_code,
        receiver_account_name: payload.receiver_account_name,
        receiver_account_number: payload.receiver_account_number,
      },
      config,
      mockResponder: () => ({
        response_status: 200,
        response_type: 'TRANSFER_STAGED',
        response_code: '4408',
        response_message: 'Outbound bank transfer staged',
        response_description: 'Reference reserved. Authorize with transaction PIN to settle.',
        data: {
          initiation_reference,
          payment_type: 'BANK_TRANSFER',
          wallet_id: payload.wallet_id,
          amount: Number(payload.amount),
          fee: Number(payload.fee ?? 100),
          currency: 'NGN',
          narration: payload.narration,
          receiver_bank_code: payload.receiver_bank_code,
          receiver_account_name: payload.receiver_account_name,
          receiver_account_number: payload.receiver_account_number,
          status: 'Pending',
          expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        },
      }),
    });
  },

  authorizeBankTransfer({ transaction_pin, initiation_reference }, config) {
    const encodedPin = encryptString(transaction_pin);

    return request('/payment.bankTransfer', {
      method: 'POST',
      requiresBearer: false,
      body: {
        transaction_pin: encodedPin,
        initiation_reference,
      },
      config,
      mockResponder: () => {
        if (String(transaction_pin) !== '1234') {
          return {
            response_status: 400,
            response_type: 'INVALID_TRANSACTION_PIN_ERROR',
            response_code: '4405',
            response_message: 'Invalid PIN',
            response_description: 'The provided transaction PIN is invalid.',
            data: [],
          };
        }

        return {
          response_status: 200,
          response_type: 'PAYMENT_REQUEST_SUCCESSFUL',
          response_code: '4000',
          response_message: 'Bank transfer settled',
          response_description: 'Outbound NIP transfer completed successfully.',
          data: {
            initiation_reference,
            transaction_reference: `BC${Math.floor(1000000000 + Math.random() * 9000000000)}D`,
            status: 'Successful',
            settled_at: new Date().toISOString(),
          },
        };
      },
    });
  },

  verifyPaymentStatus(initiation_reference, config) {
    return request('/payment.verifyStatus', {
      method: 'POST',
      requiresBearer: false,
      body: { initiation_reference },
      config,
      mockResponder: () => ({
        response_status: 200,
        response_type: 'PAYMENT_REQUEST_SUCCESSFUL',
        response_code: '4000',
        response_message: 'Payment verified as settled',
        response_description: 'Funds have settled into the target wallet.',
        data: {
          initiation_reference,
          transaction_reference: `BC${Math.floor(1000000000 + Math.random() * 9000000000)}D`,
          status: 'Successful',
          verified_at: new Date().toISOString(),
        },
      }),
    });
  },

  // 5. Transactions Endpoint
  findTransaction(transaction_reference, config) {
    return request('/transaction.findTransaction', {
      method: 'POST',
      requiresBearer: false,
      body: { transaction_reference },
      config,
      mockResponder: () => ({
        response_status: 200,
        response_type: 'TRANSACTION_FOUND',
        response_code: '00',
        response_message: 'Ledger record retrieved',
        response_description: `Settlement details fetched for ${transaction_reference}.`,
        data: {
          transaction_reference,
          initiation_reference: generateInitiationReference(),
          amount: 45000,
          fee: 100,
          currency: 'NGN',
          payment_type: 'CHECKOUT',
          status: 'Successful',
          narration: 'Customer Order Settlement',
          settled_at: new Date().toISOString(),
        },
      }),
    });
  },
};