import type { Metadata } from 'next';

// The page itself is a client component, so its title lives here.
export const metadata: Metadata = {
  title: 'Free Trial Class | ARKE Scholars',
  description: 'Book a free trial class with ARKE Scholars for JEE, NEET and Foundation preparation.',
  alternates: { canonical: '/free-trial' },
};

export default function FreeTrialLayout({ children }: { children: React.ReactNode }) {
  return children;
}
