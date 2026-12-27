// ============================================================================
// JEEVAN JYOTI FOUNDATION - 2-OPTION APP ACTION CHOICE MODAL & /share CARD
// "Aap kya karna chahte hain?" -> 1) Website Kholien  2) App Download / Install
// ============================================================================

import React, { useEffect, useState, useCallback } from 'react';
import {
  X,
  Globe,
  Download,
  Smartphone,
  CheckCircle2,
  ExternalLink,
  MoreVertical,
  Share,
  ArrowRight,
  Sparkles,
  Check
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { OFFICIAL_PUBLIC_APP_URL } from '../../utils/appUrl';

export const APP_CHOICE_EVENT = 'open-app-choice-modal';

/**
 * Globally triggers the 2-option "Website Kholien / App Install Karein" popup modal.
 */
export function openAppActionChoiceModal(targetUrl?: string): void {
  if (typeof window === 'undefined') return;
  let url = targetUrl && targetUrl.trim() ? targetUrl.trim() : OFFICIAL_PUBLIC_APP_URL;
  try {
    const parsed = new URL(url, OFFICIAL_PUBLIC_APP_URL);
    if (
      parsed.hostname.toLowerCase() === 'jeevan-jyoti-foundation-7eso.vercel.app' &&
      parsed.pathname.replace(/\/+$/, '') === '/share'
    ) {
      url = OFFICIAL_PUBLIC_APP_URL;
    }
  } catch {
    url = OFFICIAL_PUBLIC_APP_URL;
  }
  window.dispatchEvent(new CustomEvent(APP_CHOICE_EVENT, { detail: { url } }));
}

/**
 * Helper to determine if an href points to the main JJF app URL or /share route
 * (without matching certificate verification or direct download deep-links).
 */
export function isOfficialAppChoiceHref(href: string | null | undefined): boolean {
  if (!href) return false;
  const trimmed = href.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed, OFFICIAL_PUBLIC_APP_URL);
    const host = parsed.hostname.toLowerCase();
    if (host !== 'jeevan-jyoti-foundation-7eso.vercel.app') {
      return false;
    }
    // Never hijack verify/download/membership/staff/admin deep links
    const hasDeepLinkQuery =
      parsed.searchParams.has('verify') ||
      parsed.searchParams.has('cert_id') ||
      parsed.searchParams.has('id') ||
      parsed.searchParams.has('certNo') ||
      parsed.searchParams.has('receipt_no') ||
      parsed.searchParams.has('downloadCert') ||
      parsed.searchParams.has('download_cert') ||
      parsed.searchParams.has('download') ||
      parsed.searchParams.has('downloadStaffCard') ||
      parsed.searchParams.has('staffCard') ||
      parsed.searchParams.has('staffId') ||
      parsed.searchParams.has('membership') ||
      parsed.searchParams.has('member') ||
      parsed.searchParams.has('admin');
    if (hasDeepLinkQuery) return false;

    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return cleanPath === '' || cleanPath === '/share';
  } catch {
    return false;
  }
}

interface ChoiceCardContentProps {
  targetUrl: string;
  onClose?: () => void;
  onOpenWebsite?: () => void;
  isStandalonePage?: boolean;
}

export const AppActionChoiceCard: React.FC<ChoiceCardContentProps> = ({
  targetUrl,
  onClose,
  onOpenWebsite,
  isStandalonePage = false
}) => {
  const { isInstalled, isIOS, isInstallable, hasDeferredPrompt, install } = usePWAInstall();
  const [showManualInstructions, setShowManualInstructions] = useState(false);
  const [installStatus, setInstallStatus] = useState<'idle' | 'prompting' | 'accepted' | 'dismissed' | 'manual'>('idle');
  const [statusMessage, setStatusMessage] = useState<string>('');

  const handleOptionOpenWebsite = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onOpenWebsite) {
      e.preventDefault();
      e.stopPropagation();
      onOpenWebsite();
      return;
    }

    // If modal is opened inside the live website itself on the root URL, simply close the modal and reveal the site
    if (typeof window !== 'undefined' && !isStandalonePage) {
      try {
        const currentHost = window.location.hostname.toLowerCase();
        const target = new URL(targetUrl || OFFICIAL_PUBLIC_APP_URL);
        if (currentHost === target.hostname.toLowerCase() && !window.location.pathname.startsWith('/share')) {
          e.preventDefault();
          e.stopPropagation();
          onClose?.();
          return;
        }
      } catch {}
    }

    // Otherwise navigate to the official website right in the browser (works inside preview & /share)
    if (onClose) {
      setTimeout(() => onClose(), 100);
    }
  };

  const handleOptionInstallApp = async () => {
    if (isInstalled) {
      setInstallStatus('accepted');
      setStatusMessage('यह ऐप आपके डिवाइस में पहले से इंस्टॉल है!');
      return;
    }

    // If no native deferred prompt is available (e.g. iOS Safari or browser withheld prompt), show step-by-step guide
    if (!isInstallable && !hasDeferredPrompt) {
      setShowManualInstructions(true);
      setInstallStatus('manual');
      setStatusMessage('Browser ke ⋮ Menu > Install App / Add to Home Screen par click karein');
      return;
    }

    setInstallStatus('prompting');
    const result = await install();
    if (result.outcome === 'accepted') {
      setInstallStatus('accepted');
      setStatusMessage('बधाई हो! ऐप सफलतापूर्वक इंस्टॉल हो रहा है।');
      setShowManualInstructions(false);
    } else if (result.outcome === 'dismissed') {
      setInstallStatus('dismissed');
      setStatusMessage('इंस्टॉलेशन रद्द किया गया। आप कभी भी फिर से कोशिश कर सकते हैं।');
    } else {
      setShowManualInstructions(true);
      setInstallStatus('manual');
      setStatusMessage('Browser ke ⋮ Menu > Install App / Add to Home Screen par click karein');
    }
  };

  return (
    <div
      className="relative w-full max-w-md rounded-3xl overflow-hidden border-2 border-amber-400/90 text-white shadow-2xl"
      style={{
        background: 'radial-gradient(ellipse at 50% 20%, #8A0000 0%, #580000 50%, #2D0000 88%, #160000 100%)',
        boxShadow: '0 24px 60px rgba(0,0,0,0.85), 0 0 32px rgba(212, 175, 55, 0.3)'
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Subtle Inner Gold Filigree Frame (matches Share Card) */}
      <div
        className="absolute inset-2 rounded-2xl pointer-events-none"
        style={{
          border: '1.5px double rgba(212, 175, 55, 0.75)'
        }}
      />

      {/* Corner Ornaments */}
      <div className="absolute top-3.5 left-3.5 text-amber-400/75 text-xs pointer-events-none">✦</div>
      <div className="absolute bottom-3.5 left-3.5 text-amber-400/75 text-xs pointer-events-none">✦</div>
      <div className="absolute bottom-3.5 right-3.5 text-amber-400/75 text-xs pointer-events-none">✦</div>

      {/* Top-Right Close Button (only in modal mode) */}
      {!isStandalonePage && onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3.5 right-3.5 z-20 w-9 h-9 rounded-full bg-black/50 hover:bg-amber-400 text-amber-200 hover:text-stone-950 border border-amber-400/60 flex items-center justify-center transition cursor-pointer shadow-md"
        >
          <X className="w-5 h-5" />
        </button>
      )}

      {/* Main Content */}
      <div className="relative z-10 px-5 pt-6 pb-6 sm:px-6 sm:pt-7 sm:pb-7 flex flex-col items-center text-center space-y-4">
        {/* Top Badge */}
        <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-stone-950 text-[10px] font-black uppercase tracking-wider shadow-md">
          <Sparkles className="w-3 h-3" />
          <span>Jeevan Jyoti Foundation • ग़ाज़ीपुर</span>
        </div>

        {/* Glowing Foundation Logo */}
        <div className="relative">
          <div className="absolute -inset-2 rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 opacity-60 blur-sm animate-pulse" />
          <div className="relative w-20 h-20 rounded-full bg-slate-950 p-1.5 border-2 border-amber-300 shadow-2xl flex items-center justify-center">
            <BrandLogo size={68} className="drop-shadow-lg" />
          </div>
        </div>

        {/* Heading */}
        <div className="space-y-1">
          <h2
            className="text-xl sm:text-2xl font-black font-serif text-amber-300 tracking-wide"
            style={{ textShadow: '0 2px 10px rgba(0,0,0,0.85)' }}
          >
            Aap kya karna chahte hain?
          </h2>
          <p className="text-xs text-amber-100/85 font-medium">
            जीवन ज्योति फाउंडेशन — कृपया नीचे अपना विकल्प चुनें
          </p>
        </div>

        {/* Gold Divider */}
        <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-amber-400/90 to-transparent" />

        {/* Two Large Stacked Thumb-Friendly Options */}
        <div className="w-full space-y-3">
          {/* OPTION 1: OPEN WEBSITE */}
          <a
            href={targetUrl || OFFICIAL_PUBLIC_APP_URL}
            data-bypass-app-choice="true"
            onClick={handleOptionOpenWebsite}
            rel="noopener noreferrer"
            className="group w-full min-h-[76px] p-4 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 hover:from-amber-300 hover:to-yellow-200 text-stone-950 border-2 border-amber-200 shadow-xl transition-all active:scale-[0.98] flex items-center gap-3.5 text-left cursor-pointer"
          >
            <div className="w-12 h-12 rounded-xl bg-stone-950/15 border border-stone-950/20 flex items-center justify-center shrink-0">
              <Globe className="w-6 h-6 text-stone-950" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-base sm:text-lg font-black leading-tight flex items-center gap-1.5">
                <span>Website Kholien / Search Karein</span>
              </div>
              <div className="text-[11px] sm:text-xs font-semibold text-stone-900/90 mt-0.5 leading-snug">
                Browser me bina download kiye turant kholein
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-stone-950/10 flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
              <ExternalLink className="w-4 h-4 text-stone-950" />
            </div>
          </a>

          {/* OPTION 2: DOWNLOAD / INSTALL APP */}
          <button
            type="button"
            onClick={handleOptionInstallApp}
            disabled={installStatus === 'prompting'}
            className="group w-full min-h-[76px] p-4 rounded-2xl bg-black/55 hover:bg-black/75 text-white border-2 border-amber-400/85 hover:border-amber-300 shadow-xl transition-all active:scale-[0.98] flex items-center gap-3.5 text-left cursor-pointer disabled:opacity-80"
          >
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 border border-emerald-300/60 flex items-center justify-center shrink-0 shadow-md">
              {isInstalled || installStatus === 'accepted' ? (
                <CheckCircle2 className="w-6 h-6 text-white" />
              ) : (
                <Download className="w-6 h-6 text-white" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-base sm:text-lg font-black text-amber-300 leading-tight flex items-center gap-1.5">
                <span>
                  {isInstalled
                    ? 'App Installed Hai ✓'
                    : installStatus === 'prompting'
                    ? 'Install Prompt Khul Raha Hai...'
                    : '📲 App Download / Install Karein'}
                </span>
              </div>
              <div className="text-[11px] sm:text-xs font-medium text-amber-100/90 mt-0.5 leading-snug">
                Mobile me App ki tarah install karein, fast aur offline chalega
              </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-amber-400/20 flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
              <ArrowRight className="w-4 h-4 text-amber-300" />
            </div>
          </button>
        </div>

        {/* Status / Success Banner */}
        {installStatus === 'accepted' && statusMessage && (
          <div className="w-full p-3 rounded-xl bg-emerald-950/90 border border-emerald-400/80 text-emerald-100 text-xs font-bold flex items-center gap-2 text-left">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {installStatus === 'dismissed' && statusMessage && (
          <div className="w-full p-2.5 rounded-xl bg-amber-950/80 border border-amber-400/50 text-amber-200 text-xs font-medium">
            {statusMessage}
          </div>
        )}

        {/* Step-by-Step Manual Install Instructions (shown inside same modal when beforeinstallprompt is unavailable) */}
        {showManualInstructions && !isInstalled && (
          <div className="w-full p-3.5 rounded-2xl bg-black/75 border-2 border-amber-400/75 text-left space-y-2.5 animate-fadeIn">
            <div className="flex items-center gap-2 text-amber-300 font-black text-xs sm:text-sm">
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>App Install Karne Ka Aasaan Tarika:</span>
            </div>

            <div className="p-2.5 rounded-xl bg-amber-400/15 border border-amber-400/40 text-xs text-white font-bold leading-relaxed flex items-start gap-2">
              <MoreVertical className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>
                Browser ke <span className="text-amber-300 font-black">⋮ Menu &gt; Install App / Add to Home Screen</span> par click karein
              </span>
            </div>

            <ol className="text-[11px] sm:text-xs text-amber-100/90 space-y-1.5 pl-4 list-decimal">
              <li>
                Chrome / Edge me upar right side ke <strong className="text-amber-300">⋮ Menu</strong> icon par tap karein.
              </li>
              <li>
                List me <strong className="text-amber-300">"Install App"</strong> ya <strong className="text-amber-300">"Add to Home Screen"</strong> chunein.
              </li>
              <li>
                Confirm karne par Jeevan Jyoti Foundation app aapke mobile screen par aa jayega!
              </li>
            </ol>

            {isIOS && (
              <div className="p-2 rounded-lg bg-sky-950/70 border border-sky-400/50 text-[11px] text-sky-100 flex items-start gap-2">
                <Share className="w-3.5 h-3.5 text-sky-300 shrink-0 mt-0.5" />
                <span>
                  <strong>iPhone / iPad (Safari):</strong> Neeche <strong>Share</strong> button par tap karein &gt; <strong>Add to Home Screen</strong> chunein.
                </span>
              </div>
            )}
          </div>
        )}

        {/* Subtle Footer URL */}
        <div className="text-[10px] font-mono text-amber-200/70 pt-1 break-all">
          {OFFICIAL_PUBLIC_APP_URL}
        </div>
      </div>
    </div>
  );
};

interface AppActionChoiceModalProps {
  onOpenWebsiteDirect?: () => void;
}

/**
 * Root-mounted Modal / Bottom-Sheet controlled globally via `openAppActionChoiceModal()`.
 * Supports:
 * - Click outside backdrop to close
 * - ✕ Close button to close
 * - Escape key to close
 * - Browser Back button (popstate) to close without leaving the page
 */
export const AppActionChoiceModal: React.FC<AppActionChoiceModalProps> = ({ onOpenWebsiteDirect }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [targetUrl, setTargetUrl] = useState(OFFICIAL_PUBLIC_APP_URL);
  const historyPushedRef = React.useRef(false);

  const closeModal = useCallback(() => {
    setIsOpen(false);
    if (historyPushedRef.current && typeof window !== 'undefined') {
      historyPushedRef.current = false;
      try {
        if (window.history.state && window.history.state.jjfAppChoiceModal) {
          window.history.back();
        }
      } catch {}
    }
  }, []);

  useEffect(() => {
    const handleOpen = (e: Event) => {
      const customEvent = e as CustomEvent<{ url?: string }>;
      const incomingUrl = customEvent.detail?.url || OFFICIAL_PUBLIC_APP_URL;
      setTargetUrl(incomingUrl);
      setIsOpen(true);

      if (typeof window !== 'undefined' && !historyPushedRef.current) {
        try {
          window.history.pushState({ ...(window.history.state || {}), jjfAppChoiceModal: true }, '', window.location.href);
          historyPushedRef.current = true;
        } catch {}
      }
    };

    window.addEventListener(APP_CHOICE_EVENT, handleOpen);
    return () => {
      window.removeEventListener(APP_CHOICE_EVENT, handleOpen);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeModal();
      }
    };

    const handlePopState = () => {
      historyPushedRef.current = false;
      setIsOpen(false);
    };

    // Lock background scrolling softly while modal is open
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('popstate', handlePopState);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isOpen, closeModal]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md animate-fadeIn"
      onClick={closeModal}
      role="dialog"
      aria-modal="true"
      aria-label="Aap kya karna chahte hain?"
    >
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto px-2 pb-2 sm:p-0">
        <AppActionChoiceCard
          targetUrl={targetUrl}
          onClose={closeModal}
          onOpenWebsite={
            onOpenWebsiteDirect
              ? () => {
                  closeModal();
                  onOpenWebsiteDirect();
                }
              : undefined
          }
        />
      </div>
    </div>
  );
};

export default AppActionChoiceModal;
