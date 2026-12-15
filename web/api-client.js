import { MANGROVE_API_BASE } from './config.js';
import { supabase } from './runtime.js';

function endpoint(path) {
  return `${String(MANGROVE_API_BASE || '').replace(/\/$/, '')}${path}`;
}

async function accessToken() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const token = data?.session?.access_token;
  if (!token) throw new Error('AUTH_REQUIRED');
  return token;
}

async function privateRequest(path, body, { responseType = 'json' } = {}) {
  const token = await accessToken();
  const response = await fetch(endpoint(path), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    let message = `PRIVATE_API_${response.status}`;
    try {
      const data = await response.clone().json();
      if (data?.error) message = String(data.error);
    } catch {}
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return responseType === 'text' ? response.text() : response.json();
}

export function generatePreview(sessionId, { country = 'BD' } = {}) {
  return privateRequest('/assessment/preview', {
    session_id: sessionId,
    country,
  });
}

export function fetchFullReport(sessionId, language = 'en', { country = 'BD' } = {}) {
  return privateRequest('/report/full', {
    session_id: sessionId,
    language,
    country,
  }, { responseType: 'text' });
}

// Payment calls return the gateway's JSON body together with the HTTP status,
// because a refused or failed payment carries the customer-facing reason
// (bKash code and EN/BN message) in its body.
async function paymentRequest(path, body) {
  const token = await accessToken();
  const response = await fetch(endpoint(path), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  let data = null;
  try { data = await response.json(); } catch { data = null; }
  return { status: response.status, ok: response.ok, data };
}

export function createBkashPayment(sessionId, uatCode) {
  return paymentRequest('/payments/bkash/create', {
    session_id: sessionId,
    ...(uatCode ? { uat_code: uatCode } : {}),
  });
}

export function executeBkashPayment({ session_id, payment_intent_id, payment_id, callback_signature }) {
  return paymentRequest('/payments/bkash/execute', {
    session_id, payment_intent_id, payment_id, callback_signature, callback_status: 'success',
  });
}

export function queryBkashPayment({ session_id, payment_intent_id, payment_id }) {
  return paymentRequest('/payments/bkash/query', { session_id, payment_intent_id, payment_id });
}

export function generatePaidReport(sessionId) {
  return paymentRequest('/report/generate', { session_id: sessionId });
}
