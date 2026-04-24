import { currentUser } from '@clerk/nextjs/server';
import { Dashboard } from '@/components/dashboard/dashboard';
import { LandingPage } from '@/components/landing/landing-page';

export default async function Page() {
  const user = await currentUser();
  if (user) return <Dashboard />;
  return <LandingPage />;
}
