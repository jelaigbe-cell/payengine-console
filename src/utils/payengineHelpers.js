export const RESPONSE_CODES = {
  '4000': { description: 'Payment Request Successful', status: 'Successful', retryable: false },
  '00': { description: 'Payment Request Successful', status: 'Successful', retryable: false },
  '4414': { description: 'Payment Already Approved', status: 'Successful', retryable: false },
  '4415': { description: 'Payment Not Found', status: 'Failed', retryable: false },
  '4403': { description: 'Insufficient Account Balance', status: 'Failed', retryable: false },
  '4405': { description: 'Invalid Transaction PIN', status: 'Failed', retryable: false },
  '4406': { description: 'Account On PND', status: 'Failed', retryable: false },
  '4407': { description: 'Account Frozen', status: 'Failed', retryable: false },
  '4409': { description: 'Payment Request Transaction Limit Error', status: 'Failed', retryable: false },
  '4411': { description: 'Payment Request Account Tier Limit Error', status: 'Failed', retryable: false },
  '4412': { description: 'Payment Processing Failed', status: 'Failed', retryable: false },
  '4401': { description: 'Payment Request Failed', status: 'Failed', retryable: true },
  '4402': { description: 'Payment Request Validation Error', status: 'Failed', retryable: true },
  '4410': { description: 'Insufficient Funds', status: 'Failed', retryable: true },
  '4408': { description: 'Payment Request Pending', status: 'Pending', retryable: true },
  '4413': { description: 'Payment Processing Initiated', status: 'In Progress', retryable: true },
};

export function resolveResponseCode(code) {
  const key = String(code ?? '');
  return (
    RESPONSE_CODES[key] || {
      description: 'Unknown Response Status',
      status: 'Pending',
      retryable: true,
    }
  );
}

/**
 * Generates a unique 17-to-18-digit numeric string formatted as:
 * YYYYMMDDHHMM (12 digits) + random 5-to-6-digit integer (10000 - 999999).
 */
export function generateInitiationReference(date = new Date()) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');

  const timestamp = `${yyyy}${mm}${dd}${hh}${min}`;
  const randomSuffix = Math.floor(Math.random() * (999999 - 10000 + 1)) + 10000;

  return `${timestamp}${randomSuffix}`;
}

/**
 * Applies 5-layer Base64 encoding in non-local/dev environments,
 * matching PayEngine's pre-request specification.
 */
export function encryptString(value, layers = 5) {
  const env = import.meta.env.VITE_PAYENGINE_ENV || 'sandbox';
  if (env === 'local' || env === 'dev' || !value) {
    return value;
  }

  let result = String(value);
  for (let i = 0; i < layers; i++) {
    const bytes = new TextEncoder().encode(result);
    const binString = Array.from(bytes, (byte) => String.fromCodePoint(byte)).join('');
    result = btoa(binString);
  }
  return result;
}

export function formatNaira(amount) {
  const numeric = Number(amount);
  if (Number.isNaN(numeric)) return '₦0.00';
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeric);
}