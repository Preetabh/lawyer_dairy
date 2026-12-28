'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { BrandLoader } from '@/components/BrandLoader';

export default function MissedDatesRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/dashboard?tab=missed');
  }, [router]);

  return <BrandLoader label="Opening Missed Dates…" />;
}
