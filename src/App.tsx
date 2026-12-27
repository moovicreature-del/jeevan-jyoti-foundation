import React, { useState, useEffect } from 'react';
import { Share2 } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { ActionCenter } from './components/ActionCenter';
import { FourPillars } from './components/FourPillars';
import { LiveImpactDashboard } from './components/LiveImpactDashboard';
import { GhazipurMap } from './components/GhazipurMap';
import { VolunteerTaskPortal } from './components/VolunteerTaskPortal';
import { RecentEventsCarouselSkeleton } from './components/RecentEventsCarousel';
import { VideoShowcase } from './components/VideoShowcase';
import { DonationWallOfFame } from './components/DonationWallOfFame';
import { VolunteerLeaderboard } from './components/VolunteerLeaderboard';
import { VolunteerVoices } from './components/VolunteerVoices';
import { ImpactStories } from './components/ImpactStories';
import { CertificateVerificationPortal } from './components/CertificateVerificationPortal';
import { VerifyPage } from './components/VerifyPage';
import { Footer } from './components/Footer';
import { HomeNoticeBanner } from './components/HomeNoticeBanner';
import { HomePhotoSlider } from './components/HomePhotoSlider';
import { CampaignGallerySliderSkeleton } from './components/CampaignGallerySlider';
import { ErrorBoundary } from './components/common/ErrorBoundary';

// Lazy Loaded Heavy Gallery & Carousel Components for Peak Page Performance
const CampaignGallerySlider = React.lazy(() => import('./components/CampaignGallerySlider'));
const RecentEventsCarousel = React.lazy(() => import('./components/RecentEventsCarousel'));

// Utilities and Floating tools
import { JyotiBot } from './components/JyotiBot';
import { NetworkStatusToast } from './components/NetworkStatusToast';
import { PwaInstallBanner } from './components/PwaInstallBanner';
import { InsecureHttpAlert } from './components/common/InsecureHttpAlert';
import { FloatingShareToolbar } from './components/FloatingShareToolbar';
import { FestivalGreetingsPortal } from './components/FestivalGreetingsPortal';
import { ProfessionalFormsPortal } from './components/ProfessionalFormsPortal';
import { MotivationalQuotesPosterStudio } from './components/quotes/MotivationalQuotesPosterStudio';
import { ManagerSecretarySpotlight } from './components/ManagerSecretarySpotlight';

import { Volunteer, TaskRecord, DonationRecord, FestivalGreetingRecord } from './types';
import { initAutomatedPublicArchiveBackgroundSync } from './services/publicVerifiedArchiveService';
import { autoHydrateFromGitHubSyncedData } from './services/adminService';
import { useHomeContent } from './context/HomeContentContext';
import { GlobalSkeletonLoader } from './components/common/GlobalSkeletonLoader';
import { getPublicAppBaseUrl } from './utils/appUrl';

// Direct Modals Imports
import { VolunteerCertificateModal } from './components/VolunteerCertificateModal';
import { DonationCertificateModal } from './components/DonationCertificateModal';
import { Donation80GReceiptView } from './components/donation/Donation80GReceiptView';
import { Donation80GPortal } from './components/donation/Donation80GPortal';
import { DonorDashboardModal } from './components/donation/DonorDashboardModal';
import { SwayamSewakCardModal } from './components/SwayamSewakCardModal';
import { TaskAppreciationCardModal } from './components/TaskAppreciationCardModal';
import { FestivalCertificateModal } from './components/FestivalCertificateModal';
import { AnnualSummaryReportModal } from './components/AnnualSummaryReportModal';
import { AnnualReportCardModal } from './components/AnnualReportCardModal';
import { SuperAdminPortal } from './components/admin/SuperAdminPortal';
import { CameraQrScannerModal } from './components/CameraQrScannerModal';
import { OtpVerificationModal } from './components/OtpVerificationModal';
import { FirebasePhoneAuthModal } from './components/FirebasePhoneAuthModal';
import { TwilioWhatsAppOtpModal } from './components/TwilioWhatsAppOtpModal';
import { DownloadCertificatesModal } from './components/DownloadCertificatesModal';
import { QuickDonateOverlay } from './components/donation/QuickDonateOverlay';
import { GoogleDriveHubModal } from './components/drive/GoogleDriveHubModal';
import { StaffHubModal } from './components/staff/StaffHubModal';
import { NgoMembershipModal } from './components/membership/NgoMembershipModal';
import { AppSocialShareModal } from './components/common/AppSocialShareModal';
import {
  AppActionChoiceModal,
  openAppActionChoiceModal,
  isOfficialAppChoiceHref
} from './components/common/AppActionChoiceModal';
import { ShareLandingPage } from './components/common/ShareLandingPage';

export function App() {
  const { isLoading: isFirestoreLoading } = useHomeContent();
  const [verifyRouteId, setVerifyRouteId] = useState<string | null>(null);
  const [isShareLandingRoute, setIsShareLandingRoute] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const cleanPath = (window.location.pathname || '').replace(/\/+$/, '');
    return cleanPath === '/share';
  });

  // App Social Share & 3D Logo Poster Modal state
  const [showAppSocialShareModal, setShowAppSocialShareModal] = useState<boolean>(false);
  const [appShareTab, setAppShareTab] = useState<'general' | 'quotes' | 'volunteer' | 'donation'>('general');

  // NGO Membership Portal state
  const [showMembershipModal, setShowMembershipModal] = useState<boolean>(false);
  const [membershipModalTab, setMembershipModalTab] = useState<'plans' | 'payment' | 'download'>('plans');
  const [membershipModalPhone, setMembershipModalPhone] = useState<string>('');

  // Modals state
  const [selectedVolunteer, setSelectedVolunteer] = useState<Volunteer | null>(null);
  const [selectedIdCardVol, setSelectedIdCardVol] = useState<Volunteer | null>(null);
  const [selectedTask, setSelectedTask] = useState<TaskRecord | null>(null);
  const [selectedDonation, setSelectedDonation] = useState<DonationRecord | null>(null);
  const [selectedFestivalGreeting, setSelectedFestivalGreeting] = useState<FestivalGreetingRecord | null>(null);
  const [showDonateModal, setShowDonateModal] = useState(false);
  const [showQuickDonateModal, setShowQuickDonateModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showAnnualReportCardModal, setShowAnnualReportCardModal] = useState(false);
  const [showMyDonationsModal, setShowMyDonationsModal] = useState(false);
  const [showAdminLoginModal, setShowAdminLoginModal] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const hasAdminParam = urlParams.get('admin') === 'true' || window.location.hash === '#admin';
      const wasOpen = sessionStorage.getItem('jjf_admin_portal_open') === 'true';
      const hasActiveSession = Boolean(
        sessionStorage.getItem('jjf_demo_admin') || localStorage.getItem('jjf_active_admin_session')
      );
      return (hasAdminParam || wasOpen) && hasActiveSession;
    }
    return false;
  });

  const handleOpenAdminModal = () => {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('jjf_admin_portal_open', 'true');
    }
    setShowAdminLoginModal(true);
  };

  const handleCloseAdminModal = () => {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('jjf_admin_portal_open');
    }
    setShowAdminLoginModal(false);
  };

  // Web Share API handler for #home-gallery-showcase NGO campaign showcase
  const handleShareCampaignGallery = async () => {
    const shareUrl = `${getPublicAppBaseUrl()}/#home-gallery-showcase`;
    const shareData = {
      title: 'जीवन ज्योति फाउंडेशन - ग़ाज़ीपुर सेवा अभियानों की लाइव फ़ोटो गैलरी',
      text: 'जीवन ज्योति फाउंडेशन, ग़ाज़ीपुर के शिक्षा, अन्नपूर्णा भोजन व स्वास्थ्य सेवा अभियानों की लाइव फ़ोटो गैलरी देखें:',
      url: shareUrl,
    };

    if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
        toast.success('अभियान गैलरी सफलतापूर्वक शेयर की गई!', { icon: '📢' });
        return;
      } catch (err: unknown) {
        if ((err as Error)?.name === 'AbortError') {
          return; // User cancelled the share dialog
        }
      }
    }

    // Fallback: Copy link to clipboard with friendly notification
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(`${shareData.text}\n${shareUrl}`);
        toast.success('अभियान गैलरी का लिंक क्लिपबोर्ड में कॉपी हो गया! अब आप इसे कहीं भी शेयर कर सकते हैं।', {
          duration: 3500,
          icon: '📋'
        });
      } else {
        toast.success(`गैलरी लिंक: ${shareUrl}`, { duration: 3000 });
      }
    } catch {
      toast.error('शेयर करने में असमर्थ। कृपया लिंक मैन्युअली कॉपी करें।');
    }
  };

  const [showQrScannerModal, setShowQrScannerModal] = useState(false);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [showFirebasePhoneModal, setShowFirebasePhoneModal] = useState(false);
  const [showTwilioWhatsAppModal, setShowTwilioWhatsAppModal] = useState(false);
  const [showDownloadCertificatesModal, setShowDownloadCertificatesModal] = useState(false);
  const [downloadCertInitialPhone, setDownloadCertInitialPhone] = useState<string>('');
  const [downloadCertInitialId, setDownloadCertInitialId] = useState<string>('');
  const [downloadCertInitialTab, setDownloadCertInitialTab] = useState<string>('all');
  const [showGoogleDriveModal, setShowGoogleDriveModal] = useState(false);
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [staffModalTab, setStaffModalTab] = useState<'options' | 'registration' | 'download'>('options');
  const [urlStaffId, setUrlStaffId] = useState<string | null>(null);
  const [urlStaffPhone, setUrlStaffPhone] = useState<string | null>(null);
  const [activeFormTab, setActiveFormTab] = useState<'appreciation' | 'volunteer' | 'festival' | 'verification' | 'donation' | null>(null);

  // Check URL params and boot background services on mount
  useEffect(() => {
    // Purge any obsolete/stale legacy logo and seal cache from browser memory permanently
    if (typeof window !== 'undefined') {
      try {
        const logoKey = localStorage.getItem('jjf_custom_logo');
        if (logoKey && (logoKey.includes('old') || logoKey.includes('1791445209912') || logoKey.includes('1791445272050') || logoKey.includes('cloudinary'))) {
          localStorage.removeItem('jjf_custom_logo');
        }
        const sealKey = localStorage.getItem('jjf_custom_certificate_seal');
        if (sealKey && (sealKey.includes('old') || sealKey.includes('76347e15') || sealKey.includes('cloudinary') || sealKey.includes('imgur'))) {
          localStorage.removeItem('jjf_custom_certificate_seal');
        }
        const thumbKey = localStorage.getItem('jjf_custom_thumbnail');
        if (thumbKey && (thumbKey.includes('old') || thumbKey.includes('1791445209912') || thumbKey.includes('1791445272050') || thumbKey.includes('cloudinary'))) {
          localStorage.removeItem('jjf_custom_thumbnail');
        }
        const homeContentStr = localStorage.getItem('jjf_home_content');
        if (homeContentStr) {
          const hc = JSON.parse(homeContentStr);
          let changed = false;
          if (hc.appLogoUrl) {
            if (hc.appLogoUrl.includes('ngo_logo') || hc.appLogoUrl.includes('1791445209912') || hc.appLogoUrl.includes('1791445272050') || hc.appLogoUrl.includes('old')) {
              hc.appLogoUrl = '';
              changed = true;
            } else {
              localStorage.removeItem('jjf_logo_permanently_deleted');
            }
          } else {
            const custom = localStorage.getItem('jjf_custom_logo');
            if (custom && !custom.includes('ngo_logo') && !custom.includes('1791445209912') && !custom.includes('1791445272050') && !custom.includes('old')) {
              hc.appLogoUrl = custom;
              localStorage.removeItem('jjf_logo_permanently_deleted');
              changed = true;
            }
          }
          if (hc.appThumbnailUrl) {
            if (
              hc.appThumbnailUrl.includes('ngo_logo') ||
              hc.appThumbnailUrl.includes('1791445209912') ||
              hc.appThumbnailUrl.includes('1791445272050') ||
              hc.appThumbnailUrl.includes('1793441166525') ||
              hc.appThumbnailUrl.includes('old')
            ) {
              hc.appThumbnailUrl = '';
              localStorage.removeItem('jjf_custom_thumbnail');
              changed = true;
            } else {
              localStorage.removeItem('jjf_thumb_permanently_deleted');
            }
          }
          if (hc.certificateSealUrl && (hc.certificateSealUrl.includes('old') || hc.certificateSealUrl.includes('76347e15') || hc.certificateSealUrl.includes('cloudinary'))) {
            hc.certificateSealUrl = '/uploads/official_seal.png';
            changed = true;
          }
          if (changed) {
            localStorage.setItem('jjf_home_content', JSON.stringify(hc));
          }
        }
      } catch {}
    }

    // Automated background service: Archive all issued certificates to Firestore 'public_verified_archive'
    initAutomatedPublicArchiveBackgroundSync().catch(() => {});

    // Automatically hydrate newest data pushed to GitHub so live link immediately updates
    autoHydrateFromGitHubSyncedData().catch(() => {});

    // Listen for Staff Modal Custom Events
    const handleOpenStaffEvent = (e: any) => {
      setStaffModalTab(e.detail?.tab || 'options');
      if (e.detail?.staffId) {
        setUrlStaffId(e.detail.staffId);
      }
      setShowStaffModal(true);
    };
    const handleOpenStaffReg = () => {
      setStaffModalTab('registration');
      setUrlStaffId(null);
      setShowStaffModal(true);
    };
    const handleOpenStaffCard = () => {
      setStaffModalTab('download');
      setShowStaffModal(true);
    };

    const handleOpenMembershipModal = (e: any) => {
      const tab = e?.detail?.tab || 'plans';
      const phone = e?.detail?.phone || '';
      if (tab === 'download' || tab === 'payment') {
        setMembershipModalTab(tab);
      } else {
        setMembershipModalTab('plans');
      }
      if (phone) setMembershipModalPhone(phone);
      setShowMembershipModal(true);
    };

    window.addEventListener('open-staff-modal', handleOpenStaffEvent);
    window.addEventListener('open-staff-registration', handleOpenStaffReg);
    window.addEventListener('open-staff-id-card', handleOpenStaffCard);
    window.addEventListener('open-membership-modal', handleOpenMembershipModal);

    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const pathname = window.location.pathname || '';
      let verifyParam =
        urlParams.get('verify') ||
        urlParams.get('cert_id') ||
        urlParams.get('id') ||
        urlParams.get('certNo') ||
        urlParams.get('receipt_no');

      if (!verifyParam && pathname.startsWith('/verify/')) {
        const segment = decodeURIComponent(pathname.replace(/^\/verify\/?/, '').split('/')[0] || '').trim();
        if (segment) verifyParam = segment;
      }

      if (verifyParam) {
        setVerifyRouteId(verifyParam);
      }

      // Check for direct membership URL
      const membershipParam = urlParams.get('membership') || urlParams.get('member');
      if (membershipParam || window.location.hash === '#membership') {
        const tab = urlParams.get('membershipTab') || urlParams.get('memberTab') || urlParams.get('tab');
        if (tab === 'download' || tab === 'payment') {
          setMembershipModalTab(tab);
        } else {
          setMembershipModalTab('plans');
        }
        const phone = urlParams.get('phone') || urlParams.get('mobile');
        if (phone) {
          setMembershipModalPhone(phone);
        }
        setShowMembershipModal(true);
      }

      // Check for direct download link (e.g. from approval SMS or WhatsApp)
      const downloadCertParam =
        urlParams.get('downloadCert') ||
        urlParams.get('download_cert') ||
        urlParams.get('download');
      const phoneParam = urlParams.get('phone') || urlParams.get('mobile');

      if (downloadCertParam || (phoneParam && urlParams.get('action') === 'download')) {
        if (phoneParam) {
          setDownloadCertInitialPhone(phoneParam);
        }
        if (downloadCertParam) {
          setDownloadCertInitialId(downloadCertParam);
        }
        const tabParam = urlParams.get('tab') || urlParams.get('type');
        if (tabParam) {
          setDownloadCertInitialTab(tabParam);
        }
        setShowDownloadCertificatesModal(true);
      }

      const staffParam =
        urlParams.get('downloadStaffCard') ||
        urlParams.get('staffCard') ||
        urlParams.get('staffId');
      if (staffParam) {
        setUrlStaffId(staffParam);
        if (phoneParam) {
          setUrlStaffPhone(phoneParam);
        }
        setStaffModalTab('download');
        setShowStaffModal(true);
      }
      const phoneAuthParam = urlParams.get('phone_auth') || urlParams.get('otp_login') || urlParams.get('firebase_auth');
      if (phoneAuthParam) {
        setShowFirebasePhoneModal(true);
      }
      const whatsappParam = urlParams.get('whatsapp_otp') || urlParams.get('twilio_otp') || urlParams.get('wa_otp');
      if (whatsappParam) {
        setShowTwilioWhatsAppModal(true);
      }

      // Check for direct PWA App Install parameter
      const installParam = urlParams.get('install') || urlParams.get('pwa') || urlParams.get('app_install');
      if (installParam || window.location.hash === '#install') {
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('open-pwa-install-modal'));
        }, 300);
      }
    }

    const handleOpenFirebasePhone = () => setShowFirebasePhoneModal(true);
    const handleOpenWhatsAppOtp = () => setShowTwilioWhatsAppModal(true);
    const handleOpenAppShareEvent = (e: any) => {
      if (e?.detail?.tab) {
        setAppShareTab(e.detail.tab);
      } else {
        setAppShareTab('general');
      }
      setShowAppSocialShareModal(true);
    };

    window.addEventListener('open-firebase-phone-auth', handleOpenFirebasePhone);
    window.addEventListener('open-firebase-phone-modal', handleOpenFirebasePhone);
    window.addEventListener('open-whatsapp-otp', handleOpenWhatsAppOtp);
    window.addEventListener('open-twilio-whatsapp-modal', handleOpenWhatsAppOtp);
    window.addEventListener('open-app-share-modal', handleOpenAppShareEvent);
    window.addEventListener('open-app-share', handleOpenAppShareEvent);

    // Check for direct share url parameter
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const shareParam = urlParams.get('share') || urlParams.get('share_app') || urlParams.get('app_share');
      if (shareParam || window.location.hash === '#share') {
        if (['general', 'quotes', 'volunteer', 'donation'].includes(shareParam as string)) {
          setAppShareTab(shareParam as any);
        }
        setShowAppSocialShareModal(true);
      }
    }

    const handleGlobalAppLinkClick = (e: MouseEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.getAttribute('data-bypass-app-choice') === 'true') return;
      const href = anchor.getAttribute('href');
      if (isOfficialAppChoiceHref(href)) {
        e.preventDefault();
        e.stopPropagation();
        openAppActionChoiceModal(href || undefined);
      }
    };

    const handleShareRoutePopState = () => {
      const cleanPath = (window.location.pathname || '').replace(/\/+$/, '');
      setIsShareLandingRoute(cleanPath === '/share');
    };

    document.addEventListener('click', handleGlobalAppLinkClick, true);
    window.addEventListener('popstate', handleShareRoutePopState);

    return () => {
      document.removeEventListener('click', handleGlobalAppLinkClick, true);
      window.removeEventListener('popstate', handleShareRoutePopState);
      window.removeEventListener('open-staff-modal', handleOpenStaffEvent);
      window.removeEventListener('open-staff-registration', handleOpenStaffReg);
      window.removeEventListener('open-staff-id-card', handleOpenStaffCard);
      window.removeEventListener('open-membership-modal', handleOpenMembershipModal);
      window.removeEventListener('open-firebase-phone-auth', handleOpenFirebasePhone);
      window.removeEventListener('open-firebase-phone-modal', handleOpenFirebasePhone);
      window.removeEventListener('open-whatsapp-otp', handleOpenWhatsAppOtp);
      window.removeEventListener('open-twilio-whatsapp-modal', handleOpenWhatsAppOtp);
      window.removeEventListener('open-app-share-modal', handleOpenAppShareEvent);
      window.removeEventListener('open-app-share', handleOpenAppShareEvent);
    };
  }, []);

  const handleDonationSuccess = (newDonation: DonationRecord) => {
    setShowDonateModal(false);
    setSelectedDonation(newDonation);
  };

  const handleScanResult = (resultId: string) => {
    setVerifyRouteId(resultId);
  };

  const handleOpenFormTab = (tab: 'appreciation' | 'volunteer' | 'festival' | 'verification' | 'donation') => {
    setActiveFormTab(tab);
    setTimeout(() => {
      const element = document.getElementById('official-forms');
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 50);
  };

  // Dedicated /share landing route (2-option Website / App Download screen)
  if (isShareLandingRoute) {
    return (
      <ErrorBoundary>
        <ShareLandingPage
          onOpenWebsite={() => {
            setIsShareLandingRoute(false);
            if (typeof window !== 'undefined' && window.history?.replaceState) {
              window.history.replaceState({}, '', '/');
            }
          }}
        />
        <Toaster position="top-center" reverseOrder={false} />
      </ErrorBoundary>
    );
  }

  // If user requested a direct verification page
  if (verifyRouteId) {
    return (
      <div className="min-h-screen bg-[#FFFDF9] text-gray-900 flex flex-col font-sans">
        <InsecureHttpAlert />
        <VerifyPage
          initialCertId={verifyRouteId}
          onBack={() => {
            setVerifyRouteId(null);
            if (typeof window !== 'undefined' && window.history?.replaceState) {
              window.history.replaceState({}, '', '/');
            }
          }}
          onDownloadCertificate={({ certId, type, phone }) => {
            const cleanPhone = (phone || '').replace(/[^0-9]/g, '').slice(-10);
            setVerifyRouteId(null);
            if (typeof window !== 'undefined' && window.history?.replaceState) {
              window.history.replaceState({}, '', '/');
            }
            if (type === 'staff_id' || certId.toUpperCase().includes('STF')) {
              setUrlStaffId(certId.replace(/-APPT$/i, ''));
              if (cleanPhone) setUrlStaffPhone(cleanPhone);
              setStaffModalTab('download');
              setShowStaffModal(true);
            } else if (type === 'membership_cert' || certId.toUpperCase().includes('MEM')) {
              if (cleanPhone) setMembershipModalPhone(cleanPhone);
              setMembershipModalTab('download');
              setShowMembershipModal(true);
            } else {
              if (cleanPhone && cleanPhone.length === 10) {
                setDownloadCertInitialPhone(cleanPhone);
              }
              setDownloadCertInitialId(certId);
              setDownloadCertInitialTab(type || 'all');
              setShowDownloadCertificatesModal(true);
            }
          }}
        />
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFDF9] text-gray-900 flex flex-col font-sans selection:bg-amber-200 relative">
      {/* Insecure HTTP warning alert for PWA compliance */}
      <InsecureHttpAlert />

      {/* PWA Notification banner */}
      <PwaInstallBanner />

      {/* Dynamic Home Notice Board Banner from Firestore (Tab 2) */}
      <HomeNoticeBanner onOpenAdmin={handleOpenAdminModal} />

      {/* Header Navigation */}
      <Navbar
        onOpenDonate={() => setShowDonateModal(true)}
        onOpenReport={() => setShowReportModal(true)}
        onOpenAdmin={handleOpenAdminModal}
        onOpenGoogleDrive={() => setShowGoogleDriveModal(true)}
        onOpenStaff={(tab) => {
          setStaffModalTab(tab || 'options');
          setShowStaffModal(true);
        }}
        onOpenMembership={(tab) => {
          setMembershipModalTab(tab || 'plans');
          setShowMembershipModal(true);
        }}
        onOpenAppShare={() => {
          setAppShareTab('general');
          setShowAppSocialShareModal(true);
        }}
      />

      {/* Main Content Sections */}
      <main className="flex-1">
        <HeroSection
          onOpenDonate={() => handleOpenFormTab('donation')}
          onOpenVolunteerPortal={() => handleOpenFormTab('volunteer')}
          onOpenAdmin={handleOpenAdminModal}
          onOpenStaff={(tab) => {
            setStaffModalTab(tab || 'options');
            setShowStaffModal(true);
          }}
          onOpenAppShare={() => {
            setAppShareTab('general');
            setShowAppSocialShareModal(true);
          }}
        />

        {/* Action Hub Strip */}
        <ActionCenter
          onOpenQuickDonate={() => setShowQuickDonateModal(true)}
          onOpenDownloadCertificates={() => {
            setDownloadCertInitialTab('all');
            setShowDownloadCertificatesModal(true);
          }}
          onOpenDonate={() => handleOpenFormTab('donation')}
          onOpenVolunteerCert={() => {
            setDownloadCertInitialTab('volunteer_cert');
            setShowDownloadCertificatesModal(true);
          }}
          onOpenDonationCert={() => handleOpenFormTab('donation')}
          onOpenIdCard={() => handleOpenFormTab('volunteer')}
          onOpenTaskCert={() => handleOpenFormTab('appreciation')}
          onOpenAnnualReport={() => setShowAnnualReportCardModal(true)}
          onOpenFestivalPortal={() => handleOpenFormTab('festival')}
          onOpenQrScanner={() => handleOpenFormTab('verification')}
          onOpenGoogleDrive={() => setShowGoogleDriveModal(true)}
          onOpenStaff={(tab) => {
            setStaffModalTab(tab || 'options');
            setShowStaffModal(true);
          }}
          onOpenMembership={(tab) => {
            setMembershipModalTab(tab || 'plans');
            setShowMembershipModal(true);
          }}
        />

        {/* Manager / Secretary Executive Leadership Spotlight & Message */}
        <ManagerSecretarySpotlight
          onOpenStaff={(tab) => {
            setStaffModalTab(tab || 'options');
            setShowStaffModal(true);
          }}
          onOpenVolunteerPortal={() => handleOpenFormTab('volunteer')}
          onOpenDonate={() => handleOpenFormTab('donation')}
        />

        {/* Home Page Photo Slider Showcase (Automatic Smooth Slideshow) */}
        <section id="home-gallery-showcase" className="py-10 bg-gradient-to-b from-amber-50/70 via-white to-amber-50/40 border-y border-amber-200/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#8B0000] text-white text-xs font-black uppercase tracking-wider mb-2 shadow-xs">
                  <span>📸 जमीनी सेवा गतिविधियां (Ground Action Live Slides)</span>
                </div>
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 font-serif">
                  ग़ाज़ीपुर सेवा अभियानों की लाइव फ़ोटो गैलरी
                </h2>
                <p className="text-xs sm:text-sm text-gray-600 font-medium mt-1">
                  निःशुल्क शिक्षा, अन्नपूर्णा भोजन, चिकित्सा शिविर एवं पर्यावरण संरक्षण की स्वचालित झलकियां
                </p>
              </div>

              <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap self-start sm:self-auto">
                <button
                  type="button"
                  onClick={handleShareCampaignGallery}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-slate-950 font-black text-xs shadow-md hover:shadow-lg transition-all flex items-center gap-1.5 cursor-pointer border border-amber-300 hover:scale-[1.02] active:scale-[0.98]"
                  title="सोशल मीडिया पर अभियान गैलरी शेयर करें"
                >
                  <Share2 className="w-4 h-4 text-slate-950" />
                  <span>अभियान शेयर करें (Share)</span>
                </button>

                <button
                  onClick={handleOpenAdminModal}
                  className="text-xs font-bold text-[#8B0000] hover:text-[#5a0000] underline cursor-pointer flex items-center gap-1 py-1"
                  title="एडमिन पोर्टल से फ़ोटो जोड़ें / बदलें"
                >
                  <span>एडमिन लॉगिन से फ़ोटो बदलें / जोड़ें</span>
                  <span>→</span>
                </button>
              </div>
            </div>

            {/* Main Interactive Clear Slideshow (Lazy Loaded) */}
            <React.Suspense fallback={<CampaignGallerySliderSkeleton />}>
              <CampaignGallerySlider onOpenAdmin={handleOpenAdminModal} />
            </React.Suspense>
          </div>
        </section>

        {/* Live Counters */}
        <LiveImpactDashboard />

        {/* 5 Professional Forms Master Portal (Appreciation, Volunteer, Festival, Verification, Donation) */}
        <ProfessionalFormsPortal
          selectedTab={activeFormTab}
          onTabChange={setActiveFormTab}
          onOpenAppreciationCert={(task) => setSelectedTask(task)}
          onOpenVolunteerCard={(vol) => setSelectedIdCardVol(vol)}
          onOpenVolunteerCert={(vol) => setSelectedVolunteer(vol)}
          onOpenFestivalCert={(greeting) => setSelectedFestivalGreeting(greeting)}
          onOpenDonationCert={(donation) => setSelectedDonation(donation)}
          onOpenUpiDonate={() => setShowDonateModal(true)}
          onOpenVerifyModal={(certId) => setVerifyRouteId(certId)}
          onOpenStaff={(tab) => {
            setStaffModalTab(tab || 'options');
            setShowStaffModal(true);
          }}
        />

        {/* Festival Greetings & Registration Tab Portal */}
        <FestivalGreetingsPortal
          onOpenCertificate={(greeting) => setSelectedFestivalGreeting(greeting)}
        />

        {/* Motivational Quotes & Photo Poster Studio (WhatsApp & Facebook) */}
        <MotivationalQuotesPosterStudio />

        {/* Four Core Pillars */}
        <FourPillars />

        {/* Interactive Ghazipur Map */}
        <GhazipurMap />

        {/* Volunteer Task Portal & Live Seva Assignment */}
        <VolunteerTaskPortal
          onSelectVolunteerCertificate={(vol) => setSelectedVolunteer(vol)}
          onSelectTaskCertificate={(task) => setSelectedTask(task)}
          onSelectIdCard={(vol) => setSelectedIdCardVol(vol)}
        />

        {/* Recent Field Events & Ground News (Lazy Loaded) */}
        <React.Suspense fallback={<RecentEventsCarouselSkeleton />}>
          <RecentEventsCarousel onOpenAdmin={handleOpenAdminModal} />
        </React.Suspense>

        {/* Documentary Video & Rural Work Photo Showcase */}
        <VideoShowcase onOpenAdmin={handleOpenAdminModal} />

        {/* Donors Wall of Fame */}
        <DonationWallOfFame
          onOpenDonate={() => setShowDonateModal(true)}
          onOpenDonationCert={() => setShowMyDonationsModal(true)}
          onSelectDonationForCert={(don) => setSelectedDonation(don)}
        />

        {/* Volunteer Leaderboard */}
        <VolunteerLeaderboard
          onOpenIdCard={() => {
            setActiveFormTab('volunteer');
            document.getElementById('official-forms')?.scrollIntoView({ behavior: 'smooth' });
          }}
          onOpenVolunteerCert={() => {
            setDownloadCertInitialTab('volunteer_cert');
            setShowDownloadCertificatesModal(true);
          }}
        />

        {/* Voices from Ground */}
        <VolunteerVoices />

        {/* Official Certificate Verification Portal */}
        <CertificateVerificationPortal />

        {/* Ground Impact Stories */}
        <ImpactStories />
      </main>

      {/* Footer */}
      <Footer onOpenAdmin={handleOpenAdminModal} />

      {/* Interactive AI Chatbot */}
      <JyotiBot />

      {/* Floating Share Toolbar */}
      <FloatingShareToolbar
        onOpenQr={() => setShowQrScannerModal(true)}
        onOpenQuickDonate={() => setShowQuickDonateModal(true)}
        onOpenAppShare={() => {
          setAppShareTab('general');
          setShowAppSocialShareModal(true);
        }}
      />

      {/* Network Status Offline Alert */}
      <NetworkStatusToast />

      {/* -------------------- ALL MODALS (SUSPENSE & ERROR BOUNDARY PROTECTED) -------------------- */}
      <ErrorBoundary fallbackTitle="मॉडल लोडिंग में समस्या (Modal Loading Issue)">
        {/* Modals & Overlays */}
        {/* 0. Quick Donate QR Code Overlay for Rapid Mobile Payments */}
          {showQuickDonateModal && (
            <QuickDonateOverlay
              isOpen={showQuickDonateModal}
              onClose={() => setShowQuickDonateModal(false)}
              onDonationSuccess={handleDonationSuccess}
              onOpenFullForm={() => {
                setShowQuickDonateModal(false);
                handleOpenFormTab('donation');
              }}
              onOpenAdminSettings={() => {
                setShowQuickDonateModal(false);
                handleOpenAdminModal();
              }}
            />
          )}
          {/* 1. Volunteer Appreciation Certificate Modal */}
          {selectedVolunteer && (
            <VolunteerCertificateModal
              volunteer={selectedVolunteer}
              onClose={() => setSelectedVolunteer(null)}
            />
          )}

          {/* 2. Swayam Sewak Official ID Card Modal */}
          {selectedIdCardVol && (
            <SwayamSewakCardModal
              volunteer={selectedIdCardVol}
              onClose={() => setSelectedIdCardVol(null)}
              onOpenRegistrationForm={() => {
                setActiveFormTab('volunteer');
                document.getElementById('official-forms')?.scrollIntoView({ behavior: 'smooth' });
              }}
            />
          )}

          {/* 3. Task Appreciation Certificate Modal */}
          {selectedTask && (
            <TaskAppreciationCardModal
              task={selectedTask}
              onClose={() => setSelectedTask(null)}
            />
          )}

          {/* 4. Official Donation Receipt A4 PDF Modal */}
          {selectedDonation && (
            <Donation80GReceiptView
              donation={selectedDonation}
              onClose={() => setSelectedDonation(null)}
            />
          )}

          {/* 4.5. Festival Greeting & Blessing Certificate Modal */}
          {selectedFestivalGreeting && (
            <FestivalCertificateModal
              greeting={selectedFestivalGreeting}
              onClose={() => setSelectedFestivalGreeting(null)}
            />
          )}

          {/* 5. Online Donation Portal */}
          {showDonateModal && (
            <Donation80GPortal
              isOpen={showDonateModal}
              onClose={() => setShowDonateModal(false)}
              onDonationSuccess={handleDonationSuccess}
              onOpenDonorDashboard={() => {
                setShowDonateModal(false);
                setShowMyDonationsModal(true);
              }}
            />
          )}

          {/* 6. Annual Summary Report Modal */}
          {showReportModal && (
            <AnnualSummaryReportModal
              onClose={() => setShowReportModal(false)}
            />
          )}

          {/* 7. Annual Report Card Modal */}
          {showAnnualReportCardModal && (
            <AnnualReportCardModal
              isOpen={showAnnualReportCardModal}
              onClose={() => setShowAnnualReportCardModal(false)}
            />
          )}

          {/* 8. My Donations Explorer & Receipt Retrieval Modal */}
          {showMyDonationsModal && (
            <DonorDashboardModal
              isOpen={showMyDonationsModal}
              onClose={() => setShowMyDonationsModal(false)}
              onSelectReceipt={(don) => {
                setShowMyDonationsModal(false);
                setSelectedDonation(don);
              }}
            />
          )}

          {/* 9. Super Admin & Admin Control Master Portal */}
          {showAdminLoginModal && (
            <SuperAdminPortal
              isOpen={showAdminLoginModal}
              onClose={handleCloseAdminModal}
              onOpenVerificationPortal={(certId) => {
                handleCloseAdminModal();
                setVerifyRouteId(certId);
              }}
            />
          )}

          {/* 10. QR Camera Scanner Modal */}
          {showQrScannerModal && (
            <CameraQrScannerModal
              isOpen={showQrScannerModal}
              onClose={() => setShowQrScannerModal(false)}
              onScanResult={handleScanResult}
            />
          )}

          {/* 11. OTP Verification Modal */}
          {showOtpModal && (
            <OtpVerificationModal
              isOpen={showOtpModal}
              onClose={() => setShowOtpModal(false)}
              onSuccess={() => {}}
            />
          )}

          {/* 11b. Official Google Firebase Phone Authentication Modal */}
          {showFirebasePhoneModal && (
            <FirebasePhoneAuthModal
              isOpen={showFirebasePhoneModal}
              onClose={() => setShowFirebasePhoneModal(false)}
              redirectToSuccessPage={true}
              onVerificationSuccess={(res) => {
                console.info('Firebase Phone Verified successfully:', res);
              }}
            />
          )}

          {/* 11c. Twilio WhatsApp OTP Authentication Modal */}
          {showTwilioWhatsAppModal && (
            <TwilioWhatsAppOtpModal
              isOpen={showTwilioWhatsAppModal}
              onClose={() => setShowTwilioWhatsAppModal(false)}
              websiteName="Jeevan Jyoti Foundation Ghazipur"
              onVerificationSuccess={(res) => {
                console.info('Twilio WhatsApp OTP Verified successfully:', res);
              }}
            />
          )}

          {/* 12. Citizen Certificate & ID Card Download Center with OTP Verification */}
          {showDownloadCertificatesModal && (
            <DownloadCertificatesModal
              isOpen={showDownloadCertificatesModal}
              onClose={() => {
                setShowDownloadCertificatesModal(false);
                setDownloadCertInitialTab('all');
              }}
              onPreviewVolunteerCert={(vol) => {
                setShowDownloadCertificatesModal(false);
                setSelectedVolunteer(vol);
              }}
              onPreviewIdCard={(vol) => {
                setShowDownloadCertificatesModal(false);
                setSelectedIdCardVol(vol);
              }}
              onPreviewDonationCert={(don) => {
                setShowDownloadCertificatesModal(false);
                setSelectedDonation(don);
              }}
              onPreviewTaskCert={(task) => {
                setShowDownloadCertificatesModal(false);
                setSelectedTask(task);
              }}
              onPreviewFestivalCert={(fest) => {
                setShowDownloadCertificatesModal(false);
                setSelectedFestivalGreeting(fest);
              }}
              initialPhone={downloadCertInitialPhone}
              initialCertId={downloadCertInitialId}
              initialTab={downloadCertInitialTab}
            />
          )}

          {/* 13. Google Drive Official Document Hub Modal */}
          {showGoogleDriveModal && (
            <GoogleDriveHubModal
              isOpen={showGoogleDriveModal}
              onClose={() => setShowGoogleDriveModal(false)}
            />
          )}

          {/* 14. Official Staff Portal (1. Staff Registration Form & 2. Staff I-Card Download) */}
          {showStaffModal && (
            <StaffHubModal
              initialTab={staffModalTab}
              initialStaffId={urlStaffId}
              initialPhone={urlStaffPhone}
              onClose={() => {
                setShowStaffModal(false);
                setUrlStaffId(null);
                setUrlStaffPhone(null);
              }}
            />
          )}

          {/* 15. NGO Membership Portal (5 Plans, Payment Gateway, UTR Verification & Letterhead Certificate) */}
          {showMembershipModal && (
            <NgoMembershipModal
              isOpen={showMembershipModal}
              initialTab={membershipModalTab}
              initialPhone={membershipModalPhone}
              onClose={() => setShowMembershipModal(false)}
            />
          )}

          {/* 16. Official App Social Share & 3D Logo Promotional Poster Modal */}
          {showAppSocialShareModal && (
            <AppSocialShareModal
              isOpen={showAppSocialShareModal}
              onClose={() => setShowAppSocialShareModal(false)}
              initialTab={appShareTab}
            />
          )}
          {/* 17. Global 2-Option Website / App Install Choice Modal */}
          <AppActionChoiceModal />
          {/* Global Toast Notification Container */}
          <Toaster position="top-center" reverseOrder={false} />
      </ErrorBoundary>
    </div>
  );
}

export default App;
