import type { Metadata } from 'next';

// The page itself is a client component, so its title lives here.
export const metadata: Metadata = {
  title: 'Sign In | ARKE Scholars',
  description: 'Sign in to your ARKE Scholars student, parent or teacher account.',
  alternates: { canonical: '/login' },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
