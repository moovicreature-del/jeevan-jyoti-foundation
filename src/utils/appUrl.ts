// ============================================================================
// JEEVAN JYOTI FOUNDATION - OFFICIAL PUBLIC APP URL & DEEP-LINK HELPERS
// सभी सर्टिफिकेट, आई-कार्ड, QR कोड व शेयरिंग लिंक हेतु एकीकृत पब्लिक URL हेल्पर
// ============================================================================

export const OFFICIAL_PUBLIC_APP_URL = 'https://jeevan-jyoti-foundation-7eso.vercel.app';
export const OFFICIAL_PUBLIC_SHARE_URL = `${OFFICIAL_PUBLIC_APP_URL}/share`;

/**
 * Returns the public /share landing URL that shows the 2-option screen:
 * 1) Open Website, 2) Download / Install App.
 */
export function getAppShareLandingUrl(): string {
  return OFFICIAL_PUBLIC_SHARE_URL;
}

/**
 * Returns the publicly accessible production base URL for shareable links & QR codes.
 * Prevents local dev (`localhost`, `127.0.0.1`) or private preview sandbox (`*.run.app`) origins
 * from leaking into shared WhatsApp, Email, QR, or PDF links where external users cannot open them.
 */
export function getPublicAppBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    const origin = window.location.origin.replace(/\/$/, '');
    const host = (window.location.hostname || '').toLowerCase();

    const isLocalOrSandbox =
      !host ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.endsWith('.run.app') ||
      host.endsWith('.local') ||
      host.includes('webcontainer') ||
      host.includes('stackblitz') ||
      /^\d+\.\d+\.\d+\.\d+$/.test(host);

    if (!isLocalOrSandbox && origin.startsWith('http')) {
      return origin;
    }
  }

  return OFFICIAL_PUBLIC_APP_URL;
}

/**
 * Normalize phone to last 10 digits if possible
 */
function cleanTenDigitPhone(phone?: string | null): string {
  if (!phone) return '';
  const digits = String(phone).replace(/[^0-9]/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
}

/**
 * Public verification link for any ID card, certificate, receipt, or appointment letter.
 */
export function getCertificateVerifyUrl(certId: string): string {
  const baseUrl = getPublicAppBaseUrl();
  const id = (certId || '').trim();
  return `${baseUrl}/?verify=${encodeURIComponent(id)}`;
}

/**
 * Public direct download link that opens the Certificate/ID Download Portal pre-populated.
 */
export function getCertificateDirectDownloadUrl(certId: string, phone?: string | null): string {
  const baseUrl = getPublicAppBaseUrl();
  const cleanPhone = cleanTenDigitPhone(phone);
  const phoneParam = cleanPhone ? `&phone=${encodeURIComponent(cleanPhone)}` : '';
  return `${baseUrl}/?downloadCert=${encodeURIComponent((certId || '').trim())}${phoneParam}`;
}

/**
 * Public direct download link that opens the Staff ID Card & Appointment Letter Portal.
 */
export function getStaffDirectDownloadUrl(staffId: string, phone?: string | null): string {
  const baseUrl = getPublicAppBaseUrl();
  const cleanPhone = cleanTenDigitPhone(phone);
  const phoneParam = cleanPhone ? `&phone=${encodeURIComponent(cleanPhone)}` : '';
  return `${baseUrl}/?downloadStaffCard=${encodeURIComponent((staffId || '').trim())}${phoneParam}`;
}

/**
 * Sanitizes any incoming custom URL so sandbox/dead domain URLs are upgraded to live public URL.
 */
export function normalizeShareableUrl(url?: string | null, fallbackCertId?: string): string {
  if (!url || !url.trim()) {
    return fallbackCertId ? getCertificateVerifyUrl(fallbackCertId) : getPublicAppBaseUrl();
  }
  const trimmed = url.trim();
  if (
    trimmed.includes('localhost') ||
    trimmed.includes('127.0.0.1') ||
    trimmed.includes('.run.app') ||
    trimmed.includes('jeevanjyotifoundation.org')
  ) {
    try {
      const parsed = new URL(trimmed);
      const base = getPublicAppBaseUrl();
      // Convert /verify?cert_id=... into /?verify=...
      const certId = parsed.searchParams.get('cert_id') || parsed.searchParams.get('verify');
      if (parsed.pathname.includes('/verify') && certId) {
        return getCertificateVerifyUrl(certId);
      }
      return `${base}${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      return fallbackCertId ? getCertificateVerifyUrl(fallbackCertId) : getPublicAppBaseUrl();
    }
  }
  return trimmed;
}
