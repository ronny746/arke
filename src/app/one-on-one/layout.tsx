import type { Metadata } from 'next';

// The page itself is a client component, so its title lives here.
export const metadata: Metadata = {
  title: '1:1 Coaching | ARKE Scholars',
  description: 'Personal one-to-one coaching for JEE, NEET and Foundation students with ARKE Scholars mentors.',
  alternates: { canonical: '/one-on-one' },
};

export default function OneOnOneLayout({ children }: { children: React.ReactNode }) {
  return children;
}
