import { Suspense } from 'react';
import { LandingExperience } from '@/components/home/LandingExperience';
import { isGoogleAuthConfigured } from '@/lib/auth';

function LandingLoader() {
  const googleAuthEnabled = isGoogleAuthConfigured();
  return <LandingExperience googleAuthEnabled={googleAuthEnabled} />;
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-[#1c0d14]" />}>
      <LandingLoader />
    </Suspense>
  );
}
