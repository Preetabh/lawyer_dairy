import { useEffect } from 'react';
import { useRouter } from '@/lib/navigation';

export default function MissedDatesRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/dashboard?tab=missed');
  }, [router]);

  return null;
}
