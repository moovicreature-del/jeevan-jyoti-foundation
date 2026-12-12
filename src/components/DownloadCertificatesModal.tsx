import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Smartphone,
  KeyRound,
  ShieldCheck,
  CheckCircle2,
  Download,
  FileText,
  Award,
  UserCheck,
  Heart,
  Sparkles,
  Search,
  Printer,
  Share2,
  RefreshCw,
  ArrowRight,
  Eye,
  Check,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  Filter,
  Wifi,
  WifiOff,
  Database,
  HardDrive,
  History,
  Clock,
  Edit3,
  CloudOff,
  Cloud,
  Info,
  MessageSquare,
  Lock,
  Crown,
  Copy
} from 'lucide-react';
import {
  RegisteredCertificateItem,
  CertificateCategoryType,
  getCertificatesByPhone,
  isDummyCertificate,
  normalizePhoneNumber,
  getAllRegisteredCertificates,
  verifyCertificateWithServerQR,
  ServerVerificationResult,
  ServerVerificationSeal,
  syncCertificatesByPhoneFromFirestore,
  getCertificateDownloadUrl
} from '../services/certificateRegistryService';
import {
  sendRealOtp,
  verifyRealOtp,
  maskPhoneNumber,
  normalizeIndianPhone,
  autoOpenWhatsAppOtp
} from '../services/realSmsOtpService';
import {
  savePhoneCertificatesToOfflineCache,
  getOfflineCachedCertificates,
  getAllOfflineCachedPhoneSummaries,
  hasOfflineCachedCertificates,
  CachedPhoneSession,
  CachedPhoneSummary
} from '../services/offlineCertificateCache';
import {
  saveCertificatesToIndexedDB,
  getCertificatesFromIndexedDB,
  markCertificateAsPendingUpdate,
  syncPendingRecordsWithServer,
  IndexedDBCertificateRecord,
  CertificateSyncStatus
} from '../services/certificateIndexedDB';
import { SyncStatusIndicator } from './SyncStatusIndicator';
import { exportElementAsJpg, exportElementAsPdf, directPrintElement } from '../utils/exportImage';
import { Volunteer, DonationRecord, TaskRecord, FestivalGreetingRecord } from '../types';
import { FOUNDATION_INFO } from '../data/foundationData';
import { BrandLogo } from './common/BrandLogo';
import { CertificateVerificationQR } from './CertificateVerificationQR';
import { ShaileshPradhanSignature, NgoRoundSeal } from './DigitalSignature';
import { RoyalCertificateSeal } from './common/RoyalCertificateSeal';
import { RoyalFourCorners, RoyalCenterFlourish } from './common/RoyalCertificateBorder';
import { OfficialVerifiedBadge } from './common/OfficialVerifiedBadge';
import { AppointmentLetterModal } from './common/AppointmentLetterModal';
import { DonationLetterheadA4Document } from './common/DonationLetterheadA4Document';
import { findStaffMember, syncStaffFromCloud, getStaffDownloadUrl } from '../services/staffService';
import { fetchRemoteMembers } from '../services/membershipService';
import { getCertificateVerifyUrl, getPublicAppBaseUrl } from '../utils/appUrl';
import { getOptimizedImageUrl } from '../utils/imageOptimizer';
import { downloadVerificationQrBadge } from '../utils/downloadVerificationQr';
import toast from 'react-hot-toast';

interface DownloadCertificatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPreviewVolunteerCert: (vol: Volunteer) => void;
  onPreviewIdCard: (vol: Volunteer) => void;
  onPreviewDonationCert: (don: DonationRecord) => void;
  onPreviewTaskCert: (task: TaskRecord) => void;
  onPreviewFestivalCert: (fest: FestivalGreetingRecord) => void;
  initialPhone?: string;
  initialCertId?: string;
  initialTab?: string;
}

export const DownloadCertificatesModal: React.FC<DownloadCertificatesModalProps> = ({
  isOpen,
  onClose,
  onPreviewVolunteerCert,
  onPreviewIdCard,
  onPreviewDonationCert,
  onPreviewTaskCert,
  onPreviewFestivalCert,
  initialPhone = '',
  initialCertId = '',
  initialTab = 'all'
}) => {
  // Wizard steps: 'phone' -> 'otp' -> 'list'
  const [step, setStep] = useState<'phone' | 'otp' | 'list'>('phone');
  // Manual entry or targeted phone from link
  const [phoneNumber, setPhoneNumber] = useState('');
  const [targetCertId, setTargetCertId] = useState<string>('');
  const [phoneError, setPhoneError] = useState<string | null>(null);

  // Network & Offline Cache States
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [cachedSessionInfo, setCachedSessionInfo] = useState<CachedPhoneSession | null>(null);
  const [offlineRecentPhones, setOfflineRecentPhones] = useState<CachedPhoneSummary[]>([]);
  const [isResyncing, setIsResyncing] = useState<boolean>(false);

  // OTP states (Real 6-digit SMS OTP)
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState(45);
  const [canResend, setCanResend] = useState(false);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);
  const [deliveryStatus, setDeliveryStatus] = useState<string | null>(null);

  // Certificates list states
  const [certificates, setCertificates] = useState<RegisteredCertificateItem[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadProgressMsg, setDownloadProgressMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // IndexedDB Record Sync Tracking States
  const [indexedRecordsMap, setIndexedRecordsMap] = useState<Record<string, IndexedDBCertificateRecord>>({});
  const [editingOfflineItem, setEditingOfflineItem] = useState<RegisteredCertificateItem | null>(null);
  const [offlineEditNote, setOfflineEditNote] = useState<string>('');
  const [offlineEditRecipientName, setOfflineEditRecipientName] = useState<string>('');

  // Server QR Verification Inspection & Security Seal Modal States
  const [inspectingVerification, setInspectingVerification] = useState<ServerVerificationResult | null>(null);
  const [isVerifyingCardId, setIsVerifyingCardId] = useState<string | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(null);

  // 📜 Official Letterhead Appointment Letter Modal State (Volunteer & Staff)
  const [appointmentLetterState, setAppointmentLetterState] = useState<{
    isOpen: boolean;
    type: 'volunteer' | 'staff';
    volunteerData?: any;
    staffData?: any;
  } | null>(null);

  // Refresh IndexedDB record map
  const refreshIndexedDbMap = async (phoneToQuery?: string) => {
    try {
      const cleanPhone = normalizePhoneNumber(phoneToQuery || phoneNumber);
      if (!cleanPhone) return;
      const records = await getCertificatesFromIndexedDB(cleanPhone);
      const map: Record<string, IndexedDBCertificateRecord> = {};
      records.forEach((r) => {
        map[r.id] = r;
      });
      setIndexedRecordsMap(map);
    } catch (err) {
      console.warn('Error fetching records from IndexedDB:', err);
    }
  };

  // Hidden export render reference
  const hiddenVolunteerCertRef = useRef<HTMLDivElement>(null);
  const hiddenIdCardRef = useRef<HTMLDivElement>(null);
  const hiddenDonationCertRef = useRef<HTMLDivElement>(null);
  const hiddenTaskCertRef = useRef<HTMLDivElement>(null);
  const hiddenFestivalCertRef = useRef<HTMLDivElement>(null);

  // Active item being exported offscreen
  const [activeExportItem, setActiveExportItem] = useState<RegisteredCertificateItem | null>(null);

  // Listen for online/offline connectivity changes
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Reset or initialize on open - if initialPhone provided (e.g. from WhatsApp/SMS download link), start OTP verification for it
  useEffect(() => {
    if (isOpen) {
      setPhoneError(null);
      setOtpError(null);
      setOtp(['', '', '', '', '', '']);
      setOtpLoading(false);
      setResendTimer(45);
      setCanResend(false);
      setDownloadProgressMsg(null);
      setDownloadingId(null);
      setIsResyncing(false);
      setEditingOfflineItem(null);
      setCachedSessionInfo(null);

      // Load cached phone summaries from localStorage
      const summaries = getAllOfflineCachedPhoneSummaries();
      setOfflineRecentPhones(summaries);

      if (initialCertId) {
        setTargetCertId(initialCertId.trim());
      } else {
        setTargetCertId('');
      }

      if (initialTab) {
        setSelectedFilter(initialTab);
      }

      if (initialPhone && normalizePhoneNumber(initialPhone).length === 10) {
        const clean = normalizePhoneNumber(initialPhone);
        setPhoneNumber(clean);
        // Automatically start OTP flow for the registered phone number from the link
        handleSelectNumberAndSendOtp(clean);
      } else {
        setPhoneNumber('');
        setStep('phone');
      }
    }
  }, [isOpen, initialPhone, initialCertId, initialTab]);

  // Timer countdown for OTP
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isOpen && step === 'otp' && resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isOpen, step, resendTimer]);

  if (!isOpen) return null;

  // Quick preset phone numbers
  const handleQuickNumberSelect = (num: string) => {
    setPhoneNumber(num);
    setPhoneError(null);
    const clean = normalizePhoneNumber(num);
    const cached = getOfflineCachedCertificates(clean);
    if (cached) {
      setCachedSessionInfo(cached);
    } else {
      setCachedSessionInfo(null);
    }
  };

  // Mandatory OTP flow when selecting any number or cached session
  const handleSelectNumberAndSendOtp = async (targetPhone?: string) => {
    const clean = normalizePhoneNumber(targetPhone || phoneNumber);
    if (!clean || clean.length < 10) {
      setPhoneError('⚠️ कृपया 10 अंकों का वैध मोबाइल नंबर दर्ज करें (e.g. 8052361666)');
      return;
    }

    setPhoneNumber(clean);
    setPhoneError(null);
    setOtp(['', '', '', '', '', '']);
    setOtpError(null);
    setResendTimer(45);
    setCanResend(false);
    const cached = getOfflineCachedCertificates(clean);
    setCachedSessionInfo(cached);
    setStep('otp');

    try {
      const res = await sendRealOtp({ phone: clean, preferredChannel: 'sms' });
      if (res.success) {
        setSessionToken(res.sessionToken || null);
        setDeliveryStatus(res.deliveryStatus || 'SMS Gateway द्वारा प्रेषित');
        if (res.whatsappUrl) {
          setWhatsappUrl(res.whatsappUrl);
          // Automatically dispatch OTP to WhatsApp
          autoOpenWhatsAppOtp(res.whatsappUrl);
        }
      } else {
        setOtpError(res.message);
      }
    } catch (e: any) {
      setOtpError(e.message || 'OTP प्रेषण में समस्या आई।');
    }

    setTimeout(() => {
      document.getElementById('dl-otp-input-0')?.focus();
    }, 150);
  };

  // Force re-sync with server & refresh local offline cache
  const handleResyncWithServer = async () => {
    setIsResyncing(true);
    try {
      const clean = normalizePhoneNumber(phoneNumber);
      if (isOnline && clean.length === 10) {
        await Promise.all([
          syncCertificatesByPhoneFromFirestore(clean).catch(() => []),
          syncStaffFromCloud(clean).catch(() => []),
          fetchRemoteMembers().catch(() => [])
        ]);
      }
      const records = getCertificatesByPhone(clean);
      if (records.length > 0) {
        const saved = savePhoneCertificatesToOfflineCache(clean, records, 'online_synced');
        await syncPendingRecordsWithServer(clean);
        await saveCertificatesToIndexedDB(clean, records, 'synced', true);
        setCachedSessionInfo(saved);
      }
      setCertificates(records);
      await refreshIndexedDbMap(clean);
      setOfflineRecentPhones(getAllOfflineCachedPhoneSummaries());
      setDownloadProgressMsg('✅ सर्वर से डेटा सिंक सम्पन्न!');
      setTimeout(() => setDownloadProgressMsg(null), 3500);
    } catch (e) {
      console.warn('Resync warning:', e);
    } finally {
      setIsResyncing(false);
    }
  };

  // Open Offline Edit Modal
  const handleOpenOfflineEditModal = (item: RegisteredCertificateItem) => {
    setEditingOfflineItem(item);
    setOfflineEditNote(item.details || item.categoryOrPurpose || '');
    setOfflineEditRecipientName(item.recipientName || '');
  };

  // Save Offline Edit to IndexedDB as 'pending_update'
  const handleSaveOfflineEdit = async () => {
    if (!editingOfflineItem) return;
    const certId = editingOfflineItem.id;
    const updatedName = offlineEditRecipientName.trim() || editingOfflineItem.recipientName;
    const updatedDetails = offlineEditNote.trim();

    // 1. Mark in IndexedDB as pending_update
    await markCertificateAsPendingUpdate(
      certId,
      {
        recipientName: updatedName,
        details: updatedDetails
      },
      'ऑफ़लाइन संपादन व नोट अद्यतन'
    );

    // 2. Update local state
    setCertificates((prev) =>
      prev.map((c) => (c.id === certId ? { ...c, recipientName: updatedName, details: updatedDetails } : c))
    );

    // 3. Refresh IndexedDB record map
    await refreshIndexedDbMap(phoneNumber);

    setDownloadProgressMsg(`🟡 प्रमाण पत्र ${certId} में स्थानीय बदलाव IndexedDB में सुरक्षित हुआ (लंबित सिंक)`);
    setTimeout(() => setDownloadProgressMsg(null), 3500);
    setEditingOfflineItem(null);
  };

  // Step 1: Send OTP
  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setPhoneError(null);

    const clean = normalizePhoneNumber(phoneNumber);
    if (!clean || clean.length < 10) {
      setPhoneError('⚠️ कृपया 10 अंकों का वैध मोबाइल नंबर दर्ज करें (e.g. 8052361666)');
      return;
    }

    setPhoneNumber(clean);
    const cached = getOfflineCachedCertificates(clean);
    if (cached) {
      setCachedSessionInfo(cached);
    }

    setResendTimer(45);
    setCanResend(false);
    setOtp(['', '', '', '', '', '']);
    setOtpError(null);
    setStep('otp');

    try {
      const res = await sendRealOtp({ phone: clean, preferredChannel: 'sms' });
      if (res.success) {
        setSessionToken(res.sessionToken || null);
        setDeliveryStatus(res.deliveryStatus || 'SMS Gateway द्वारा प्रेषित');
        if (res.whatsappUrl) {
          setWhatsappUrl(res.whatsappUrl);
          // Automatically dispatch OTP to WhatsApp
          autoOpenWhatsAppOtp(res.whatsappUrl);
        }
      } else {
        setOtpError(res.message);
      }
    } catch (e: any) {
      setOtpError(e.message || 'OTP प्रेषण में समस्या आई।');
    }

    setTimeout(() => {
      document.getElementById('dl-otp-input-0')?.focus();
    }, 150);
  };

  // Step 2: Handle OTP input changes
  const handleOtpChange = (val: string, index: number) => {
    const cleanVal = val.replace(/\D/g, '');
    if (!cleanVal && val !== '') return;

    // Handle full paste of 6-digit code
    if (cleanVal.length === 6) {
      const chars = cleanVal.split('').slice(0, 6);
      setOtp(chars);
      setOtpError(null);
      document.getElementById('dl-otp-input-5')?.focus();
      return;
    }

    const char = cleanVal.slice(-1);
    const newOtp = [...otp];
    newOtp[index] = char;
    setOtp(newOtp);
    setOtpError(null);

    if (char && index < 5) {
      document.getElementById(`dl-otp-input-${index + 1}`)?.focus();
    }
  };

  const handleOtpKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      document.getElementById(`dl-otp-input-${index - 1}`)?.focus();
    }
  };

  const handleResendOtp = async () => {
    setResendTimer(45);
    setCanResend(false);
    setOtp(['', '', '', '', '', '']);
    setOtpError(null);

    try {
      const clean = normalizePhoneNumber(phoneNumber);
      const res = await sendRealOtp({ phone: clean, preferredChannel: 'sms' });
      if (res.success) {
        setSessionToken(res.sessionToken || null);
        setDeliveryStatus(res.deliveryStatus || 'SMS Gateway द्वारा प्रेषित');
        if (res.whatsappUrl) setWhatsappUrl(res.whatsappUrl);
        setOtpError(`✓ नया 6-अंकीय OTP पंजीकृत मोबाइल +91 ${clean.slice(0, 3)}••••${clean.slice(-3)} पर प्रेषित।`);
      } else {
        setOtpError(res.message);
      }
    } catch (e: any) {
      setOtpError(e.message || 'OTP पुनः भेजने में त्रुटि आई।');
    }

    setTimeout(() => {
      document.getElementById('dl-otp-input-0')?.focus();
    }, 100);
  };

  // Verify OTP and load records strictly for authentic registered certificates
  const handleVerifyOtp = async () => {
    const entered = otp.join('');
    if (entered.length < 6) {
      setOtpError('⚠️ कृपया पूर्ण 6-अंकीय OTP दर्ज करें।');
      return;
    }

    setOtpLoading(true);
    setOtpError(null);
    const cleanPhone = normalizePhoneNumber(phoneNumber);

    try {
      const result = await verifyRealOtp({
        phone: cleanPhone,
        otp: entered,
        sessionToken: sessionToken || undefined
      });

      if (!result.verified) {
        setOtpLoading(false);
        setOtpError(result.message || '⚠️ अमान्य OTP दर्ज किया गया है। कृपया सही कोड दर्ज करें।');
        return;
      }

      setOtpLoading(false);

      // Check if we have cached records for this phone
      const cached = getOfflineCachedCertificates(cleanPhone);
      let records: RegisteredCertificateItem[] = [];

      if (!isOnline && cached && Array.isArray(cached.certificates) && cached.certificates.length > 0) {
        const cleanCerts = cached.certificates.filter((c) => !isDummyCertificate(c));
        if (cleanCerts.length > 0) {
          records = cleanCerts;
          setCachedSessionInfo(cached);
        }
      } else {
        // Cross-device Firestore phone sync + Staff/Member hydration
        if (isOnline && cleanPhone.length === 10) {
          await Promise.all([
            syncCertificatesByPhoneFromFirestore(cleanPhone).catch(() => []),
            syncStaffFromCloud(cleanPhone).catch(() => []),
            fetchRemoteMembers().catch(() => [])
          ]);
        }
        records = getCertificatesByPhone(cleanPhone);
        if (records.length > 0) {
          const saved = savePhoneCertificatesToOfflineCache(cleanPhone, records, isOnline ? 'online_synced' : 'offline_fallback');
          setCachedSessionInfo(saved);
        } else {
          setCachedSessionInfo(null);
        }
      }

      if (records.length > 0) {
        saveCertificatesToIndexedDB(cleanPhone, records, isOnline ? 'synced' : 'locally_cached', isOnline).then(() => {
          refreshIndexedDbMap(cleanPhone);
        });
      }

      setCertificates(records);
      setOfflineRecentPhones(getAllOfflineCachedPhoneSummaries());
      setStep('list');
    } catch (err: any) {
      setOtpLoading(false);
      setOtpError(err.message || 'OTP सत्यापन में समस्या आई।');
    }
  };

  // Helper functions to strictly distinguish volunteer certificate vs ID card vs staff ID
  const isStaffIdDoc = (item: RegisteredCertificateItem) => {
    if (item.type === 'staff_id') return true;
    if (item.id.includes('STF')) return true;
    if (item.titleHindi?.includes('स्टाफ पहचान') || item.titleHindi?.includes('Staff ID') || item.titleEnglish?.includes('Staff Identity')) {
      return true;
    }
    return false;
  };

  const isVolCertDoc = (item: RegisteredCertificateItem) => {
    if (isStaffIdDoc(item)) return false;
    if (item.type === 'volunteer_cert') return true;
    if (item.type === 'volunteer_id') return false;
    if (item.titleHindi?.includes('पहचान पत्र') || item.titleHindi?.includes('आई कार्ड') || item.titleHindi?.includes('ID कार्ड') || item.id.includes('/ID/') || item.id.includes('-ID-')) {
      return false;
    }
    return Boolean(item.titleHindi?.includes('प्रमाण पत्र') || item.id.includes('/VOL/') || item.id.includes('-VOL-'));
  };

  const isVolIdDoc = (item: RegisteredCertificateItem) => {
    if (isStaffIdDoc(item)) return false;
    if (item.type === 'volunteer_id') return true;
    if (item.type === 'volunteer_cert') return false;
    if (item.titleHindi?.includes('पहचान पत्र') || item.titleHindi?.includes('आई कार्ड') || item.titleHindi?.includes('ID कार्ड') || item.id.includes('/ID/') || item.id.includes('-ID-')) {
      return true;
    }
    return false;
  };

  // Filter and search with robust certificate vs ID card detection
  const filteredCertificates = certificates.filter((item) => {
    const isVolCert = isVolCertDoc(item);
    const isVolId = isVolIdDoc(item);
    const isStaffId = isStaffIdDoc(item);

    const matchesFilter =
      selectedFilter === 'all' ||
      (selectedFilter === 'volunteer_cert' && isVolCert) ||
      (selectedFilter === 'volunteer_id' && isVolId) ||
      (selectedFilter === 'staff_id' && isStaffId) ||
      item.type === selectedFilter;

    const matchesSearch =
      searchTerm.trim() === '' ||
      item.recipientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.titleHindi.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.categoryOrPurpose && item.categoryOrPurpose.toLowerCase().includes(searchTerm.toLowerCase()));

    return matchesFilter && matchesSearch;
  });

  // Action: Preview certificate in existing full modal
  const handlePreview = (item: RegisteredCertificateItem) => {
    const isPreviewVolCert =
      selectedFilter === 'volunteer_cert' ||
      (selectedFilter !== 'volunteer_id' && isVolCertDoc(item));

    const isPreviewVolId =
      !isPreviewVolCert &&
      (selectedFilter === 'volunteer_id' || isVolIdDoc(item));

    if (isPreviewVolCert) {
      const vol = item.rawVolunteer || {
        id: item.id.includes('ID') ? item.id.replace('ID', 'VOL') : item.id,
        name: item.recipientName,
        fatherName: item.fatherOrHusbandName || 'श्री समाज सेवी',
        role: 'Dedicated Swayam Sewak',
        area: item.categoryOrPurpose || 'Shiksha & Samajik Sewa',
        areaHindi: item.categoryOrPurpose || 'शिक्षा एवं सामाजिक सेवा',
        hoursContributed: 48,
        tasksCompleted: 8,
        joinDate: item.issueDate,
        status: 'active',
        phone: `+91-${item.phone}`,
        photoUrl: item.photoUrl
      };
      onPreviewVolunteerCert(vol);
    } else if (isPreviewVolId) {
      const vol = item.rawVolunteer || {
        id: item.id.replace('JJF-ID-', ''),
        name: item.recipientName,
        fatherName: item.fatherOrHusbandName || 'श्री समाज सेवी',
        role: 'Dedicated Swayam Sewak',
        area: item.categoryOrPurpose || 'Shiksha & Samajik Sewa',
        areaHindi: item.categoryOrPurpose || 'शिक्षा एवं सामाजिक सेवा',
        hoursContributed: 48,
        tasksCompleted: 8,
        joinDate: item.issueDate,
        status: 'active',
        bloodGroup: 'O+',
        phone: `+91-${item.phone}`,
        photoUrl: item.photoUrl
      };
      onPreviewIdCard(vol);
    } else if (item.type === 'donation_80g') {
      const don: DonationRecord = item.rawDonation || {
        id: item.id,
        donorName: item.recipientName,
        fatherName: item.fatherOrHusbandName,
        amount: item.amount || 2100,
        date: item.issueDate,
        purpose: item.categoryOrPurpose || 'Child Education & Welfare',
        purposeHindi: item.categoryOrPurpose || 'गरीब बच्चों की शिक्षा व जन-कल्याण',
        phone: `+91-${item.phone}`,
        taxExemptEligible: true,
        paymentMode: 'UPI / Bank',
        transactionRef: `UPI-JJF-${item.id.replace(/\D/g, '') || '98765432'}`
      };
      onPreviewDonationCert(don);
    } else if (item.type === 'task_appreciation') {
      const task = item.rawTask || {
        id: item.id.replace('JJF-APP-', ''),
        title: item.titleEnglish,
        titleHindi: item.titleHindi,
        category: 'education',
        location: 'Ghazipur, Uttar Pradesh',
        date: item.issueDate,
        points: 150,
        hours: 120,
        status: 'completed',
        description: item.details || 'उत्कृष्ट समाज सेवा व निःशुल्क शिक्षा योगदान',
        photoUrl: item.photoUrl
      };
      onPreviewTaskCert(task);
    } else if (item.type === 'festival_greeting') {
      const fest = item.rawGreeting || {
        id: item.id,
        festivalId: 'diwali',
        festivalNameHindi: item.categoryOrPurpose || 'दीपावली महापर्व 2026',
        festivalNameEnglish: 'Deepavali Festival',
        recipientName: item.recipientName,
        recipientTitle: item.fatherOrHusbandName || 'सम्मानित नागरिक',
        senderName: 'जीवन ज्योति फाउंडेशन, ग़ाज़ीपुर, उत्तर प्रदेश, भारत',
        phone: item.phone,
        city: 'Ghazipur',
        date: item.issueDate,
        customMessage: 'जीवन ज्योति फाउंडेशन की ओर से आपको एवं आपके समस्त परिवार को हार्दिक बधाई एवं मंगलकामनाएं।',
        shloka: 'सर्वे भवन्तु सुखिनः सर्वे सन्तु निरामयाः।',
        category: 'religious',
        symbolEmoji: '🪔',
        photoUrl: item.photoUrl
      };
      onPreviewFestivalCert(fest);
    } else if (isStaffIdDoc(item) || item.type === 'staff_id') {
      const staffMember = findStaffMember(item.id) || (item.rawStaff as any);
      setAppointmentLetterState({
        isOpen: true,
        type: 'staff',
        staffData: {
          id: staffMember?.id || item.id,
          fullName: staffMember?.fullName || item.recipientName,
          fatherOrHusbandName: staffMember?.fatherOrHusbandName || item.fatherOrHusbandName || 'सर्वदेव प्रधान',
          relationType: staffMember?.relationType || 'Father',
          designation: staffMember?.designation || item.categoryOrPurpose?.split('•')[0]?.trim() || 'Manager / प्रबंधक',
          department: staffMember?.department || item.categoryOrPurpose?.split('•')[1]?.trim() || 'प्रशासनिक, लेखा व ऑडिट अनुभाग (Administration & Accounts)',
          dutyLocation: staffMember?.dutyLocation || 'गाजीपुर मुख्य शाखा (Ghazipur HQ)',
          mobile: staffMember?.mobile || item.phone,
          email: staffMember?.email || 'manager@jeevanjyotifoundation.org',
          photoUrl: staffMember?.photoUrl || item.photoUrl,
          bloodGroup: staffMember?.bloodGroup || 'B+',
          qualification: staffMember?.qualification || 'Graduate',
          dateOfJoining: staffMember?.dateOfJoining || item.issueDate,
          address: staffMember?.address || item.address || 'ग्राम तुर्की, पोस्ट तुर्की, प्रखंड कुदरा, अनुमंडल मोहनिया, जिला कैमूर, बिहार - 821108'
        }
      });
    } else if (item.type === 'membership_cert') {
      window.dispatchEvent(new CustomEvent('open-membership-modal', { detail: { tab: 'download', phone: item.phone } }));
      onClose();
    }
  };

  // Direct Download Trigger with mandatory Server-Side Firebase Admin QR verification step
  const handleDirectDownload = async (item: RegisteredCertificateItem, format: 'jpg' | 'pdf') => {
    // Check Admin Approval for all certificates & donation receipts (exempt only festival_greeting)
    if (item.type !== 'festival_greeting' && item.approvalStatus !== 'approved') {
      const isRejected = item.approvalStatus === 'rejected';
      const msg = isRejected
        ? `⚠️ यह प्रमाण पत्र/दान रसीद संस्था एडमिन द्वारा अस्वीकृत (Rejected) कर दी गई है। कारण: ${item.rejectionReason || 'विवरण अपूर्ण'}`
        : '⏳ यह प्रमाण पत्र/दान रसीद अभी संस्था एडमिन द्वारा अनुमोदन (Approval) के लिए प्रतीक्षारत (Pending) है। एडमिन द्वारा स्वीकृति के बाद ही इसे डाउनलोड किया जा सकता है।';
      setVerificationError(msg);
      toast.error(msg, { duration: 6000 });
      return;
    }

    setActiveExportItem(item);
    setDownloadingId(`${item.id}-${format}`);
    setVerificationError(null);
    setDownloadProgressMsg(`🔐 Firebase Admin SDK द्वारा QR व प्रमाण पत्र आईडी का सत्यापन हो रहा है (ID: ${item.id})...`);

    try {
      // Step 1: Server-Side QR Verification step using Firebase Admin SDK matching generated certificate ID against Firestore database
      const qrUrl = getCertificateVerifyUrl(item.id);
      const verifyResult = await verifyCertificateWithServerQR(item.id, qrUrl, format, item);

      if (!verifyResult.verified || !verifyResult.authorized) {
        setVerificationError(verifyResult.message || 'Firebase Admin सत्यापन विफल: यह प्रमाण पत्र संस्था के अधिकृत डेटाबेस में नहीं मिला।');
        setDownloadProgressMsg('⛔ Firebase Admin सत्यापन अस्वीकृत: डाउनलोड की अनुमति नहीं है।');
        setDownloadingId(null);
        return;
      }

      const sealToken = verifyResult.verificationSeal?.token || 'SEAL-VALID';
      setDownloadProgressMsg(`✅ Firebase Admin सत्यापन 100% सफल (Seal: ${sealToken.slice(0, 10)}...) | ${format.toUpperCase()} तैयार हो रहा है...`);

      // Allow 350ms for the DOM to render activeExportItem
      await new Promise((resolve) => setTimeout(resolve, 350));

      let targetElem: HTMLElement | null = null;
      const baseFileName = `${item.id}_${item.recipientName.replace(/\s+/g, '_')}`;

      // CRITICAL FIX: If user is on the "volunteer_cert" tab, ALWAYS download the Volunteer Certificate!
      // If user is on the "volunteer_id" tab, ALWAYS download the Volunteer ID Card!
      const shouldExportVolCert =
        selectedFilter === 'volunteer_cert' ||
        (selectedFilter !== 'volunteer_id' && isVolCertDoc(item));

      const shouldExportVolId =
        !shouldExportVolCert &&
        (selectedFilter === 'volunteer_id' || isVolIdDoc(item));

      if (shouldExportVolCert) {
        targetElem = hiddenVolunteerCertRef.current;
      } else if (shouldExportVolId) {
        targetElem = hiddenIdCardRef.current;
      } else if (item.type === 'donation_80g') {
        targetElem = hiddenDonationCertRef.current;
      } else if (item.type === 'task_appreciation') {
        targetElem = hiddenTaskCertRef.current;
      } else if (item.type === 'festival_greeting') {
        targetElem = hiddenFestivalCertRef.current;
      }

      if (!targetElem) {
        // Fallback to preview modal
        handlePreview(item);
        setDownloadingId(null);
        setDownloadProgressMsg(null);
        return;
      }

      let success = false;
      const isDonation80G = item.type === 'donation_80g';
      const highResScale = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) * 3 : 3.5;
      if (format === 'jpg') {
        success = await exportElementAsJpg(targetElem, `${baseFileName}.jpg`, {
          pixelRatio: highResScale,
          quality: 0.98,
          backgroundColor: '#FFFFFF'
        });
      } else {
        success = await exportElementAsPdf(targetElem, `${baseFileName}.pdf`, {
          orientation: shouldExportVolId || isDonation80G ? 'portrait' : 'landscape',
          isIdCard: shouldExportVolId,
          isFullBleedA4: isDonation80G,
          pixelRatio: highResScale
        });
      }

      if (success) {
        setDownloadProgressMsg(`✅ ${format.toUpperCase()} सफलतापूर्वक डाउनलोड हो गया! (Firebase Admin SDK द्वारा सत्यापित)`);
        setTimeout(() => {
          setDownloadProgressMsg(null);
        }, 4000);
      } else {
        setDownloadProgressMsg('⚠️ डाउनलोड में समस्या आई, कृपया "देखें" बटन से डाउनलोड करें।');
      }
    } catch (err) {
      console.error('Download error during server QR verification:', err);
      setDownloadProgressMsg('⚠️ सत्यापन या डाउनलोड में त्रुटि आई। कृपया पुनः प्रयास करें।');
    } finally {
      setDownloadingId(null);
    }
  };

  // Live Server QR & Database verification inspection
  const handleInspectServerQR = async (item: RegisteredCertificateItem) => {
    setIsVerifyingCardId(item.id);
    try {
      const qrUrl = getCertificateVerifyUrl(item.id);
      const result = await verifyCertificateWithServerQR(item.id, qrUrl, 'preview', item);
      setInspectingVerification(result);
    } catch (e) {
      console.error('Inspection failed:', e);
    } finally {
      setIsVerifyingCardId(null);
    }
  };

  // Direct Print with Firebase Admin Verification
  const handleDirectPrint = async (item: RegisteredCertificateItem) => {
    // Check Admin Approval for all certificates & donation receipts (exempt only festival_greeting)
    if (item.type !== 'festival_greeting' && item.approvalStatus !== 'approved') {
      const isRejected = item.approvalStatus === 'rejected';
      const msg = isRejected
        ? `⚠️ यह प्रमाण पत्र/दान रसीद संस्था एडमिन द्वारा अस्वीकृत है। मुद्रण की अनुमति नहीं है।`
        : '⏳ यह प्रमाण पत्र/दान रसीद अभी संस्था एडमिन द्वारा अनुमोदन (Approval) के लिए प्रतीक्षारत है। स्वीकृति के बाद ही प्रिंट करें।';
      setVerificationError(msg);
      toast.error(msg, { duration: 6000 });
      return;
    }

    setActiveExportItem(item);
    setVerificationError(null);
    const qrUrl = getCertificateVerifyUrl(item.id);
    const verifyResult = await verifyCertificateWithServerQR(item.id, qrUrl, 'preview', item);
    if (!verifyResult.verified || !verifyResult.authorized) {
      setVerificationError('Firebase Admin सत्यापन विफल: मुद्रण की अनुमति नहीं है।');
      return;
    }

    setTimeout(() => {
      let targetElem: HTMLElement | null = null;
      const shouldPrintVolCert =
        selectedFilter === 'volunteer_cert' ||
        (selectedFilter !== 'volunteer_id' && isVolCertDoc(item));

      const shouldPrintVolId =
        !shouldPrintVolCert &&
        (selectedFilter === 'volunteer_id' || isVolIdDoc(item));

      if (shouldPrintVolCert) targetElem = hiddenVolunteerCertRef.current;
      else if (shouldPrintVolId) targetElem = hiddenIdCardRef.current;
      else if (item.type === 'donation_80g') targetElem = hiddenDonationCertRef.current;
      else if (item.type === 'task_appreciation') targetElem = hiddenTaskCertRef.current;
      else if (item.type === 'festival_greeting') targetElem = hiddenFestivalCertRef.current;

      directPrintElement(targetElem);
    }, 300);
  };

  // Direct WhatsApp Share
  const handleShareWhatsApp = (item: RegisteredCertificateItem) => {
    const isStaff = isStaffIdDoc(item) || item.type === 'staff_id' || item.id.toUpperCase().includes('STF');
    const downloadUrl = isStaff
      ? getStaffDownloadUrl(item.id.replace(/-APPT$/i, ''), item.phone)
      : getCertificateDownloadUrl(item.id, item.phone);
    const verifyUrl = getCertificateVerifyUrl(item.id);
    const text = `*जीवन ज्योति फाउंडेशन (रजि. ग़ाज़ीपुर, उत्तर प्रदेश, भारत)*\n\n📜 *${item.titleHindi}*\n👤 धारक: ${item.recipientName}\n🆔 प्रमाण पत्र संख्या: ${item.id}\n📅 जारी दिनांक: ${item.issueDate}\n\n📥 डायरेक्ट डाउनलोड लिंक:\n${downloadUrl}\n\n🔍 अधिकृत ऑनलाइन सत्यापन लिंक:\n${verifyUrl}\n\n✨ नीति आयोग दर्पण एवं समाज कल्याण पंजीकृत संस्था।`;
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  // Copy Direct Download Link
  const handleCopyDownloadLink = (item: RegisteredCertificateItem) => {
    const isStaff = isStaffIdDoc(item) || item.type === 'staff_id' || item.id.toUpperCase().includes('STF');
    const downloadUrl = isStaff
      ? getStaffDownloadUrl(item.id.replace(/-APPT$/i, ''), item.phone)
      : getCertificateDownloadUrl(item.id, item.phone);
    navigator.clipboard.writeText(downloadUrl);
    setCopiedId(`LINK:${item.id}`);
    toast.success('डाउनलोड व शेयर लिंक कॉपी हो गया!', { icon: '🔗' });
    setTimeout(() => setCopiedId(null), 2200);
  };

  // Copy ID
  const handleCopyId = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Helper Badge Color
  const getTypeBadge = (type: CertificateCategoryType) => {
    switch (type) {
      case 'volunteer_cert':
        return {
          label: 'स्वयंसेवक प्रमाण पत्र',
          icon: <Award className="w-3.5 h-3.5" />,
          color: 'bg-blue-100 text-blue-800 border-blue-200'
        };
      case 'volunteer_id':
        return {
          label: 'स्वयंसेवक ID कार्ड',
          icon: <UserCheck className="w-3.5 h-3.5" />,
          color: 'bg-emerald-100 text-emerald-800 border-emerald-200'
        };
      case 'staff_id':
        return {
          label: 'स्टाफ ID कार्ड',
          icon: <UserCheck className="w-3.5 h-3.5" />,
          color: 'bg-rose-100 text-rose-800 border-rose-200'
        };
      case 'donation_80g':
        return {
          label: 'दान रसीद व प्रशस्ति पत्र',
          icon: <FileText className="w-3.5 h-3.5" />,
          color: 'bg-purple-100 text-purple-800 border-purple-200'
        };
      case 'task_appreciation':
        return {
          label: 'कार्य प्रशंसा पत्र',
          icon: <ShieldCheck className="w-3.5 h-3.5" />,
          color: 'bg-amber-100 text-amber-800 border-amber-200'
        };
      case 'festival_greeting':
        return {
          label: 'पावन पर्व शुभकामना',
          icon: <Sparkles className="w-3.5 h-3.5" />,
          color: 'bg-orange-100 text-orange-800 border-orange-200'
        };
      case 'membership_cert':
        return {
          label: 'संस्था सदस्यता प्रमाण पत्र',
          icon: <Crown className="w-3.5 h-3.5" />,
          color: 'bg-amber-100 text-amber-900 border-amber-300'
        };
    }
  };

  const filterTabs = [
    { key: 'all', label: 'सभी दस्तावेज़ (All)', count: certificates.length },
    { key: 'membership_cert', label: '👑 सदस्यता प्रमाण पत्र', count: certificates.filter((c) => c.type === 'membership_cert').length },
    { key: 'volunteer_cert', label: '🎖️ स्वयंसेवक प्रमाण पत्र', count: certificates.filter(isVolCertDoc).length },
    { key: 'volunteer_id', label: '🪪 स्वयंसेवक ID कार्ड', count: certificates.filter(isVolIdDoc).length },
    { key: 'staff_id', label: '👔 स्टाफ ID कार्ड', count: certificates.filter(isStaffIdDoc).length },
    { key: 'donation_80g', label: '📜 दान रसीद', count: certificates.filter((c) => c.type === 'donation_80g').length },
    { key: 'task_appreciation', label: '🌟 कार्य प्रशंसा पत्र', count: certificates.filter((c) => c.type === 'task_appreciation').length },
    { key: 'festival_greeting', label: '🪔 पर्व शुभकामना पत्र', count: certificates.filter((c) => c.type === 'festival_greeting').length }
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs overflow-y-auto overscroll-contain no-print">
      <div className="min-h-full flex items-center justify-center p-2 sm:p-4">
        <div className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border-2 border-amber-300 overflow-hidden flex flex-col my-auto max-h-[92vh] animate-in fade-in zoom-in-95 duration-200">
          {/* Header */}
          <div className="flex items-center justify-between px-4 sm:px-6 py-4 bg-gradient-to-r from-[#8B0000] via-orange-700 to-amber-700 text-white border-b-2 border-yellow-400">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center border border-white/30 text-yellow-300 shadow-inner">
                <Download className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif font-black text-base sm:text-lg text-white leading-tight">
                  प्रमाण पत्र एवं पहचान पत्र डाउनलोड केंद्र
                </h3>
                <p className="text-[11px] sm:text-xs text-amber-100 font-medium">
                  Official Citizen & Volunteer Certificate Download Portal (JPG / PDF)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5">
              {/* Sync Status Indicator for IndexedDB & Server */}
              <SyncStatusIndicator
                currentPhone={phoneNumber}
                isOnline={isOnline}
                onSyncComplete={() => refreshIndexedDbMap(phoneNumber)}
                compact={false}
              />

              {/* Online / Offline Connectivity Pill */}
              {isOnline ? (
                <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-emerald-900/60 border border-emerald-400/40 text-emerald-200 rounded-xl text-[11px] font-bold">
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  <span>ऑनलाइन</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-2.5 py-1 bg-amber-950/90 border-2 border-yellow-400 text-yellow-300 rounded-xl text-[11px] font-black animate-pulse">
                  <WifiOff className="w-3.5 h-3.5 text-yellow-300" />
                  <span>ऑफ़लाइन मोड (Offline)</span>
                </div>
              )}

              <button
                onClick={onClose}
                className="p-1.5 text-white/80 hover:text-white hover:bg-white/20 rounded-xl transition-colors cursor-pointer"
                title="बंद करें"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Download feedback progress banner */}
          {downloadProgressMsg && (
            <div className="px-4 py-2.5 bg-amber-900 text-amber-100 text-xs font-bold flex items-center justify-between border-b border-amber-800 animate-in fade-in">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-yellow-400 animate-spin" />
                <span>{downloadProgressMsg}</span>
              </div>
              <button
                onClick={() => setDownloadProgressMsg(null)}
                className="text-amber-300 hover:text-white underline text-[11px]"
              >
                छुपाएं
              </button>
            </div>
          )}

          {/* Body Content by Step */}
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-slate-50/50">
            {/* STEP 1: MOBILE NUMBER ENTRY */}
            {step === 'phone' && (
              <div className="max-w-md mx-auto py-4 sm:py-6 text-center space-y-5">
                <div className="w-16 h-16 rounded-3xl bg-amber-100 border-2 border-amber-300 flex items-center justify-center mx-auto text-amber-800 shadow-md">
                  <Smartphone className="w-8 h-8" />
                </div>

                <div>
                  <h4 className="text-lg sm:text-xl font-black text-slate-900 font-serif">
                    पंजीकृत मोबाइल नंबर दर्ज करें
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1">
                    रजिस्ट्रेशन में दिए गए मोबाइल नंबर पर OTP सत्यापन के बाद आपके सभी जारी प्रमाण पत्र व पहचान पत्र उपलब्ध होंगे।
                  </p>
                </div>

                {/* Offline Mode Alert if disconnected */}
                {!isOnline && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-300 text-left flex items-start gap-3 shadow-xs">
                    <WifiOff className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
                    <div className="text-xs space-y-1">
                      <p className="font-black text-amber-900">ऑफ़लाइन सेवा सक्रिय (Offline Ready)</p>
                      <p className="text-amber-800 leading-relaxed">
                        इंटरनेट या मोबाइल नेटवर्क बाधित होने पर भी आप पूर्व सत्यापित रिकॉर्ड तुरंत देख, प्रिंट एवं उच्च गुणवत्ता (JPG/PDF) में डाउनलोड कर सकते हैं।
                      </p>
                    </div>
                  </div>
                )}

                {/* Special Guidance Banner for Volunteer Certificate */}
                {selectedFilter === 'volunteer_cert' && (
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50 to-amber-50 border-2 border-blue-400 text-left flex items-start gap-3 shadow-md">
                    <div className="w-9 h-9 rounded-xl bg-blue-700 text-white flex items-center justify-center shrink-0 font-bold shadow-xs">
                      🎖️
                    </div>
                    <div className="text-xs space-y-1">
                      <p className="font-black text-blue-950 text-sm">
                        स्वयंसेवक प्रमाण पत्र डाउनलोड (Zero Form • Direct Download)
                      </p>
                      <p className="text-blue-900 leading-relaxed font-medium">
                        स्वयंसेवक प्रमाण पत्र के लिए अलग से कोई फॉर्म भरने की आवश्यकता नहीं है। आपका प्रमाण पत्र आपके <strong>स्वयंसेवक ID डेटा</strong> से स्वतः तैयार किया जाता है। जैसे ही एडमिन द्वारा आपकी स्वयंसेवक ID स्वीकृत (Approve) होती है, आप यहाँ अपना 10-अंकीय रजिस्टर्ड मोबाइल नंबर दर्ज कर OTP से सत्यापित करके अपना आधिकारिक प्रमाण पत्र तुरंत डाउनलोड कर सकते हैं।
                      </p>
                    </div>
                  </div>
                )}

                {/* Security Note Banner */}
                <div className="p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-300 text-left flex items-start gap-3 shadow-xs">
                  <ShieldCheck className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1">
                    <p className="font-black text-amber-900">सुरक्षा व गोपनीयता नियम (Mandatory Security Policy)</p>
                    <p className="text-amber-800 leading-relaxed">
                      प्रमाण पत्र एवं पहचान पत्र डाउनलोड केवल रजिस्ट्रेशन में दर्ज अधिकृत मोबाइल नंबर के OTP सत्यापन द्वारा ही सम्भव है। सुरक्षा कारणों से मोबाइल नंबर पहले से प्रदर्शित नहीं किया जाता, कृपया इसे स्वयं दर्ज करें। OTP आपके WhatsApp नंबर पर भी स्वतः भेजा जाएगा।
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSendOtp} className="space-y-4 text-left">
                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-1.5">
                      रजिस्ट्रेशन में भरा 10-अंकीय मोबाइल नंबर (Enter Registered Mobile) <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-slate-500 text-sm">
                        +91 -
                      </span>
                      <input
                        type="tel"
                        maxLength={10}
                        autoFocus
                        value={phoneNumber}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, '');
                          setPhoneNumber(val);
                          setPhoneError(null);
                        }}
                        placeholder="उदा. 98XXXXXXXX (10 अंक दर्ज करें)"
                        className="w-full pl-16 pr-4 py-3 bg-white border-2 border-slate-300 focus:border-amber-600 rounded-2xl text-base font-mono font-black focus:outline-none shadow-xs"
                      />
                    </div>
                    {phoneError && (
                      <p className="text-xs font-bold text-red-600 mt-1.5 bg-red-50 p-2 rounded-xl border border-red-200">
                        {phoneError}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-500 mt-1.5">
                      💡 फॉर्म में जो मोबाइल नंबर दर्ज किया गया था, वही 10 अंक दर्ज करें।
                    </p>
                  </div>

                  <div className="space-y-2 pt-1">
                    <button
                      type="submit"
                      className="w-full py-3.5 bg-gradient-to-r from-[#8B0000] to-orange-700 hover:from-[#6d0000] hover:to-orange-800 text-white font-black text-sm rounded-2xl shadow-lg transition-all transform hover:-translate-y-0.5 cursor-pointer flex items-center justify-center gap-2"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>OTP भेजें (SMS व WhatsApp पर स्वतः प्रेषित)</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </form>

                <div className="pt-2 border-t border-slate-200 flex items-center justify-center gap-2 text-[11px] text-slate-500 font-semibold">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>256-बिट सुरक्षित अनिवार्य OTP सत्यापन • केवल पंजीकृत नंबर पर अधिकृत</span>
                </div>
              </div>
            )}

            {/* STEP 2: OTP VERIFICATION */}
            {step === 'otp' && (
              <div className="max-w-md mx-auto py-4 sm:py-6 text-center space-y-4">
                <div className="w-16 h-16 rounded-3xl bg-amber-100 border-2 border-amber-300 flex items-center justify-center mx-auto text-amber-800 shadow-md">
                  <KeyRound className="w-8 h-8" />
                </div>

                <div>
                  <h4 className="text-lg sm:text-xl font-black text-slate-900 font-serif">
                    अनिवार्य मोबाइल OTP सत्यापन (Real SMS OTP)
                  </h4>
                  <p className="text-xs text-slate-600 mt-1">
                    प्रमाण पत्र केवल पंजीकरण में दर्ज मोबाइल नंबर <strong>+91 {phoneNumber.slice(0, 3)}••••{phoneNumber.slice(-3)}</strong> पर भेजे गए 6-अंकीय OTP सत्यापन के बाद ही डाउनलोड होगा।
                  </p>
                </div>

                {/* Delivery Badge */}
                {deliveryStatus && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>{deliveryStatus}</span>
                  </div>
                )}

                {/* Change Number Link */}
                <div>
                  <button
                    type="button"
                    onClick={() => setStep('phone')}
                    className="text-xs font-bold text-amber-800 hover:text-amber-950 underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>मोबाइल नंबर बदलें</span>
                  </button>
                </div>

                {/* 6-digit PIN Inputs */}
                <div className="flex justify-center gap-2 pt-2">
                  {otp.map((digit, idx) => (
                    <input
                      key={idx}
                      id={`dl-otp-input-${idx}`}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpChange(e.target.value, idx)}
                      onKeyDown={(e) => handleOtpKeyDown(e, idx)}
                      className="w-11 h-14 text-center text-2xl font-mono font-black border-2 border-slate-300 focus:border-amber-600 rounded-xl focus:outline-none bg-white shadow-inner"
                    />
                  ))}
                </div>

                {otpError && (
                  <p className="text-xs font-bold text-amber-900 bg-amber-50 border border-amber-200 py-2.5 px-3 rounded-xl">
                    {otpError}
                  </p>
                )}

                {/* WhatsApp Auto-Delivery & Quick Action */}
                {whatsappUrl && (
                  <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-3 text-left space-y-2 shadow-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                          <MessageSquare className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="font-black text-emerald-950 text-xs block">
                            WhatsApp पर भी OTP भेजा गया (Auto WhatsApp)
                          </span>
                          <span className="text-[11px] text-emerald-800">
                            WhatsApp विंडो स्वतः खोली गई है। यदि बंद हो गई हो तो नीचे क्लिक करें:
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => autoOpenWhatsAppOtp(whatsappUrl)}
                      className="w-full inline-flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs py-2.5 px-3 rounded-xl shadow-xs transition-colors cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>WhatsApp पर तुरंत OTP देखें (Open WhatsApp OTP)</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                )}

                <div className="space-y-2">
                  <button
                    onClick={handleVerifyOtp}
                    disabled={otpLoading || otp.join('').length < 6}
                    className="w-full py-3.5 bg-[#8B0000] hover:bg-[#6b0000] disabled:opacity-50 text-white font-black text-sm rounded-2xl shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span>{otpLoading ? 'OTP सत्यापित हो रहा है...' : 'OTP सत्यापित करें व प्रमाण पत्र डाउनलोड करें'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                  <span className="text-[11px] text-slate-500">
                    सुरक्षा: 6-अंकीय वन-टाइम पासवर्ड (10 मिनट वैध)
                  </span>
                  {canResend ? (
                    <button
                      type="button"
                      onClick={handleResendOtp}
                      className="text-amber-800 hover:text-amber-950 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>OTP पुनः भेजें</span>
                    </button>
                  ) : (
                    <span>पुनः भेजें: <strong>{resendTimer}s</strong></span>
                  )}
                </div>
              </div>
            )}

            {/* STEP 3: CERTIFICATES & ID CARDS DASHBOARD */}
            {step === 'list' && (
              <div className="space-y-4">
                {/* User Info & Sync Status Bar */}
                <div className="p-4 bg-gradient-to-r from-amber-50 via-orange-50 to-amber-100 rounded-2xl border border-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-black text-slate-900">
                          पंजीकृत मोबाइल: +91-{phoneNumber}
                        </span>
                        <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300">
                          सत्यापित रिकॉर्ड्स
                        </span>
                        {cachedSessionInfo && (
                          <span className="text-[10px] font-bold text-amber-900 bg-amber-200/80 px-2 py-0.5 rounded-full border border-amber-300 flex items-center gap-1">
                            <HardDrive className="w-2.5 h-2.5" />
                            <span>ऑफ़लाइन सुरक्षित ({cachedSessionInfo.formattedDate})</span>
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        कुल <strong>{certificates.length}</strong> आधिकारिक प्रमाण पत्र व पहचान पत्र उपलब्ध हैं।
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    {isOnline && (
                      <button
                        onClick={handleResyncWithServer}
                        disabled={isResyncing}
                        className="px-3 py-1.5 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-xl text-xs font-bold text-amber-900 shadow-2xs cursor-pointer flex items-center gap-1.5"
                        title="सर्वर से नवीनतम रिकॉर्ड रीफ्रेश करें"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 text-amber-800 ${isResyncing ? 'animate-spin' : ''}`} />
                        <span>{isResyncing ? 'सिंक हो रहा है...' : 'रीफ्रेश सिंक'}</span>
                      </button>
                    )}

                    <button
                      onClick={() => setStep('phone')}
                      className="px-3.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 shadow-2xs cursor-pointer flex items-center gap-1.5"
                    >
                      <Smartphone className="w-3.5 h-3.5 text-amber-700" />
                      <span>अन्य नंबर</span>
                    </button>
                  </div>
                </div>

                {/* Filter Tabs & Search Bar */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {filterTabs.map((tab) => (
                      <button
                        key={tab.key}
                        onClick={() => setSelectedFilter(tab.key)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border flex items-center gap-1.5 ${
                          selectedFilter === tab.key
                            ? 'bg-[#8B0000] text-white border-[#8B0000] shadow-xs'
                            : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-200'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                            selectedFilter === tab.key
                              ? 'bg-yellow-400 text-black'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {tab.count}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="नाम, प्रमाण पत्र संख्या या कार्य विवरण से खोजें..."
                      className="w-full pl-10 pr-4 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:border-amber-600 shadow-2xs"
                    />
                  </div>
                </div>

                {/* 📜 NEW: Banner for Swayam Sewak ID Card & Appointment Letter in volunteer_id tab */}
                {selectedFilter === 'volunteer_id' && (
                  <div className="p-4 bg-gradient-to-r from-amber-50 via-orange-50 to-amber-100 rounded-2xl border-2 border-amber-300 shadow-md flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-3 min-w-[280px]">
                      <div className="w-10 h-10 rounded-2xl bg-[#8B0000] text-amber-300 flex items-center justify-center shrink-0 shadow-md font-bold text-lg">
                        🪪
                      </div>
                      <div>
                        <span className="font-black text-[#8B0000] block text-sm sm:text-base font-serif">
                          स्वयंसेवक पहचान पत्र (ID Card) एवं नियुक्ति पत्र (Appointment Letter) डाउनलोड
                        </span>
                        <span className="text-[11.5px] text-gray-700 font-medium">
                          यहाँ दोनों आधिकारिक दस्तावेज़ 300 DPI में डाउनलोड करने के विकल्प उपलब्ध हैं:
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Option 1: ID Card Download */}
                      <button
                        type="button"
                        onClick={() => {
                          const firstVol = filteredCertificates.find((c) => isVolIdDoc(c)) || filteredCertificates[0];
                          if (firstVol) {
                            handleDirectDownload(firstVol, 'pdf');
                          }
                        }}
                        className="px-3.5 py-2 bg-gradient-to-r from-emerald-700 to-teal-800 hover:from-emerald-800 hover:to-teal-900 text-white rounded-xl font-black text-xs shadow-md cursor-pointer flex items-center gap-1.5 border border-emerald-500 hover:scale-102 transition-transform"
                        title="स्वयंसेवक ID कार्ड (PDF) तुरंत डाउनलोड करें"
                      >
                        <Download className="w-4 h-4 text-emerald-200" />
                        <span>🪪 1. ID कार्ड डाउनलोड (PDF)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const firstVol = filteredCertificates.find((c) => isVolIdDoc(c)) || filteredCertificates[0];
                          if (firstVol) {
                            handleDirectDownload(firstVol, 'jpg');
                          }
                        }}
                        className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-xs cursor-pointer flex items-center gap-1 border border-emerald-400"
                        title="स्वयंसेवक ID कार्ड (JPG) डाउनलोड करें"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>JPG</span>
                      </button>

                      {/* Option 2: Appointment Letter Download */}
                      <button
                        type="button"
                        onClick={() => {
                          const item = filteredCertificates.find((c) => isVolIdDoc(c)) || filteredCertificates[0];
                          const vol = item?.rawVolunteer;
                          setAppointmentLetterState({
                            isOpen: true,
                            type: 'volunteer',
                            volunteerData: {
                              id: item?.id || 'JJF-VOL-2026-001',
                              name: item?.recipientName || 'श्री रामेश्वर राय',
                              fatherName: item?.fatherOrHusbandName || vol?.fatherName || 'श्री समाज सेवी',
                              role: vol?.role || item?.categoryOrPurpose?.split('•')[0]?.trim() || 'Dedicated Swayam Sewak',
                              area: vol?.area || item?.categoryOrPurpose?.split('•')[1]?.trim() || 'शिक्षा एवं सामाजिक सेवा',
                              phone: item?.phone || '8052361666',
                              photoUrl: item?.photoUrl,
                              address: vol ? `${vol.wardOrVillage || ''}, ब्लॉक ${vol.block || ''}, जनपद ${vol.district || ''}, ${vol.state || ''} - 233303` : FOUNDATION_INFO.address,
                              issueDate: item?.issueDate || '2026-01-15'
                            }
                          });
                        }}
                        className="px-3.5 py-2 bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 hover:from-amber-700 hover:to-orange-700 text-white rounded-xl font-black text-xs shadow-md cursor-pointer flex items-center gap-1.5 border border-amber-300 hover:scale-102 transition-transform"
                        title="संस्था लेटरहेड पर A4 नियुक्ति पत्र (Appointment Letter) खोलें व डाउनलोड करें"
                      >
                        <FileText className="w-4 h-4 text-yellow-200" />
                        <span>📜 2. अपॉइंटमेंट लेटर डाउनलोड (A4 PDF)</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* 📜 NEW: Banner for Swayam Sewak Official Certificate in volunteer_cert tab */}
                {selectedFilter === 'volunteer_cert' && (
                  <div className="p-4 bg-gradient-to-r from-blue-50 via-indigo-50 to-amber-50 rounded-2xl border-2 border-blue-400 shadow-md flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-3 min-w-[280px]">
                      <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-700 to-indigo-900 text-yellow-300 flex items-center justify-center shrink-0 shadow-md font-bold text-lg">
                        🎖️
                      </div>
                      <div>
                        <span className="font-black text-blue-950 block text-sm sm:text-base font-serif">
                          स्वयंसेवक आधिकारिक प्रमाण पत्र (Official Volunteer Certificate)
                        </span>
                        <span className="text-[11.5px] text-blue-900 font-medium">
                          स्वयंसेवक ID डेटा से स्वतः संकलित • एडमिन अप्रूवल के बाद 300 DPI में सीधे डाउनलोड:
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Option 1: Certificate PDF Download */}
                      <button
                        type="button"
                        onClick={() => {
                          const firstCert = filteredCertificates.find((c) => isVolCertDoc(c)) || filteredCertificates[0];
                          if (firstCert) {
                            handleDirectDownload(firstCert, 'pdf');
                          }
                        }}
                        className="px-3.5 py-2 bg-gradient-to-r from-blue-700 to-indigo-900 hover:from-blue-800 hover:to-indigo-950 text-white rounded-xl font-black text-xs shadow-md cursor-pointer flex items-center gap-1.5 border border-blue-400 hover:scale-102 transition-transform"
                        title="स्वयंसेवक प्रमाण पत्र (PDF) डाउनलोड करें"
                      >
                        <Download className="w-4 h-4 text-yellow-300" />
                        <span>🎖️ प्रमाण पत्र डाउनलोड (PDF)</span>
                      </button>

                      {/* Option 2: Certificate JPG Download */}
                      <button
                        type="button"
                        onClick={() => {
                          const firstCert = filteredCertificates.find((c) => isVolCertDoc(c)) || filteredCertificates[0];
                          if (firstCert) {
                            handleDirectDownload(firstCert, 'jpg');
                          }
                        }}
                        className="px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-xs shadow-xs cursor-pointer flex items-center gap-1 border border-amber-400"
                        title="स्वयंसेवक प्रमाण पत्र (JPG) डाउनलोड करें"
                      >
                        <Download className="w-3.5 h-3.5 text-white" />
                        <span>JPG</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* 📜 NEW: Banner for Staff Appointment Letter in staff_id tab */}
                {selectedFilter === 'staff_id' && (
                  <div className="p-3 bg-gradient-to-r from-rose-50 via-orange-50 to-amber-100 rounded-2xl border-2 border-rose-300 shadow-xs flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-[#8B0000] text-white flex items-center justify-center shrink-0 shadow-xs">
                        <FileText className="w-4 h-4 text-amber-300" />
                      </div>
                      <div>
                        <span className="font-black text-[#8B0000] block text-xs sm:text-sm">
                          📜 स्टाफ नियुक्ति पत्र (Official Staff Appointment Letter):
                        </span>
                        <span className="text-[11px] text-gray-700">
                          संस्था के अधिकृत लेटरहेड पर 300 DPI PDF, प्रिंट व डिजिटल सील सहित डाउनलोड करने हेतु नीचे प्रत्येक स्टाफ पहचान पत्र के सामने दिए गए <strong>"📜 नियुक्ति पत्र"</strong> बटन पर क्लिक करें।
                        </span>
                      </div>
                    </div>
                    <span className="text-[9.5px] font-black px-2.5 py-1 rounded-full bg-[#8B0000] text-white uppercase tracking-tight shadow-2xs shrink-0">
                      Letterhead A4 PDF
                    </span>
                  </div>
                )}

                {/* Real-time Server QR Verification Progress Banner */}
                {downloadProgressMsg && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-300 shadow-xs flex items-center justify-between gap-3 animate-pulse">
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="w-5 h-5 text-[#8B0000] shrink-0" />
                      <span className="text-xs sm:text-sm font-bold text-[#8B0000]">
                        {downloadProgressMsg}
                      </span>
                    </div>
                    {downloadingId && (
                      <div className="w-4 h-4 border-2 border-amber-600 border-t-transparent rounded-full animate-spin shrink-0" />
                    )}
                  </div>
                )}

                {/* Targeted Certificate Link Banner */}
                {targetCertId && (
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border-2 border-emerald-300 shadow-xs flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                      <div className="text-xs sm:text-sm">
                        <span className="font-black text-emerald-950">स्वीकृत प्रमाण पत्र लिंक प्राप्त: </span>
                        <span className="font-bold text-emerald-800">
                          प्रमाण पत्र संख्या <strong>{targetCertId}</strong> नीचे हाइलाइट किया गया है।
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTargetCertId('')}
                      className="text-xs font-bold text-emerald-700 hover:text-emerald-900 bg-white px-2 py-1 rounded-lg border border-emerald-200 cursor-pointer"
                    >
                      सभी देखें
                    </button>
                  </div>
                )}

                {/* Server Verification Error Alert */}
                {verificationError && (
                  <div className="p-3.5 rounded-2xl bg-red-50 border-2 border-red-300 shadow-xs flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
                      <span className="text-xs sm:text-sm font-bold text-red-800">
                        {verificationError}
                      </span>
                    </div>
                    <button
                      onClick={() => setVerificationError(null)}
                      className="text-xs font-bold text-red-700 hover:text-red-900 bg-white px-2.5 py-1 rounded-lg border border-red-200 cursor-pointer"
                    >
                      खारिज करें
                    </button>
                  </div>
                )}

                {/* Certificates Cards Grid */}
                <div className="space-y-3 pt-1">
                  {filteredCertificates.length > 0 ? (
                    filteredCertificates.map((item) => {
                      const badge = getTypeBadge(item.type);
                      const isDownloading = downloadingId?.startsWith(item.id);
                      const isVerifyingThis = isVerifyingCardId === item.id;
                      const isTargeted = !!targetCertId && item.id.toLowerCase() === targetCertId.toLowerCase();

                      return (
                        <div
                          key={item.id}
                          className={`p-4 rounded-2xl bg-white border-2 transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${
                            isTargeted
                              ? 'border-emerald-500 shadow-xl ring-2 ring-emerald-400/50 bg-emerald-50/20'
                              : 'border-amber-200/80 hover:border-amber-400 shadow-md hover:shadow-lg'
                          }`}
                        >
                          {/* Left Details */}
                          <div className="flex items-start gap-3.5 flex-1 min-w-0">
                            {/* Photo / Avatar */}
                            <div className="relative shrink-0">
                              <img
                                src={getOptimizedImageUrl(item.photoUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80')}
                                alt={item.recipientName}
                                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-amber-400 shadow-xs"
                                crossOrigin="anonymous"
                                onError={(e) => {
                                  const fallback = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80';
                                  if (e.currentTarget.src !== fallback) {
                                    e.currentTarget.src = fallback;
                                  }
                                }}
                              />
                              <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-emerald-600 text-white rounded-full flex items-center justify-center border-2 border-white text-[10px]">
                                ✓
                              </div>
                            </div>

                            {/* Details text */}
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border flex items-center gap-1 ${badge.color}`}>
                                  {badge.icon}
                                  <span>{badge.label}</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopyId(item.id)}
                                  className="text-[11px] font-mono font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded border border-slate-300 flex items-center gap-1 cursor-pointer"
                                  title="प्रमाण पत्र संख्या कॉपी करें"
                                >
                                  <span>{item.id}</span>
                                  {copiedId === item.id ? (
                                    <Check className="w-3 h-3 text-emerald-600" />
                                  ) : null}
                                </button>
                                
                                {/* IndexedDB Sync Status Indicator Badge */}
                                {(() => {
                                  const indexedRec = indexedRecordsMap[item.id];
                                  const isPending = indexedRec?.syncStatus === 'pending_update';
                                  const isSynced = indexedRec?.syncStatus === 'synced' || (!indexedRec && isOnline);

                                  if (isPending) {
                                    return (
                                      <button
                                        type="button"
                                        onClick={handleResyncWithServer}
                                        className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1 cursor-pointer hover:bg-amber-200 shadow-2xs transition"
                                        title="स्थानीय ऑफ़लाइन बदलाव IndexedDB में सुरक्षित हैं, तुरंत सर्वर से सिंक करने हेतु क्लिक करें"
                                      >
                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-ping" />
                                        <span>🟡 ऑफ़लाइन बदलाव लंबित (Pending Sync)</span>
                                      </button>
                                    );
                                  }

                                  if (isSynced) {
                                    return (
                                      <span
                                        className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-300 flex items-center gap-1 shadow-2xs"
                                        title="सर्वर एवं IndexedDB डेटाबेस से पूर्णतः सिंक्रनाइज़्ड है"
                                      >
                                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                        <span>सर्वर सिंक ✓</span>
                                      </span>
                                    );
                                  }

                                  return (
                                    <span
                                      className="text-[10px] font-bold text-indigo-800 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200 flex items-center gap-1 shadow-2xs"
                                      title="IndexedDB ब्राउज़र स्टोरेज में सुरक्षित"
                                    >
                                      <HardDrive className="w-3 h-3 text-indigo-600" />
                                      <span>IndexedDB सुरक्षित</span>
                                    </span>
                                  );
                                })()}

                                {/* Live Server & Firebase QR Verification Badge/Button */}
                                <button
                                  type="button"
                                  onClick={() => handleInspectServerQR(item)}
                                  disabled={isVerifyingThis}
                                  className="text-[10px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-300 flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                                  title="सर्वर व फायरबेस डेटाबेस से QR कोड का लाइव सत्यापन देखें"
                                >
                                  <ShieldCheck className="w-3 h-3 text-emerald-600" />
                                  <span>{isVerifyingThis ? 'सत्यापित हो रहा है...' : 'फायरबेस QR सत्यापित ✓'}</span>
                                </button>

                                {/* Admin Approval Status Badge */}
                                {item.type === 'festival_greeting' ? (
                                  <span className="text-[10px] font-bold text-purple-800 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200 flex items-center gap-1 shadow-2xs">
                                    <span>त्योहार शुभकामना छूट ✓</span>
                                  </span>
                                ) : item.approvalStatus === 'approved' ? (
                                  <span className="text-[10px] font-black text-emerald-900 bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-400 flex items-center gap-1 shadow-2xs">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                    <span>एडमिन द्वारा स्वीकृत (Approved) ✓</span>
                                  </span>
                                ) : item.approvalStatus === 'rejected' ? (
                                  <span className="text-[10px] font-black text-rose-900 bg-rose-100 px-2.5 py-0.5 rounded-full border border-rose-400 flex items-center gap-1 shadow-2xs" title={item.rejectionReason || 'अस्वीकृत'}>
                                    <AlertCircle className="w-3 h-3 text-rose-600" />
                                    <span>एडमिन द्वारा अस्वीकृत (Rejected)</span>
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-black text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-400 flex items-center gap-1 animate-pulse shadow-2xs">
                                    <Clock className="w-3 h-3 text-amber-700" />
                                    <span>एडमिन स्वीकृति प्रतीक्षारत (Pending Approval)</span>
                                  </span>
                                )}
                              </div>

                              <h4 className="text-sm sm:text-base font-black text-slate-900 truncate">
                                {item.recipientName}
                              </h4>

                              <p className="text-xs text-slate-600 line-clamp-1">
                                {item.fatherOrHusbandName ? `पिता/पति: ${item.fatherOrHusbandName} • ` : ''}
                                {item.categoryOrPurpose || item.details}
                              </p>

                              <div className="flex items-center gap-3 text-[11px] text-slate-500 font-medium">
                                <span>जारी दिनांक: <strong className="text-slate-700">{item.issueDate}</strong></span>
                                {item.amount ? (
                                  <span className="font-bold text-[#8B0000]">
                                    राशि: ₹{item.amount.toLocaleString('en-IN')} (सत्यापित)
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          {/* Right Action Buttons */}
                          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full md:w-auto shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
                            {/* Check if download is allowed */}
                            {(() => {
                              const isApproved = item.type === 'festival_greeting' || item.approvalStatus === 'approved';
                              const isRejected = item.approvalStatus === 'rejected';

                              return (
                                <>
                                  {/* 1. Preview / View Button */}
                                  <button
                                    type="button"
                                    onClick={() => handlePreview(item)}
                                    className="flex-1 sm:flex-none px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold text-xs shadow-2xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer border border-slate-300"
                                    title="प्रमाण पत्र देखें"
                                  >
                                    <Eye className="w-3.5 h-3.5 text-slate-700" />
                                    <span>देखें</span>
                                  </button>

                                  {/* 2. Offline Edit / Sync Test Note Button */}
                                  <button
                                    type="button"
                                    onClick={() => handleOpenOfflineEditModal(item)}
                                    className="flex-1 sm:flex-none px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 rounded-xl font-bold text-xs shadow-2xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer border border-amber-300"
                                    title="ऑफ़लाइन नोट या विवरण जोड़ें (IndexedDB Sync Test)"
                                  >
                                    <Edit3 className="w-3.5 h-3.5 text-amber-700" />
                                    <span>नोट</span>
                                  </button>

                                   {/* If this is a volunteer ID card or volunteer_id filter is active, show explicit dual download options */}
                                   {(isVolIdDoc(item) || selectedFilter === 'volunteer_id' || item.type === 'volunteer_id') ? (
                                     <>
                                       {/* Option 1: ID Card Download Group */}
                                       <div className="flex items-center rounded-xl bg-emerald-50 border border-emerald-300 p-1 shadow-2xs">
                                         <span className="text-[10.5px] font-black text-emerald-900 px-2 flex items-center gap-1">
                                           <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                                           <span>🪪 ID कार्ड:</span>
                                         </span>
                                         <button
                                           type="button"
                                           disabled={isDownloading || !isApproved}
                                           onClick={() => handleDirectDownload(item, 'jpg')}
                                           className="px-2 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-black text-[11px] cursor-pointer shadow-2xs disabled:opacity-50"
                                           title="स्वयंसेवक ID कार्ड JPG (300 DPI) डाउनलोड करें"
                                         >
                                           {isDownloading && downloadingId === `${item.id}-jpg` ? '...' : 'JPG'}
                                         </button>
                                         <button
                                           type="button"
                                           disabled={isDownloading || !isApproved}
                                           onClick={() => handleDirectDownload(item, 'pdf')}
                                           className="ml-1 px-2 py-1 bg-teal-800 hover:bg-teal-900 text-white rounded-lg font-black text-[11px] cursor-pointer shadow-2xs disabled:opacity-50"
                                           title="स्वयंसेवक ID कार्ड प्रिंट-रेडी PDF डाउनलोड करें"
                                         >
                                           {isDownloading && downloadingId === `${item.id}-pdf` ? '...' : 'PDF'}
                                         </button>
                                       </div>

                                       {/* Option 2: Appointment Letter Download Button */}
                                       <button
                                         type="button"
                                         disabled={!isApproved}
                                         onClick={() => {
                                           const vol = item.rawVolunteer;
                                           setAppointmentLetterState({
                                             isOpen: true,
                                             type: 'volunteer',
                                             volunteerData: {
                                               id: item.id,
                                               name: item.recipientName,
                                               fatherName: item.fatherOrHusbandName || vol?.fatherName || 'श्री समाज सेवी',
                                               role: vol?.role || item.categoryOrPurpose?.split('•')[0]?.trim() || 'Dedicated Swayam Sewak',
                                               area: vol?.area || item.categoryOrPurpose?.split('•')[1]?.trim() || 'शिक्षा एवं सामाजिक सेवा',
                                               phone: item.phone,
                                               photoUrl: item.photoUrl,
                                               address: vol ? `${vol.wardOrVillage || ''}, ब्लॉक ${vol.block || ''}, जनपद ${vol.district || ''}, ${vol.state || ''} - 233303` : FOUNDATION_INFO.address,
                                               issueDate: item.issueDate
                                             }
                                           });
                                         }}
                                         className={`flex-1 sm:flex-none px-3 py-2 rounded-xl font-black text-xs shadow-xs transition-all flex items-center justify-center gap-1.5 ${
                                           !isApproved
                                             ? 'bg-slate-200 text-slate-400 border border-slate-300 cursor-not-allowed'
                                             : 'bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 hover:from-amber-700 hover:to-orange-700 text-white cursor-pointer border border-amber-300 shadow-sm'
                                         } disabled:opacity-75`}
                                         title="संस्था के अधिकृत लेटरहेड पर स्वयंसेवक नियुक्ति पत्र (Appointment Letter) खोलें व A4 PDF डाउनलोड करें"
                                       >
                                         <FileText className="w-3.5 h-3.5 text-yellow-200" />
                                         <span>📜 अपॉइंटमेंट लेटर डाउनलोड</span>
                                       </button>
                                     </>
                                   ) : (
                                     <>
                                       {/* Standard Download JPG Button */}
                                       <button
                                         type="button"
                                         disabled={isDownloading || !isApproved}
                                         onClick={() => handleDirectDownload(item, 'jpg')}
                                         className={`flex-1 sm:flex-none px-3 py-2 rounded-xl font-black text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5 ${
                                           !isApproved
                                             ? 'bg-slate-200 text-slate-400 border border-slate-300 cursor-not-allowed'
                                             : 'bg-amber-600 hover:bg-amber-700 text-white cursor-pointer'
                                         } disabled:opacity-75`}
                                         title={
                                           !isApproved
                                             ? isRejected
                                               ? 'एडमिन द्वारा अस्वीकृत - डाउनलोड अवरुद्ध'
                                               : 'एडमिन स्वीकृति प्रतीक्षारत - एडमिन अनुमोदन के बाद ही डाउनलोड संभव'
                                             : 'JPG इमेज डाउनलोड करें'
                                         }
                                       >
                                         {!isApproved ? (
                                           <Lock className="w-3.5 h-3.5 text-slate-400" />
                                         ) : (
                                           <Download className="w-3.5 h-3.5" />
                                         )}
                                         <span>
                                           {isDownloading && downloadingId?.endsWith('jpg')
                                             ? 'सत्यापन...'
                                             : !isApproved
                                             ? 'JPG (लॉक्ड)'
                                             : 'JPG'}
                                         </span>
                                       </button>

                                       {/* Standard Download PDF Button */}
                                       <button
                                         type="button"
                                         disabled={isDownloading || !isApproved}
                                         onClick={() => handleDirectDownload(item, 'pdf')}
                                         className={`flex-1 sm:flex-none px-3 py-2 rounded-xl font-black text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5 ${
                                           !isApproved
                                             ? 'bg-slate-200 text-slate-400 border border-slate-300 cursor-not-allowed'
                                             : 'bg-[#8B0000] hover:bg-[#6b0000] text-white cursor-pointer'
                                         } disabled:opacity-75`}
                                         title={
                                           !isApproved
                                             ? isRejected
                                               ? 'एडमिन द्वारा अस्वीकृत - डाउनलोड अवरुद्ध'
                                               : 'एडमिन स्वीकृति प्रतीक्षारत - एडमिन अनुमोदन के बाद ही डाउनलोड संभव'
                                             : 'A4 प्रिंटेबल PDF डाउनलोड करें'
                                         }
                                       >
                                         {!isApproved ? (
                                           <Lock className="w-3.5 h-3.5 text-slate-400" />
                                         ) : (
                                           <FileText className="w-3.5 h-3.5 text-yellow-300" />
                                         )}
                                         <span>
                                           {isDownloading && downloadingId?.endsWith('pdf')
                                             ? 'सत्यापन...'
                                             : !isApproved
                                             ? 'PDF (लॉक्ड)'
                                             : 'PDF'}
                                         </span>
                                       </button>

                                       {/* Staff Appointment Letter Button if staff item */}
                                       {(isStaffIdDoc(item) || item.type === 'staff_id' || selectedFilter === 'staff_id' || item.id.includes('STF')) && (
                                         <button
                                           type="button"
                                           disabled={!isApproved}
                                           onClick={() => {
                                             const staffMember = findStaffMember(item.id) || (item.rawStaff as any);
                                             setAppointmentLetterState({
                                               isOpen: true,
                                               type: 'staff',
                                               staffData: {
                                                 id: staffMember?.id || item.id,
                                                 fullName: staffMember?.fullName || item.recipientName,
                                                 fatherOrHusbandName: staffMember?.fatherOrHusbandName || item.fatherOrHusbandName || 'सर्वदेव प्रधान',
                                                 relationType: staffMember?.relationType || 'Father',
                                                 designation: staffMember?.designation || item.categoryOrPurpose?.split('•')[0]?.trim() || 'Manager / प्रबंधक',
                                                 department: staffMember?.department || item.categoryOrPurpose?.split('•')[1]?.trim() || 'प्रशासनिक, लेखा व ऑडिट अनुभाग (Administration & Accounts)',
                                                 dutyLocation: staffMember?.dutyLocation || 'गाजीपुर मुख्य शाखा (Ghazipur HQ)',
                                                 mobile: staffMember?.mobile || item.phone,
                                                 email: staffMember?.email || 'manager@jeevanjyotifoundation.org',
                                                 photoUrl: staffMember?.photoUrl || item.photoUrl,
                                                 bloodGroup: staffMember?.bloodGroup || 'B+',
                                                 qualification: staffMember?.qualification || 'Graduate',
                                                 dateOfJoining: staffMember?.dateOfJoining || item.issueDate,
                                                 address: staffMember?.address || item.address || 'ग्राम तुर्की, पोस्ट तुर्की, प्रखंड कुदरा, अनुमंडल मोहनिया, जिला कैमूर, बिहार - 821108'
                                               }
                                             });
                                           }}
                                           className={`flex-1 sm:flex-none px-3 py-2 rounded-xl font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-1.5 ${
                                             !isApproved
                                               ? 'bg-slate-200 text-slate-400 border border-slate-300 cursor-not-allowed'
                                               : 'bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 hover:from-amber-700 hover:to-orange-700 text-white cursor-pointer border border-amber-300 shadow-sm'
                                           } disabled:opacity-75`}
                                           title="संस्था के अधिकृत लेटरहेड पर स्टाफ नियुक्ति पत्र (Staff Appointment Letter) खोलें व A4 PDF डाउनलोड करें"
                                         >
                                           <FileText className="w-3.5 h-3.5 text-yellow-200" />
                                           <span>📜 स्टाफ नियुक्ति पत्र</span>
                                         </button>
                                       )}
                                     </>
                                   )}

                                  {/* 6. WhatsApp Share */}
                                  <button
                                    type="button"
                                    onClick={() => handleShareWhatsApp(item)}
                                    className="p-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl transition-colors cursor-pointer"
                                    title="WhatsApp पर शेयर करें"
                                  >
                                    <Share2 className="w-4 h-4" />
                                  </button>

                                  {/* 6b. Copy Direct Download Link */}
                                  <button
                                    type="button"
                                    onClick={() => handleCopyDownloadLink(item)}
                                    className="px-2.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-xl transition-colors cursor-pointer inline-flex items-center gap-1 text-[11px] font-bold"
                                    title="डाउनलोड लिंक कॉपी करें"
                                  >
                                    {copiedId === `LINK:${item.id}` ? (
                                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                    <span className="hidden sm:inline">
                                      {copiedId === `LINK:${item.id}` ? 'कॉपी हुआ' : 'लिंक'}
                                    </span>
                                  </button>

                                  {/* 7. Print */}
                                  <button
                                    type="button"
                                    disabled={!isApproved}
                                    onClick={() => handleDirectPrint(item)}
                                    className={`p-2 rounded-xl transition-colors ${
                                      !isApproved
                                        ? 'bg-slate-100 text-slate-300 border border-slate-200 cursor-not-allowed'
                                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 cursor-pointer'
                                    }`}
                                    title={!isApproved ? 'एडमिन स्वीकृति प्रतीक्षारत - प्रिंट अवरुद्ध' : 'प्रिंट करें'}
                                  >
                                    <Printer className="w-4 h-4" />
                                  </button>
                                </>
                              );
                            })()}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-center py-10 bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
                      <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
                      <h5 className="text-sm font-bold text-slate-800">
                        इस श्रेणी में कोई प्रमाण पत्र नहीं मिला
                      </h5>
                      <p className="text-xs text-slate-500">
                        कृपया अन्य श्रेणी चुनें या खोज फ़ील्ड साफ़ करें।
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Footer Info */}
          <div className="px-6 py-3 bg-white border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>जीवन ज्योति फाउंडेशन • रजि. सं.: 2004/2014-2015 • नीति आयोग UID: UP/2018/0207700</span>
            </div>
            <div className="flex items-center gap-3 font-semibold text-slate-700">
              <span>पंजीकरण संख्या: {FOUNDATION_INFO.regNo}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SERVER QR VERIFICATION DETAILS INSPECTION MODAL */}
      {/* ========================================================================= */}
      {inspectingVerification && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full border-2 border-emerald-500 shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="p-5 bg-gradient-to-r from-emerald-800 via-teal-900 to-emerald-950 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/30 border border-emerald-400 flex items-center justify-center text-emerald-200 shadow-inner">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-black font-serif flex items-center gap-2">
                    <span>सर्वर व फायरबेस QR सत्यापन रिपोर्ट</span>
                  </h3>
                  <p className="text-[11px] text-emerald-200">
                    Live Server-Side Database Match & Cryptographic Seal
                  </p>
                </div>
              </div>
              <button
                onClick={() => setInspectingVerification(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content */}
            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto bg-slate-50/50 text-slate-800 text-xs">
              {/* Verification Status Badge */}
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                <div>
                  <h4 className="text-xs font-black text-emerald-900">
                    प्रमाण पत्र 100% वैध एवं डेटाबेस में अधिकृत है (Verified & Authentic)
                  </h4>
                  <p className="text-[11px] text-emerald-700 mt-0.5">
                    {inspectingVerification.message}
                  </p>
                </div>
              </div>

              {/* Matched Details Grid */}
              <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">प्रमाण पत्र आईडी (ID):</span>
                  <span className="font-mono font-black text-slate-900 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    {inspectingVerification.certificateId}
                  </span>
                </div>

                {inspectingVerification.recipientName && (
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-slate-500 font-medium">धारक का नाम (Recipient):</span>
                    <span className="font-bold text-slate-900">
                      {inspectingVerification.recipientName}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">डेटाबेस स्थिति (Database Status):</span>
                  <span className="font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full text-[10px]">
                    {inspectingVerification.databaseStatus || 'MATCHED_AND_AUTHENTICATED'}
                  </span>
                </div>

                {inspectingVerification.verificationSeal && (
                  <>
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                      <span className="text-slate-500 font-medium">सुरक्षा सील टोकन (HMAC Token):</span>
                      <span className="font-mono text-[10px] text-slate-700 max-w-[200px] truncate bg-slate-100 px-2 py-0.5 rounded">
                        {inspectingVerification.verificationSeal.token}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                      <span className="text-slate-500 font-medium">फायरबेस रिपोजिटरी (Firestore Path):</span>
                      <span className="font-mono text-[10px] text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                        {inspectingVerification.verificationSeal.databaseRef}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                      <span className="text-slate-500 font-medium">सर्वर टाइमस्टैम्प (Timestamp):</span>
                      <span className="font-mono text-[10px] text-slate-600">
                        {new Date(inspectingVerification.verificationSeal.serverTimestamp).toLocaleString('hi-IN')}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                      <span className="text-slate-500 font-medium">जारीकर्ता अधिकरण (Authority):</span>
                      <span className="font-bold text-amber-900">
                        {inspectingVerification.verificationSeal.authority}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                      <div className="p-2 bg-slate-50 rounded-xl border border-slate-200">
                        <p className="text-slate-500 text-[10px]">नीति आयोग UID</p>
                        <p className="font-bold font-mono text-slate-900">{inspectingVerification.verificationSeal.nitiAayogUid}</p>
                      </div>
                      <div className="p-2 bg-slate-50 rounded-xl border border-slate-200">
                        <p className="text-slate-500 text-[10px]">पंजीकरण स्थिति</p>
                        <p className="font-bold font-mono text-slate-900">{FOUNDATION_INFO.regNo}</p>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* QR Verification Link Box */}
              <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-amber-950">
                      आधिकारिक सार्वजनिक सत्यापन यूआरएल:
                    </p>
                    <p className="text-[10px] font-mono text-amber-800 truncate">
                      {getCertificateVerifyUrl(inspectingVerification.certificateId)}
                    </p>
                  </div>
                  <CertificateVerificationQR
                    certificateId={inspectingVerification.certificateId}
                    size={50}
                  />
                </div>

                <div className="pt-2 border-t border-amber-200/80 flex items-center justify-between">
                  <span className="text-[10px] text-amber-900 font-bold">
                    ऑफलाइन शेयरिंग एवं प्रिंटिंग हेतु:
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      downloadVerificationQrBadge({
                        certificateId: inspectingVerification.certificateId,
                        recipientName: inspectingVerification.recipientName,
                        verificationUrl: getCertificateVerifyUrl(inspectingVerification.certificateId)
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#8B0000] hover:bg-[#6b0000] text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer"
                    title="सत्यापन QR कोड इमेज डाउनलोड करें (Download QR Code Image for Offline Sharing)"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>QR कोड डाउनलोड करें</span>
                  </button>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    downloadVerificationQrBadge({
                      certificateId: inspectingVerification.certificateId,
                      recipientName: inspectingVerification.recipientName,
                      verificationUrl: getCertificateVerifyUrl(inspectingVerification.certificateId)
                    });
                  }}
                  className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer text-xs"
                  title="सत्यापन QR कोड इमेज डाउनलोड करें (Download QR Code Image)"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>QR कोड डाउनलोड करें</span>
                </button>

                <button
                  type="button"
                  onClick={() => setInspectingVerification(null)}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-xl cursor-pointer text-xs"
                >
                  बंद करें
                </button>
                {inspectingVerification.matchedRecord && (() => {
                  const rec = inspectingVerification.matchedRecord;
                  const isApproved = rec.type === 'festival_greeting' || rec.approvalStatus === 'approved';

                  return (
                    <>
                      <button
                        type="button"
                        disabled={!isApproved}
                        onClick={() => {
                          setInspectingVerification(null);
                          handleDirectDownload(rec, 'jpg');
                        }}
                        className={`px-4 py-2 font-bold rounded-xl flex items-center gap-1.5 shadow-xs ${
                          !isApproved
                            ? 'bg-slate-200 text-slate-400 border border-slate-300 cursor-not-allowed'
                            : 'bg-amber-600 hover:bg-amber-700 text-white cursor-pointer'
                        }`}
                        title={!isApproved ? 'एडमिन स्वीकृति प्रतीक्षारत - डाउनलोड अवरुद्ध' : 'JPG डाउनलोड'}
                      >
                        {!isApproved ? <Lock className="w-3.5 h-3.5 text-slate-400" /> : <Download className="w-3.5 h-3.5" />}
                        <span>{isApproved ? 'JPG डाउनलोड' : 'JPG (लॉक्ड)'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!isApproved}
                        onClick={() => {
                          setInspectingVerification(null);
                          handleDirectDownload(rec, 'pdf');
                        }}
                        className={`px-4 py-2 font-bold rounded-xl flex items-center gap-1.5 shadow-xs ${
                          !isApproved
                            ? 'bg-slate-200 text-slate-400 border border-slate-300 cursor-not-allowed'
                            : 'bg-[#8B0000] hover:bg-[#6b0000] text-white cursor-pointer'
                        }`}
                        title={!isApproved ? 'एडमिन स्वीकृति प्रतीक्षारत - डाउनलोड अवरुद्ध' : 'PDF डाउनलोड'}
                      >
                        {!isApproved ? <Lock className="w-3.5 h-3.5 text-slate-400" /> : <FileText className="w-3.5 h-3.5" />}
                        <span>{isApproved ? 'PDF डाउनलोड' : 'PDF (लॉक्ड)'}</span>
                      </button>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* OFFLINE RECORD NOTE & EDIT MODAL (FOR TESTING & DEMOING INDEXEDDB SYNC) */}
      {/* ========================================================================= */}
      {editingOfflineItem && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full border-2 border-amber-400 shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="p-5 bg-gradient-to-r from-amber-700 via-orange-800 to-amber-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/30 border border-amber-300 flex items-center justify-center text-yellow-300 shadow-inner">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black font-serif">
                    ऑफ़लाइन संपादन एवं स्थानीय नोट (IndexedDB)
                  </h3>
                  <p className="text-xs text-amber-200">
                    प्रमाण पत्र: {editingOfflineItem.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingOfflineItem(null)}
                className="p-1 text-white/80 hover:text-white hover:bg-white/20 rounded-xl cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4 bg-slate-50">
              <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 text-xs text-amber-950 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <strong>IndexedDB Sync Status:</strong> आप ऑफ़लाइन होने पर भी यहाँ विवरण या नोट अपडेट कर सकते हैं। यह बदलाव तुरंत <strong>IndexedDB (pending_update)</strong> में दर्ज होगा और ऑनलाइन आते ही स्वतः सर्वर से सिंक हो जाएगा।
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  धारक का नाम (Recipient Name):
                </label>
                <input
                  type="text"
                  value={offlineEditRecipientName}
                  onChange={(e) => setOfflineEditRecipientName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:border-amber-600 shadow-2xs"
                  placeholder="धारक का नाम दर्ज करें"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  कार्य विवरण / स्थानीय टिप्पणी (Offline Note / Purpose):
                </label>
                <textarea
                  rows={3}
                  value={offlineEditNote}
                  onChange={(e) => setOfflineEditNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:border-amber-600 shadow-2xs"
                  placeholder="उदा. सामाजिक सेवा शिविर में विशेष योगदान / स्थानीय सत्यापन पूर्ण"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                <span className="text-[11px] text-slate-500 font-medium">
                  स्थिति: {isOnline ? '🟢 इंटरनेट सक्रिय' : '🟡 ऑफ़लाइन मोड'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingOfflineItem(null)}
                    className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-xl text-xs cursor-pointer"
                  >
                    रद्द करें
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveOfflineEdit}
                    className="px-4 py-2 bg-[#8B0000] hover:bg-[#6b0000] text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-yellow-300" />
                    <span>IndexedDB में सुरक्षित करें</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* HIDDEN OFFSCREEN RENDER ENGINES FOR DIRECT HIGH-RES JPG/PDF DOWNLOAD */}
      {/* ========================================================================= */}
      <div
        className="fixed left-[-9999px] top-[-9999px] overflow-hidden pointer-events-none opacity-100"
        aria-hidden="true"
      >
        {activeExportItem && (
          <div>
            {/* 1. Volunteer Certificate Hidden Render */}
            <div
              ref={hiddenVolunteerCertRef}
              id="hidden-volunteer-cert"
              className="w-[1050px] min-h-[740px] bg-[#FFFDF8] p-7 relative text-slate-900 font-serif shadow-2xl"
              style={{
                border: '9px solid #8B0000',
                outline: '2.5px solid #D4AF37',
                outlineOffset: '-7px'
              }}
            >
              <RoyalFourCorners />
              <div className="relative z-10 text-center flex flex-col items-center justify-between min-h-[670px]">
                {/* Header */}
                <div className="w-full flex items-center justify-between border-b-2 border-amber-300 pb-3">
                  <BrandLogo size="md" />
                  <div className="text-center flex-1 px-4">
                    <h2 className="text-2xl font-black text-[#8B0000] tracking-wide">
                      {FOUNDATION_INFO.nameHindi}
                    </h2>
                    <p className="text-sm font-bold text-amber-900">{FOUNDATION_INFO.nameEnglish}</p>
                    <p className="text-[11px] text-slate-600">{FOUNDATION_INFO.address}</p>
                  </div>
                  <div className="text-right text-[11px] font-mono font-bold text-slate-700">
                    <p>प्रमाण पत्र सं: {activeExportItem.id}</p>
                    <p>दिनांक: {activeExportItem.issueDate}</p>
                  </div>
                </div>

                <RoyalCenterFlourish />

                <div className="my-2">
                  <span className="px-6 py-1.5 bg-[#8B0000] text-yellow-300 text-lg font-black tracking-wider uppercase rounded-full shadow-md">
                    सेवा समर्पण एवं स्वयंसेवक प्रमाण पत्र
                  </span>
                </div>

                {/* Recipient info & photo */}
                <div className="w-full my-4 flex items-center justify-center gap-6 px-10 text-center">
                  {activeExportItem.photoUrl && (
                    <img
                      src={getOptimizedImageUrl(activeExportItem.photoUrl)}
                      alt={activeExportItem.recipientName}
                      className="w-24 h-28 object-cover rounded-xl border-2 border-amber-600 shadow-md"
                      crossOrigin="anonymous"
                      onError={(e) => {
                        const fallback = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80';
                        if (e.currentTarget.src !== fallback) {
                          e.currentTarget.src = fallback;
                        }
                      }}
                    />
                  )}
                  <div className="space-y-2 flex-1">
                    <p className="text-base text-slate-700 italic">यह प्रमाणित किया जाता है कि</p>
                    <h3 className="text-3xl font-black text-[#8B0000] tracking-wide">
                      {activeExportItem.recipientName}
                    </h3>
                    <p className="text-sm font-bold text-slate-800">
                      {activeExportItem.fatherOrHusbandName ? `पिता / पति: ${activeExportItem.fatherOrHusbandName}` : ''}
                    </p>
                    <p className="text-sm text-slate-700 max-w-xl mx-auto leading-relaxed pt-1">
                      ने जीवन ज्योति फाउंडेशन, ग़ाज़ीपुर (उत्तर प्रदेश, भारत) के अंतर्गत <strong>{activeExportItem.categoryOrPurpose || 'समाज सेवा व शिक्षा'}</strong> के क्षेत्र में निष्ठापूर्वक एवं उत्कृष्ट योगदान दिया है।
                    </p>
                  </div>
                </div>

                {/* Seals & Signatures & Bottom Right Official Verified Badge */}
                <div className="w-full flex items-end justify-between pt-3 border-t-2 border-amber-300 px-6">
                  <div className="text-center">
                    <CertificateVerificationQR
                      certificateId={activeExportItem.id}
                      size="auto"
                    />
                    <p className="text-[9px] font-mono text-slate-500 mt-0.5">QR स्कैन कर सत्यापन करें</p>
                  </div>

                  <div className="text-center flex flex-col items-center justify-center">
                    <RoyalCertificateSeal size="sm" variant="gold-crimson" showRibbons={true} />
                    <p className="text-[7.5pt] font-extrabold uppercase tracking-widest text-[#8B0000] mt-1 text-center">
                      ऑफिशियल मुहर / प्रमाणित
                    </p>
                  </div>

                  {/* Right: Signature & Bottom-Right Official Verified Badge */}
                  <div className="text-right flex flex-col items-end space-y-1">
                    <div className="text-center w-full">
                      <ShaileshPradhanSignature size="auto" />
                      <p className="text-xs font-black text-slate-900">शैलेश प्रधान (अध्यक्ष)</p>
                      <p className="text-[10px] text-slate-600">जीवन ज्योति फाउंडेशन</p>
                    </div>

                    <OfficialVerifiedBadge
                      certificateId={activeExportItem.id}
                      verificationDate={activeExportItem.issueDate}
                      size="sm"
                      layout="corner"
                      theme="royal"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Volunteer ID Card Hidden Render */}
            <div
              ref={hiddenIdCardRef}
              id="hidden-id-card"
              className="printable-certificate w-[370px] bg-white border-2 border-amber-400 rounded-2xl shadow-2xl overflow-hidden relative select-none text-left"
              style={{
                fontFamily: "'Inter', sans-serif"
              }}
            >
              {/* Background Watermark Pattern */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden select-none z-0">
                <BrandLogo size={210} watermark opacity={0.06} />
              </div>

              {/* Top Lanyard Clip Indicator Slot */}
              <div className="w-14 h-2 bg-gray-300 rounded-full border border-gray-400 mx-auto mt-1.5 mb-1 shadow-inner relative z-10" />

              {/* Top Header: Gradient Banner with Organization Title */}
              <div className="relative bg-gradient-to-b from-[#8B0000] via-[#750000] to-[#500000] text-white pt-2.5 pb-2.5 px-3 text-center border-b-2 border-amber-400 shadow-md z-10">
                <div className="absolute top-2 right-2.5 flex flex-col items-center">
                  <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-amber-300 via-yellow-100 to-amber-500 border border-amber-200 flex items-center justify-center shadow-xs">
                    <ShieldCheck className="w-3 h-3 text-[#8B0000]" />
                  </div>
                  <span className="text-[6.5px] text-amber-200 font-bold tracking-tighter mt-0.5">ORIGINAL</span>
                </div>

                {/* Foundation Emblem & Name */}
                <div className="flex items-center justify-center gap-2.5 mb-1">
                  <div className="p-0.5 bg-white rounded-full shadow-md shrink-0 border border-amber-300">
                    <BrandLogo size={34} />
                  </div>
                  <div className="text-center">
                    <h1 className="font-black text-[14px] leading-tight text-white tracking-tight font-serif drop-shadow-xs">
                      {FOUNDATION_INFO.nameHindi}
                    </h1>
                    <div className="text-[9.5px] font-bold text-amber-300 tracking-wider uppercase mt-0.5 font-sans">
                      {FOUNDATION_INFO.nameEnglish}
                    </div>
                  </div>
                </div>

                {/* Official NGO Contact Pill */}
                <div className="inline-flex items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/60 backdrop-blur-xs text-amber-200 shadow-2xs mb-1">
                  <span className="text-[8.5px] font-black font-mono tracking-wider text-amber-100">
                    हेल्पलाइन: (+91) 8052361666 • {getPublicAppBaseUrl().replace(/^https?:\/\//, '')}
                  </span>
                </div>

                {/* Registration & Accreditation sub-banner */}
                <div className="text-[8px] font-semibold text-amber-100/90 tracking-tight flex items-center justify-center gap-1.5 flex-wrap">
                  <span>पंजीकरण: <strong>UP/2018/0207700</strong></span>
                  <span>•</span>
                  <span>नीति आयोग: <strong>UP/2021/0285918</strong></span>
                </div>

                {/* Golden Badge Header Strip */}
                <div className="mt-1.5 py-0.5 bg-gradient-to-r from-amber-400 via-yellow-200 to-amber-400 rounded-full text-[#8B0000] font-black text-[9.5px] tracking-wider uppercase shadow-xs flex items-center justify-center gap-1.5">
                  <ShieldCheck className="w-3 h-3 text-[#8B0000]" />
                  <span>आधिकारिक स्वयंसेवक पहचान पत्र (VOLUNTEER ID)</span>
                </div>
              </div>

              {/* Content Body */}
              <div className="p-3.5 space-y-2.5 bg-[#FFFDF9] relative z-10">
                {/* Photo & Identity Section */}
                <div className="flex flex-col items-center justify-center text-center">
                  <div className="relative w-22 h-26 overflow-visible flex items-center justify-center">
                    <div className="relative w-full h-full rounded-xl p-1 bg-gradient-to-b from-amber-400 via-yellow-200 to-amber-500 shadow-md border border-amber-300 flex items-center justify-center overflow-hidden">
                      <img
                        src={getOptimizedImageUrl(activeExportItem.photoUrl || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80')}
                        alt={activeExportItem.recipientName}
                        crossOrigin="anonymous"
                        className="w-full h-full object-cover rounded-lg"
                        onError={(e) => {
                          const fallback = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80';
                          if (e.currentTarget.src !== fallback) {
                            e.currentTarget.src = fallback;
                          }
                        }}
                      />
                      <div className="absolute top-1 right-1 bg-emerald-600 text-white rounded-full p-0.5 shadow-md border border-white">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </div>
                    </div>

                    {/* Digitally Attested Official Attached Cross Stamp - 100% Complete & Uncut across photo, left, right, and bottom */}
                    <div
                      className="absolute -bottom-3 -left-3.5 -right-3.5 pointer-events-none select-none z-20 flex items-center justify-center"
                      style={{
                        transform: 'rotate(-9deg)',
                        transformOrigin: 'center center'
                      }}
                    >
                      <img
                        src={getOptimizedImageUrl('/assets/aistudio/IMG_20261020_133052_0b52a993.png')}
                        onError={(e) => {
                          const target = e.currentTarget;
                          const stampFallback = getOptimizedImageUrl('/uploads/official_stamp.png');
                          if (target.src !== stampFallback) {
                            target.src = stampFallback;
                          }
                        }}
                        alt="Official Seal"
                        className="w-[108px] max-w-none h-auto max-h-12 object-contain filter contrast-160 brightness-95 mix-blend-multiply drop-shadow-[0_1px_2px_rgba(20,40,100,0.3)]"
                      />
                    </div>
                  </div>

                  {/* Verified Pill */}
                  <div className="mt-1.5 flex items-center justify-center gap-1">
                    <span className="text-[7.5pt] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border shadow-2xs bg-emerald-100 text-emerald-900 border-emerald-300">
                      ✓ सत्यापित स्वयंसेवक (VERIFIED)
                    </span>
                    <span className="text-[7.5pt] font-black text-red-800 bg-red-100 border border-red-300 px-1.5 py-0.5 rounded-full">
                      O+
                    </span>
                  </div>

                  <h4 className="text-base font-black text-slate-900 mt-1 leading-snug">
                    {activeExportItem.recipientName}
                  </h4>
                  <div className="inline-block px-3 py-0.5 bg-gradient-to-r from-[#8B0000] to-red-800 text-yellow-300 text-[10px] font-black uppercase tracking-wider rounded-full shadow-xs mt-0.5">
                    Dedicated Swayam Sewak
                  </div>
                </div>

                {/* Details Key-Value Table */}
                <div className="bg-amber-50/80 rounded-xl p-3 border border-amber-200/90 shadow-2xs space-y-1.5 text-[10px]">
                  <div className="flex items-center justify-between border-b border-amber-200/60 pb-1">
                    <span className="text-[#8B0000] font-black flex items-center gap-1">
                      <span>🆔</span>
                      <span>पहचान पत्र क्रमांक:</span>
                    </span>
                    <span className="font-mono font-black text-slate-900 bg-white px-2 py-0.5 rounded border border-amber-300 shadow-2xs">
                      {activeExportItem.id}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-b border-amber-200/60 pb-1">
                    <span className="text-slate-600 font-bold">पिता / पति (Father/Spouse):</span>
                    <span className="font-black text-slate-900 text-right">
                      {activeExportItem.fatherOrHusbandName || 'श्री समाज सेवी'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-b border-amber-200/60 pb-1">
                    <span className="text-slate-600 font-bold">मोबाइल (Mobile):</span>
                    <span className="font-mono font-black text-slate-900 text-right">
                      +91-{activeExportItem.phone}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-b border-amber-200/60 pb-1">
                    <span className="text-slate-600 font-bold">सेवा क्षेत्र:</span>
                    <span className="font-black text-emerald-800 text-right max-w-[210px] truncate">
                      {activeExportItem.categoryOrPurpose || 'शिक्षा एवं निःशुल्क पाठशाला'}
                    </span>
                  </div>

                  <div className="flex items-start justify-between border-b border-amber-200/60 pb-1">
                    <span className="text-slate-600 font-bold shrink-0">डाक पता:</span>
                    <span className="font-bold text-slate-800 text-right max-w-[210px] leading-tight">
                      मीरानपुर, ग़ाज़ीपुर (उत्तर प्रदेश - 233001)
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-600 font-bold">जारी दिनांक:</span>
                    <span className="font-black text-slate-700">
                      {activeExportItem.issueDate}
                    </span>
                  </div>
                </div>

                {/* Bottom Security, Seal & Signature Block (3-Column Balanced Alignment) */}
                <div className="pt-2 border-t-2 border-amber-300 grid grid-cols-3 items-end gap-1">
                  {/* Left: QR Verification */}
                  <div className="text-center flex flex-col items-center">
                    <CertificateVerificationQR certificateId={activeExportItem.id} size="auto" />
                    <span className="text-[7.5px] font-bold text-slate-600 block mt-0.5">
                      स्कैन सत्यापन
                    </span>
                  </div>

                  {/* Center: Official NGO Round Seal */}
                  <div className="text-center flex flex-col items-center justify-center">
                    <NgoRoundSeal size="auto" className="max-w-[62px]" />
                    <span className="text-[7px] font-black text-[#8B0000] uppercase tracking-wider block mt-0.5">
                      आधिकारिक मुहर
                    </span>
                  </div>

                  {/* Right: Authorized Signature */}
                  <div className="text-center flex flex-col items-center">
                    <ShaileshPradhanSignature size="auto" className="w-full max-w-[95px]" />
                    <div className="border-t border-[#8B0000]/40 pt-0.5 w-full text-center">
                      <div className="text-[8.5px] font-black text-slate-900 leading-tight">
                        शैलेश प्रधान
                      </div>
                      <div className="text-[7px] font-bold text-[#8B0000] leading-tight">
                        प्रबंधक एवं सचिव
                      </div>
                    </div>
                  </div>
                </div>

                {/* Official Verified Badge */}
                <div className="flex justify-center pt-0.5">
                  <OfficialVerifiedBadge
                    certificateId={activeExportItem.id}
                    verificationDate={activeExportItem.issueDate}
                    size="compact"
                    theme="gold"
                  />
                </div>
              </div>

              {/* Bottom Strip */}
              <div className="bg-slate-950 text-white text-center py-1.5 text-[8px] font-bold tracking-wider border-t border-amber-400 flex items-center justify-around px-3 z-10 relative">
                <span>सेवा • शिक्षा • स्वास्थ्य</span>
                <span>•</span>
                <span className="font-mono text-amber-300">UP/2018/0207700</span>
                <span>•</span>
                <span>DIGIPIN: 2J6T226CL2</span>
              </div>
            </div>

            {/* 3. Official Donation Receipt on Letterhead Hidden Render */}
            <div
              ref={hiddenDonationCertRef}
              id="hidden-donation-cert"
              className="w-[794px] min-w-[794px] max-w-[794px] bg-white print:m-0 print:shadow-none shadow-2xl"
            >
              <DonationLetterheadA4Document
                id="hidden-donation-letterhead-print"
                donation={{
                  id: activeExportItem.id,
                  donorName: activeExportItem.recipientName,
                  fatherName: activeExportItem.fatherOrHusbandName,
                  amount: activeExportItem.amount || 2100,
                  date: activeExportItem.issueDate,
                  purpose: activeExportItem.categoryOrPurpose || 'Child Education & Welfare',
                  purposeHindi: activeExportItem.categoryOrPurpose || 'गरीब बच्चों की शिक्षा व जन-कल्याण',
                  phone: activeExportItem.phone,
                  photoUrl: activeExportItem.photoUrl,
                  panNumber: (activeExportItem.rawDonation as any)?.panNumber || '',
                  address: (activeExportItem.rawDonation as any)?.address || '',
                  paymentMode: (activeExportItem.rawDonation as any)?.paymentMode || 'UPI / Bank Transfer',
                  transactionRef: (activeExportItem.rawDonation as any)?.transactionRef || `UPI/JJF/${activeExportItem.id.replace(/[^0-9]/g, '').slice(-8) || '80523616'}`,
                  taxExemptEligible: true,
                  approvalStatus: activeExportItem.approvalStatus === 'cancelled' ? 'rejected' : activeExportItem.approvalStatus
                }}
              />
            </div>

            {/* 4. Task Appreciation Hidden Render */}
            <div
              ref={hiddenTaskCertRef}
              id="hidden-task-cert"
              className="w-[1050px] min-h-[740px] bg-[#FFFDF8] p-7 relative text-slate-900 font-serif shadow-2xl"
              style={{
                border: '9px solid #8B0000',
                outline: '2.5px solid #D4AF37',
                outlineOffset: '-7px'
              }}
            >
              <RoyalFourCorners />
              <div className="relative z-10 text-center flex flex-col items-center justify-between min-h-[670px]">
                <div className="w-full flex items-center justify-between border-b-2 border-amber-300 pb-3">
                  <BrandLogo size="md" />
                  <div className="text-center flex-1 px-4">
                    <h2 className="text-2xl font-black text-[#8B0000]">{FOUNDATION_INFO.nameHindi}</h2>
                    <p className="text-xs text-slate-600">{FOUNDATION_INFO.address}</p>
                  </div>
                  <div className="text-right text-xs font-mono font-bold">
                    <p>प्रशस्ति सं: {activeExportItem.id}</p>
                    <p>दिनांक: {activeExportItem.issueDate}</p>
                  </div>
                </div>

                <div className="my-2">
                  <span className="px-6 py-1.5 bg-[#8B0000] text-yellow-300 text-base font-black rounded-full shadow-md">
                    उत्कृष्ट समाज सेवा कार्य प्रशस्ति पत्र
                  </span>
                </div>

                <div className="my-3 space-y-2">
                  <p className="text-base italic text-slate-700">ससम्मान समर्पित</p>
                  <h3 className="text-3xl font-black text-[#8B0000]">{activeExportItem.recipientName}</h3>
                  <p className="text-sm font-bold text-slate-800">{activeExportItem.fatherOrHusbandName ? `पिता / पति: ${activeExportItem.fatherOrHusbandName}` : ''}</p>
                  <p className="text-sm text-slate-700 max-w-xl mx-auto pt-2">
                    {activeExportItem.details || 'फाउंडेशन के जन-कल्याणकारी प्रकल्पों में आपके अद्वितीय योगदान व सेवा भाव हेतु यह प्रशस्ति पत्र प्रदान किया जाता है।'}
                  </p>
                </div>

                <div className="w-full flex items-end justify-between pt-3 border-t-2 border-amber-300 px-6">
                  <div className="text-center">
                    <CertificateVerificationQR
                      certificateId={activeExportItem.id}
                      size="auto"
                    />
                    <p className="text-[9px] font-mono text-slate-500 mt-0.5">सत्यापन हेतु स्कैन करें</p>
                  </div>
                  <div className="text-center flex flex-col items-center justify-center">
                    <RoyalCertificateSeal size="sm" variant="gold-crimson" showRibbons={true} />
                    <p className="text-[7.5pt] font-extrabold uppercase tracking-widest text-[#8B0000] mt-1 text-center">
                      ऑफिशियल मुहर / प्रमाणित
                    </p>
                  </div>
                  <div className="text-right flex flex-col items-end space-y-1">
                    <div className="text-center w-full">
                      <ShaileshPradhanSignature size="auto" />
                      <p className="text-xs font-black text-slate-900">शैलेश प्रधान (अध्यक्ष)</p>
                    </div>
                    <OfficialVerifiedBadge
                      certificateId={activeExportItem.id}
                      verificationDate={activeExportItem.issueDate}
                      size="sm"
                      layout="corner"
                      theme="gold"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 5. Festival Greeting Hidden Render */}
            <div
              ref={hiddenFestivalCertRef}
              id="hidden-festival-cert"
              className="w-[1050px] min-h-[740px] bg-[#FFFDF8] p-7 relative text-slate-900 font-serif shadow-2xl"
              style={{
                border: '9px solid #8B0000',
                outline: '2.5px solid #D4AF37',
                outlineOffset: '-7px'
              }}
            >
              <RoyalFourCorners />
              <div className="relative z-10 text-center flex flex-col items-center justify-between min-h-[670px]">
                <div className="w-full flex items-center justify-between border-b-2 border-amber-300 pb-3">
                  <BrandLogo size="md" />
                  <div className="text-center flex-1 px-4">
                    <h2 className="text-2xl font-black text-[#8B0000]">{FOUNDATION_INFO.nameHindi}</h2>
                    <p className="text-xs text-slate-600">{FOUNDATION_INFO.address}</p>
                  </div>
                  <div className="text-right text-xs font-mono font-bold">
                    <p>पत्र सं: {activeExportItem.id}</p>
                    <p>दिनांक: {activeExportItem.issueDate}</p>
                  </div>
                </div>

                <div className="my-2">
                  <span className="px-6 py-1.5 bg-gradient-to-r from-amber-600 to-yellow-600 text-white text-base font-black rounded-full shadow-md">
                    पावन पर्व एवं उत्सव शुभकामना पत्र
                  </span>
                </div>

                <div className="my-3 space-y-2">
                  <h3 className="text-3xl font-black text-[#8B0000]">{activeExportItem.recipientName}</h3>
                  <p className="text-sm font-bold text-amber-900">{activeExportItem.fatherOrHusbandName || 'सम्मानित नागरिक'}</p>
                  <p className="text-sm text-slate-700 max-w-xl mx-auto pt-2 italic">
                    {activeExportItem.details || 'जीवन ज्योति फाउंडेशन की ओर से आपको एवं आपके समस्त परिवार को हार्दिक मंगलकामनाएं।'}
                  </p>
                </div>

                <div className="w-full flex items-end justify-between pt-3 border-t-2 border-amber-300 px-6">
                  <div className="text-center">
                    <CertificateVerificationQR
                      certificateId={activeExportItem.id}
                      size="auto"
                    />
                    <p className="text-[9px] font-mono text-slate-500 mt-0.5">सत्यापन हेतु स्कैन करें</p>
                  </div>
                  <div className="text-center flex flex-col items-center justify-center">
                    <RoyalCertificateSeal size="sm" variant="gold-crimson" showRibbons={true} />
                    <p className="text-[7.5pt] font-extrabold uppercase tracking-widest text-[#8B0000] mt-1 text-center">
                      ऑफिशियल मुहर / प्रमाणित
                    </p>
                  </div>
                  <div className="text-right flex flex-col items-end space-y-1">
                    <div className="text-center w-full">
                      <ShaileshPradhanSignature size="auto" />
                      <p className="text-xs font-black text-slate-900">शैलेश प्रधान (अध्यक्ष)</p>
                    </div>
                    <OfficialVerifiedBadge
                      certificateId={activeExportItem.id}
                      verificationDate={activeExportItem.issueDate}
                      size="sm"
                      layout="corner"
                      theme="gold"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 📜 Official Appointment Letter Modal (Swayam Sewak & Staff on Official Letterhead) */}
        {appointmentLetterState?.isOpen && (
          <AppointmentLetterModal
            isOpen={appointmentLetterState.isOpen}
            onClose={() => setAppointmentLetterState(null)}
            type={appointmentLetterState.type}
            volunteerData={appointmentLetterState.volunteerData}
            staffData={appointmentLetterState.staffData}
          />
        )}
      </div>
    </div>
  );
};

export default DownloadCertificatesModal;
