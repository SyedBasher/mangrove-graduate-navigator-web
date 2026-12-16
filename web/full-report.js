import { createClient } from './vendor/supabase-js-2.95.0.js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, MANGROVE_API_BASE } from './config.js';

const params = new URLSearchParams(window.location.search);
const language = params.get('lang') === 'bn' ? 'bn' : 'en';
const sessionId = String(params.get('session') || '');
document.documentElement.lang = language;

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const base = String(MANGROVE_API_BASE || '').replace(/\/$/, '');

async function fail(message) {
  const title = document.querySelector('#full-report-title');
  const status = document.querySelector('#full-report-status');
  if (title) title.textContent = language === 'bn' ? 'রিপোর্ট খোলা যায়নি' : 'Report unavailable';
  if (status) status.textContent = message;
}

// Save-as-PDF for the purchased report. The renderer already lays the report out for A4
// (@page rules, page frame, Bangla page numbers), so the browser's own "Save as PDF"
// produces the same document the old server-side PDF route did. No new data is fetched.
function mountPdfControls() {
  if (!document.body || document.querySelector('#paid-report-export')) return;
  const bn = language === 'bn';
  const style = document.createElement('style');
  style.textContent = [
    '.gcn-paid-export{max-width:940px;margin:20px auto 0;padding:0 20px;color:#14202a;font:14px/1.5 system-ui,sans-serif}',
    '.gcn-paid-export-inner{background:#fff;border:1px solid #cbd9dc;border-radius:9px;padding:13px 17px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}',
    '.gcn-paid-export-info{display:grid;gap:3px;flex:1 1 220px}',
    '.gcn-paid-export-info strong{font-size:15px}',
    '.gcn-paid-export-info span{font-size:12.5px;color:#50616b}',
    '.gcn-paid-export button{padding:11px 18px;border:1px solid #142638;border-radius:7px;background:#142638;color:#fff;font-family:inherit;font-weight:700;font-size:14px;line-height:1.35;cursor:pointer}',
    '@media screen and (max-width:520px){.gcn-paid-export{margin:10px auto 0;padding:0 12px}.gcn-paid-export-inner{padding:13px}.gcn-paid-export button{width:100%}}',
    '@media print{.gcn-paid-export{display:none!important}}',
  ].join('');
  document.head.appendChild(style);
  const bar = document.createElement('section');
  bar.id = 'paid-report-export';
  bar.className = 'gcn-paid-export';
  bar.setAttribute('aria-label', bn ? 'রিপোর্ট সংরক্ষণ' : 'Save your report');
  const inner = document.createElement('div');
  inner.className = 'gcn-paid-export-inner';
  const info = document.createElement('div');
  info.className = 'gcn-paid-export-info';
  const heading = document.createElement('strong');
  heading.textContent = bn ? 'পূর্ণ রিপোর্ট · PDF হিসেবে সংরক্ষণ করুন' : 'Full report · Save as PDF';
  const hint = document.createElement('span');
  hint.textContent = bn
    ? 'বোতাম চাপার পর প্রিন্ট উইন্ডোতে "Save as PDF" বা "PDF হিসেবে সংরক্ষণ" বেছে নিন। আবার পেমেন্ট লাগবে না।'
    : 'After pressing the button, choose "Save as PDF" in the print window. No additional payment.';
  info.append(heading, hint);
  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'download-full-paid-pdf';
  button.textContent = bn ? 'PDF ডাউনলোড করুন' : 'Download PDF';
  button.addEventListener('click', () => window.print());
  inner.append(info, button);
  bar.appendChild(inner);
  const report = document.querySelector('main') || document.body.firstElementChild;
  document.body.insertBefore(bar, report);
}

async function load() {
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) {
    return fail(language === 'bn' ? 'ফলাফলের পেজে ফিরে গিয়ে আবার চেষ্টা করুন।' : 'Return to your result and try again.');
  }

  const { data, error } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (error || !token) {
    return fail(language === 'bn' ? 'নিরাপদ সেশন পাওয়া যায়নি।' : 'A secure session could not be found.');
  }

  const response = await fetch(`${base}/report/full`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ session_id: sessionId, language, country: 'BD' }),
  });

  if (!response.ok) {
    return fail(response.status === 402
      ? (language === 'bn' ? 'এই রিপোর্টটি এখনও আনলক হয়নি।' : 'This report has not been unlocked yet.')
      : (language === 'bn' ? 'রিপোর্টটি এখন খোলা যাচ্ছে না।' : 'The report is unavailable right now.'));
  }

  const html = await response.text();
  if (!/^<!doctype html>/i.test(html.trim())) {
    return fail(language === 'bn' ? 'রিপোর্টটি এখন খোলা যাচ্ছে না।' : 'The report is unavailable right now.');
  }

  document.open();
  document.write(html);
  document.close();
  mountPdfControls();
}

load().catch(() => fail(language === 'bn' ? 'রিপোর্টটি এখন খোলা যাচ্ছে না।' : 'The report is unavailable right now.'));
