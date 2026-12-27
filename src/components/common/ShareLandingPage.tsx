// ============================================================================
// JEEVAN JYOTI FOUNDATION - DEDICATED /share LANDING PAGE
// Opened directly via https://jeevan-jyoti-foundation-7eso.vercel.app/share
// or when scanning the updated official QR code on posters/cards.
// ============================================================================

import React, { useEffect } from 'react';
import { AppActionChoiceCard } from './AppActionChoiceModal';
import { OFFICIAL_PUBLIC_APP_URL } from '../../utils/appUrl';

interface ShareLandingPageProps {
  onOpenWebsite: () => void;
}

export const ShareLandingPage: React.FC<ShareLandingPageProps> = ({ onOpenWebsite }) => {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Jeevan Jyoti Foundation - Website Kholien ya App Download Karein';
    return () => {
      document.title = prevTitle;
    };
  }, []);

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center justify-center px-3 py-8 sm:p-6 relative overflow-hidden"
      style={{
        background: 'radial-gradient(ellipse at 50% 15%, #4a0000 0%, #1c0303 55%, #090305 100%)'
      }}
    >
      {/* Subtle Golden Ambient Glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 w-full flex flex-col items-center justify-center">
        <AppActionChoiceCard
          targetUrl={OFFICIAL_PUBLIC_APP_URL}
          isStandalonePage={true}
          onOpenWebsite={onOpenWebsite}
        />
      </div>
    </div>
  );
};

export default ShareLandingPage;
