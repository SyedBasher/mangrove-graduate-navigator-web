import { app, state } from './runtime.js';
import { LAUNCH_PRICE_BDT, PAYMENTS_ENABLED, uatCode } from './config.js';
import { createBkashPayment, generatePaidReport } from './api-client.js';

export const BKASH_PENDING_KEY = 'gcn_bkash_pending_v2';
const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const bnNumber = (value) => String(value).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
const en = () => state.lang !== 'bn';

function payLabel() {
  return en() ? `Pay ৳${LAUNCH_PRICE_BDT} with bKash` : `বিকাশে ৳${bnNumber(LAUNCH_PRICE_BDT)} পেমেন্ট করুন`;
}

function reportUrl() {
  const lang = en() ? 'en' : 'bn';
  return `./full-report.html?session=${encodeURIComponent(state.sessionId)}&lang=${lang}`;
}

async function openUnlockedReport(note) {
  const generated = await generatePaidReport(state.sessionId);
  if (!generated.ok) {
    note.textContent = en()
      ? 'Your report is unlocked, but it could not be prepared right now. Please try again in a moment.'
      : 'রিপোর্টটি আনলক হয়েছে, কিন্তু এখন প্রস্তুত করা যায়নি। একটু পরে আবার চেষ্টা করুন।';
    return;
  }
  window.location.assign(reportUrl());
}

function failureMessage(result) {
  const data = result?.data || {};
  if (data.code === 'BKASH_PROVIDER_ERROR' && (data.message_en || data.message_bn)) {
    const text = en() ? data.message_en : data.message_bn;
    const code = data.error_code ? (en() ? ` (bKash code ${data.error_code})` : ` (বিকাশ কোড ${data.error_code})`) : '';
    return text + code;
  }
  if (data.code === 'LEGACY_REPORT_REQUIRES_NEW_ASSESSMENT') {
    return en()
      ? 'This saved result was made with an earlier version. Please take a new assessment to buy the full report. No payment has been taken.'
      : 'এই সংরক্ষিত ফলটি আগের একটি সংস্করণে তৈরি। পূর্ণ রিপোর্ট কিনতে নতুন করে মূল্যায়ন দিন। কোনো টাকা কাটা হয়নি।';
  }
  if (data.code === 'PAYMENTS_NOT_OPEN') {
    return en()
      ? 'Payment is not open yet. No payment has been taken.'
      : 'পেমেন্ট এখনও চালু হয়নি। কোনো টাকা কাটা হয়নি।';
  }
  return en()
    ? 'Checkout could not be opened. Please try again; no payment has been taken.'
    : 'পেমেন্ট পেজ খোলা যায়নি। আবার চেষ্টা করুন। কোনো টাকা কাটা হয়নি।';
}

export async function startBkashCheckout(button, note) {
  if (!state.sessionId || button.disabled) return;
  let redirecting = false;
  button.disabled = true;
  button.textContent = en() ? 'Opening bKash…' : 'বিকাশ পেমেন্ট চালু হচ্ছে…';
  note.textContent = '';
  try {
    const result = await createBkashPayment(state.sessionId, uatCode());
    if (result.status === 409 && result.data?.code === 'REPORT_ALREADY_UNLOCKED') {
      await openUnlockedReport(note);
      return;
    }
    if (!result.ok || !result.data?.ok) {
      note.textContent = failureMessage(result);
      return;
    }
    const url = new URL(String(result.data.checkout_url || ''));
    if (url.protocol !== 'https:' || !(url.hostname === 'bkash.com' || url.hostname.endsWith('.bkash.com'))) {
      throw new Error('Unsafe bKash redirect');
    }
    sessionStorage.setItem(BKASH_PENDING_KEY, JSON.stringify({
      session_id: state.sessionId,
      language: en() ? 'en' : 'bn',
      payment_intent_id: result.data.payment_intent_id,
      payment_id: result.data.payment_id,
      started_at: Date.now(),
    }));
    redirecting = true;
    window.location.assign(url.toString());
  } catch (error) {
    note.textContent = failureMessage(null);
    console.warn('bKash checkout could not start:', error?.message || error);
  } finally {
    // Keep the button disabled while the browser leaves for bKash, so a second
    // click cannot open a second checkout.
    if (!redirecting) {
      button.disabled = false;
      button.textContent = payLabel();
    }
  }
}

// Replace the "I'm interested" button with the bKash button, but only when
// payments are open to everyone or this tab carries the UAT access code.
function mountCheckout() {
  if (!PAYMENTS_ENABLED && !uatCode()) return;
  const original = app.querySelector('#paid-interest');
  if (!original || original.dataset.bkash === 'true') return;
  const button = original.cloneNode(false);
  button.id = 'bkash-pay';
  button.dataset.bkash = 'true';
  button.textContent = payLabel();
  original.replaceWith(button);
  const note = app.querySelector('#paid-interest-note');
  if (note) {
    note.textContent = en()
      ? 'You will pay securely on bKash’s own page and return here to open your full report.'
      : 'বিকাশের নিজস্ব নিরাপদ পেজে পেমেন্ট করবেন, তারপর এখানে ফিরে পূর্ণ রিপোর্ট খুলবেন।';
  }
  button.addEventListener('click', () => startBkashCheckout(button, note || document.createElement('p')));
}

uatCode(); // read and remove ?uat= from the address as early as possible
const observer = new MutationObserver(mountCheckout);
observer.observe(app, { childList: true, subtree: true });
mountCheckout();
