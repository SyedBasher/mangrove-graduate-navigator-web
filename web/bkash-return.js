import { supabase } from './runtime.js';
import { executeBkashPayment, queryBkashPayment, generatePaidReport } from './api-client.js';

const KEY = 'gcn_bkash_pending_v2';
const title = document.getElementById('bkash-return-title');
const message = document.getElementById('bkash-return-message');
const retry = document.getElementById('bkash-check-again');
const checkFeedback = document.getElementById('bkash-check-feedback');
const openReport = document.getElementById('bkash-open-full-report');
const params = new URLSearchParams(location.search);
const status = String(params.get('status') || '').toLowerCase();
const paymentId = String(params.get('paymentID') || params.get('paymentId') || '');
const signature = String(params.get('signature') || '');
let pending;

try { pending = JSON.parse(sessionStorage.getItem(KEY) || 'null'); }
catch { pending = null; }

// The checkout remembers its assessment language; older in-progress sandbox
// checkouts can still fall back to the language previously saved on this device.
const displayLanguage = (pending?.language || localStorage.getItem('gcn_lang')) === 'bn' ? 'bn' : 'en';
const translations = new Map([
  ['bKash payment status — Mangrove Graduate Navigator', 'বিকাশ পেমেন্টের অবস্থা — Mangrove Graduate Navigator'],
  ['Checking your payment…', 'আপনার পেমেন্ট যাচাই করা হচ্ছে…'],
  ['We are verifying the transaction directly with bKash.', 'বিকাশ থেকে সরাসরি পেমেন্টের অবস্থা যাচাই করা হচ্ছে।'],
  ['Open purchased full report', 'কেনা পূর্ণ রিপোর্ট খুলুন'],
  ['Check payment again', 'পেমেন্ট আবার যাচাই করুন'],
  ['Checking again…', 'আবার যাচাই করা হচ্ছে…'],
  ['Checking payment status…', 'পেমেন্টের অবস্থা যাচাই করা হচ্ছে…'],
  ['Requesting the latest status from bKash. This does not start another payment.', 'বিকাশ থেকে সর্বশেষ অবস্থা যাচাই করা হচ্ছে। এতে নতুন পেমেন্ট শুরু হবে না।'],
  ['Last checked at', 'সর্বশেষ যাচাই'],
  ['bKash still reports the transaction as pending. No new payment was started.', 'বিকাশের তথ্য অনুযায়ী লেনদেন এখনো অনিষ্পন্ন। নতুন কোনো পেমেন্ট শুরু করা হয়নি।'],
  ['bKash confirmed payment and unlocked this report.', 'বিকাশ পেমেন্ট নিশ্চিত করেছে এবং এই রিপোর্টটি আনলক হয়েছে।'],
  ['bKash reports the payment was not completed. The report remains locked.', 'বিকাশের তথ্য অনুযায়ী পেমেন্ট সম্পন্ন হয়নি। রিপোর্টটি লক অবস্থায় আছে।'],
  ['The status check could not be completed. No new payment was started.', 'পেমেন্টের অবস্থা যাচাই সম্পন্ন করা যায়নি। নতুন কোনো পেমেন্ট শুরু করা হয়নি।'],
  ['This browser session is unavailable; return to your original tab to recover your assessment.', 'এই ব্রাউজারের সেশন পাওয়া যাচ্ছে না। মূল্যায়নটি পেতে আগের ট্যাবে ফিরে যান।'],
  ['Back to Graduate Navigator', 'গ্র্যাজুয়েট নেভিগেটরে ফিরে যান'],
  ['TEST MODE · bKash sandbox · ৳118 simulated payment · no real money will be deducted', 'টেস্ট মোড · বিকাশ স্যান্ডবক্স · ৳১১৮ পরীক্ষামূলক পেমেন্ট · কোনো আসল টাকা কাটা হবে না'],
  ['Payment confirmed', 'পেমেন্ট নিশ্চিত হয়েছে'],
  ['Your payment is verified. Preparing your full career report…', 'আপনার পেমেন্ট নিশ্চিত হয়েছে। পূর্ণ ক্যারিয়ার রিপোর্ট প্রস্তুত করা হচ্ছে…'],
  ['Your report is unlocked, but it could not be prepared right now. Select Open purchased full report to retry, or return to Graduate Navigator and use the purchased-report button.', 'রিপোর্টটি আনলক হয়েছে, কিন্তু এখন প্রস্তুত করা যায়নি। আবার কেনা পূর্ণ রিপোর্ট খুলুন চাপুন, অথবা গ্র্যাজুয়েট নেভিগেটরে ফিরে গিয়ে কেনা রিপোর্ট খোলার বোতাম ব্যবহার করুন।'],
  ['Session unavailable', 'সেশন পাওয়া যাচ্ছে না'],
  ['Return to Graduate Navigator in the original browser tab to retrieve your assessment.', 'মূল ব্রাউজার ট্যাবে গ্র্যাজুয়েট নেভিগেটরে ফিরে গিয়ে আপনার মূল্যায়নটি খুলুন।'],
  ['Your payment is verified and your full report is unlocked.', 'পেমেন্ট নিশ্চিত হয়েছে এবং পূর্ণ রিপোর্ট আনলক হয়েছে।'],
  ['Payment not yet confirmed', 'পেমেন্ট এখনো নিশ্চিত হয়নি'],
  ['bKash has not confirmed the payment. You can check again; do not start another payment until the status is clear.', 'বিকাশ এখনো পেমেন্ট নিশ্চিত করেনি। আবার যাচাই করতে পারেন; অবস্থা নিশ্চিত না হওয়া পর্যন্ত নতুন পেমেন্ট শুরু করবেন না।'],
  ['Checkout not completed', 'পেমেন্ট প্রক্রিয়া সম্পন্ন হয়নি'],
  ['Payment attempt unsuccessful', 'পেমেন্টের চেষ্টা সফল হয়নি'],
  ['Payment cancelled', 'পেমেন্ট বাতিল হয়েছে'],
  ['bKash returned an unsuccessful checkout. No payment was confirmed by the subsequent transaction check, and your saved assessment is intact. If bKash displayed insufficient balance, return to your saved result and use an active sandbox test wallet for a new checkout.', 'বিকাশে পেমেন্টের চেষ্টা সফল হয়নি। পরবর্তী লেনদেন যাচাইয়েও পেমেন্ট নিশ্চিত হয়নি। আপনার মূল্যায়ন সংরক্ষিত আছে। বিকাশে পর্যাপ্ত টাকা নেই দেখালে আগের ফলে ফিরে গিয়ে সফল পরীক্ষার জন্য সক্রিয় স্যান্ডবক্স নম্বর দিয়ে নতুন পেমেন্টের চেষ্টা করুন।'],
  ['You cancelled bKash checkout. No payment was confirmed, and your saved assessment is intact. Return to your saved result if you wish to try again.', 'আপনি বিকাশের পেমেন্ট বাতিল করেছেন। কোনো পেমেন্ট নিশ্চিত হয়নি এবং আপনার মূল্যায়ন সংরক্ষিত আছে। আবার চেষ্টা করতে চাইলে আগের ফলে ফিরে যান।'],
  ['bKash returned a failed checkout; the subsequent status check did not confirm payment. No new payment was started.', 'বিকাশে পেমেন্ট ব্যর্থ হয়েছে; পরবর্তী যাচাইয়েও পেমেন্ট নিশ্চিত হয়নি। নতুন কোনো পেমেন্ট শুরু হয়নি।'],
  ['The checkout was cancelled; the subsequent status check did not confirm payment. No new payment was started.', 'পেমেন্ট বাতিল হয়েছে; পরবর্তী যাচাইয়েও পেমেন্ট নিশ্চিত হয়নি। নতুন কোনো পেমেন্ট শুরু হয়নি।'],
  ['bKash returned without completing checkout, and its latest transaction status is still pending. Check again before attempting another payment.', 'বিকাশে পেমেন্ট প্রক্রিয়া শেষ হয়নি, আর সর্বশেষ লেনদেনের অবস্থাও এখনো অনিষ্পন্ন। নতুন পেমেন্টের আগে আবার যাচাই করুন।'],
  ['Payment not completed', 'পেমেন্ট সম্পন্ন হয়নি'],
  ['Payment Cancelled', 'পেমেন্ট বাতিল হয়েছে'],
  ['Payment Failed', 'পেমেন্ট ব্যর্থ হয়েছে'],
  ['You closed the bKash payment page, so no payment was made. Your report is still locked and your assessment is saved. You can return to your result and try again.', 'আপনি বিকাশের পেমেন্ট পেজ বন্ধ করেছেন, তাই কোনো পেমেন্ট হয়নি। রিপোর্টটি লক অবস্থায় আছে এবং আপনার মূল্যায়ন সংরক্ষিত আছে। চাইলে আগের ফলে ফিরে গিয়ে আবার চেষ্টা করতে পারেন।'],
  ['bKash could not complete this payment, for example because an incorrect verification code (OTP) or PIN was entered too many times. No payment was made. Your report is still locked and your assessment is saved. You can return to your result and try again.', 'বিকাশ এই পেমেন্টটি সম্পন্ন করতে পারেনি; যেমন, ভেরিফিকেশন কোড (OTP) বা পিন বারবার ভুল দেওয়া হলে এমন হয়। কোনো পেমেন্ট হয়নি। রিপোর্টটি লক অবস্থায় আছে এবং আপনার মূল্যায়ন সংরক্ষিত আছে। চাইলে আগের ফলে ফিরে গিয়ে আবার চেষ্টা করতে পারেন।'],
  ['Your report is still locked and your assessment is saved.', 'রিপোর্টটি লক অবস্থায় আছে এবং আপনার মূল্যায়ন সংরক্ষিত আছে।'],
  ['bKash code', 'বিকাশ কোড'],
  ['Your report has not been unlocked. Return to Graduate Navigator to retry checkout when ready.', 'পূর্ণ রিপোর্ট আনলক হয়নি। পরে প্রয়োজন হলে গ্র্যাজুয়েট নেভিগেটরে ফিরে গিয়ে নতুন করে পেমেন্ট করতে পারবেন।'],
  ['Verification temporarily unavailable', 'পেমেন্ট যাচাই সাময়িকভাবে সম্ভব হচ্ছে না'],
  ['Your payment status is not yet confirmed. Please check again before attempting another payment.', 'পেমেন্টের অবস্থা এখনো নিশ্চিত নয়। আবার পেমেন্টের আগে স্ট্যাটাস যাচাই করুন।'],
  ['Cannot match payment to assessment', 'পেমেন্টটি মূল্যায়নের সঙ্গে মেলানো যায়নি'],
  ['Return to Graduate Navigator in the original browser tab. No report is unlocked from this callback.', 'মূল ব্রাউজার ট্যাবে গ্র্যাজুয়েট নেভিগেটরে ফিরে যান। এই পেমেন্ট রিটার্ন থেকে কোনো রিপোর্ট আনলক করা হয়নি।'],
  ['Invalid payment callback', 'পেমেন্টের ফিরতি তথ্য অসম্পূর্ণ'],
  ['The bKash response is incomplete. Please contact support if your wallet was charged.', 'বিকাশের ফিরতি তথ্য অসম্পূর্ণ। ওয়ালেট থেকে টাকা কাটা হলে সহায়তার জন্য যোগাযোগ করুন।'],
  ['Verification unavailable', 'পেমেন্ট যাচাই করা যাচ্ছে না'],
  ['Please return to your assessment and contact support.', 'আপনার মূল্যায়নে ফিরে যান এবং প্রয়োজন হলে সহায়তার জন্য যোগাযোগ করুন।'],
]);
function translate(value) { return displayLanguage === 'bn' ? (translations.get(value) || value) : value; }
document.documentElement.lang = displayLanguage;
document.title = translate(document.title);
title.textContent = translate(title.textContent);
message.textContent = translate(message.textContent);
retry.textContent = translate(retry.textContent);
openReport.textContent = translate(openReport.textContent);
// The sandbox banner is shown only on test hosts. On graduate.mangroveintel.com
// payments are real bKash payments, so no "simulated payment" notice appears.
const sandboxBanner = document.getElementById('bkash-return-sandbox-banner');
if (sandboxBanner) {
  if (location.hostname === 'graduate.mangroveintel.com') sandboxBanner.remove();
  else { sandboxBanner.hidden = false; sandboxBanner.textContent = translate(sandboxBanner.textContent); }
}
const homeLink = document.getElementById('bkash-return-home');
if (homeLink) homeLink.textContent = translate(homeLink.textContent);

function update(heading, detail) {
  title.textContent = translate(heading);
  message.textContent = translate(detail);
}

// bKash's own reason for a failed payment, already translated on the server.
function providerReason(data) {
  const text = displayLanguage === 'bn' ? data?.message_bn : data?.message_en;
  if (!text) return '';
  return text + (data?.error_code ? ` (${translate('bKash code')} ${data.error_code})` : '');
}

// bKash redirected with status=cancel or status=failure. Its rules: show
// "Payment Cancelled" / "Payment Failed" and call NO bKash API (no Execute,
// no Query) for these transactions. The report stays locked server-side.
function showCallbackOutcome(kind) {
  retry.hidden = true;
  openReport.hidden = true;
  if (checkFeedback) checkFeedback.textContent = '';
  if (kind === 'cancel') {
    update('Payment Cancelled', 'You closed the bKash payment page, so no payment was made. Your report is still locked and your assessment is saved. You can return to your result and try again.');
  } else {
    update('Payment Failed', 'bKash could not complete this payment, for example because an incorrect verification code (OTP) or PIN was entered too many times. No payment was made. Your report is still locked and your assessment is saved. You can return to your result and try again.');
  }
}

// Make every verification attempt visible even when the provider's status
// has not changed. This is a status query, never a new checkout or Execute.
function showCheckFeedback(detail, completed = false) {
  if (!checkFeedback) return;
  const time = completed
    ? new Intl.DateTimeFormat(displayLanguage === 'bn' ? 'bn-BD' : 'en-BD', {
        hour: 'numeric', minute: '2-digit', second: '2-digit',
      }).format(new Date())
    : '';
  checkFeedback.textContent = completed
    ? `${translate('Last checked at')} ${time} · ${translate(detail)}`
    : translate(detail);
}


let paidConfirmed = false;
let preparingReport = false;
let verificationInFlight = false;

// Deliver the document after an independently verified provider payment.
// Generate-first: the renderer will not display any report without a paid
// entitlement attached to the same logged-in assessment.
async function openPurchasedReport() {
  if (!paidConfirmed || preparingReport || !pending?.session_id) return;
  preparingReport = true;
  openReport.disabled = true;
  openReport.hidden = false;
  update('Payment confirmed', 'Your payment is verified. Preparing your full career report…');
  try {
    // Generate first: the paid report is built once from the saved result and
    // stored; full-report.html then renders that stored report.
    const generated = await generatePaidReport(pending.session_id);
    if (!generated.ok) throw new Error('PAID_REPORT_GENERATION_' + generated.status);
    location.assign(`./full-report.html?session=${encodeURIComponent(pending.session_id)}&lang=${displayLanguage}`);
    // If navigation succeeds, the browser leaves this page. No second payment.
  } catch (error) {
    update('Payment confirmed', 'Your report is unlocked, but it could not be prepared right now. Select Open purchased full report to retry, or return to Graduate Navigator and use the purchased-report button.');
    console.warn('Purchased report preparation failed:', error?.message || error);
  } finally {
    preparingReport = false;
    openReport.disabled = false;
  }
}
openReport?.addEventListener('click', openPurchasedReport);

async function verify(queryOnly = false) {
  // Only one provider query may run at a time, even after repeated clicks.
  if (verificationInFlight) return;
  verificationInFlight = true;
  retry.disabled = true;
  retry.textContent = translate('Checking again…');
  update('Checking payment status…', 'Requesting the latest status from bKash. This does not start another payment.');
  showCheckFeedback('Requesting the latest status from bKash. This does not start another payment.');
  try {
    const { data: auth, error: authError } = await supabase.auth.getSession();
    if (authError || !auth?.session) {
      retry.hidden = false;
      update('Session unavailable', 'Return to Graduate Navigator in the original browser tab to retrieve your assessment.');
      showCheckFeedback('This browser session is unavailable; return to your original tab to recover your assessment.');
      return;
    }

    const ref = {
      session_id: pending.session_id,
      payment_intent_id: pending.payment_intent_id,
      payment_id: pending.payment_id,
    };
    // Execute only for a signed success callback; otherwise only Query.
    const result = queryOnly || status !== 'success'
      ? await queryBkashPayment(ref)
      : await executeBkashPayment({ ...ref, callback_signature: signature });
    const data = result.data;
    if (!result.ok || !data?.ok) throw new Error('Payment verification failed');

    if (data.payment_status === 'paid' && (data.unlocked || data.already_recorded)) {
      paidConfirmed = true;
      retry.hidden = true;
      openReport.hidden = false;
      update('Payment confirmed', 'Your payment is verified and your full report is unlocked.');
      showCheckFeedback('bKash confirmed payment and unlocked this report.', true);
      // An existing server-side entitlement is required; never recharge here.
      await openPurchasedReport();
    } else if (data.payment_status === 'failed' && data.error_code) {
      // Execute returned a bKash error (e.g. 2029 duplicate, 2023 balance).
      retry.hidden = true;
      title.textContent = translate('Payment Failed');
      message.textContent = providerReason(data) + ' ' + translate('Your report is still locked and your assessment is saved.');
      if (checkFeedback) checkFeedback.textContent = '';
    } else if (data.payment_status === 'pending' && data.error_code) {
      // bKash answered with a system/transient code: outcome not final.
      retry.hidden = false;
      title.textContent = translate('Payment not yet confirmed');
      message.textContent = providerReason(data);
      showCheckFeedback('bKash still reports the transaction as pending. No new payment was started.', true);
    } else if (data.payment_status === 'pending') {
      retry.hidden = false;
      update('Payment not yet confirmed', 'bKash has not confirmed the payment. You can check again; do not start another payment until the status is clear.');
      showCheckFeedback('bKash still reports the transaction as pending. No new payment was started.', true);
    } else {
      retry.hidden = true;
      update('Payment not completed', 'Your report has not been unlocked. Return to Graduate Navigator to retry checkout when ready.');
      showCheckFeedback('bKash reports the payment was not completed. The report remains locked.', true);
    }
  } catch (error) {
    retry.hidden = false;
    update('Verification temporarily unavailable', 'Your payment status is not yet confirmed. Please check again before attempting another payment.');
    showCheckFeedback('The status check could not be completed. No new payment was started.');
    console.warn('bKash payment-status query failed:', error?.message || error);
  } finally {
    retry.disabled = false;
    retry.textContent = translate('Check payment again');
    verificationInFlight = false;
  }
}

if (status === 'cancel' || status === 'cancelled') {
  showCallbackOutcome('cancel');
} else if (status === 'failure' || status === 'failed') {
  showCallbackOutcome('failure');
} else if (!pending || !/^[0-9a-f-]{36}$/i.test(pending.session_id || '')
    || pending.payment_id !== paymentId || !paymentId
    || Date.now() - Number(pending.started_at) > 24 * 60 * 60 * 1000) {
  update('Cannot match payment to assessment', 'Return to Graduate Navigator in the original browser tab. No report is unlocked from this callback.');
} else if (status === 'success' && !signature) {
  update('Invalid payment callback', 'The bKash response is incomplete. Please contact support if your wallet was charged.');
} else {
  retry.addEventListener('click', () => verify(true));
  verify().catch(() => update('Verification unavailable', 'Please return to your assessment and contact support.'));
}
