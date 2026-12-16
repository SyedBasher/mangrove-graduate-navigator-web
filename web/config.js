export const SUPABASE_URL = 'https://hdftqqhrsvespkdhunlr.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_oB1kSTlZvcA1kZTgbgFuGA_adMmgyVl';
export const ASSESSMENT_VERSION = '0.5.4';
export const CONSENT_VERSION = '0.3.0';
export const LAUNCH_PRICE_BDT = 118;
// Hard launch gate. Keep false until the explicit bKash sandbox/payment stage.
export const PAYMENTS_ENABLED = false;
export const MANGROVE_API_BASE = 'https://api.mangroveintel.com/api/v1';

// Public Cloudflare Turnstile site key for the production widget.
export const TURNSTILE_SITE_KEY = '0x4AAAAAAE-7TGlCENNH3L44';

// bKash UAT: before bKash's go-ahead, the payment button appears only for a
// visitor who opened the site with ?uat=<access code>. The server checks the
// same code before it creates any payment, so a visitor without the code cannot
// pay even if they find the button. The code is removed from the address bar
// as soon as it is read and kept only for this browser tab.
export const UAT_CODE_KEY = 'gcn_uat_code';
const UAT_CODE_RE = /^[A-Za-z0-9_-]{16,256}$/;
export function uatCode() {
  try {
    const url = new URL(window.location.href);
    const supplied = url.searchParams.get('uat');
    if (supplied !== null) {
      if (UAT_CODE_RE.test(supplied)) sessionStorage.setItem(UAT_CODE_KEY, supplied);
      url.searchParams.delete('uat');
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    }
    const saved = sessionStorage.getItem(UAT_CODE_KEY) || '';
    return UAT_CODE_RE.test(saved) ? saved : '';
  } catch { return ''; }
}
