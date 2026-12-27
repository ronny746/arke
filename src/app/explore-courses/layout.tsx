import type { Metadata } from 'next';

// The page itself is a client component, so its title lives here.
export const metadata: Metadata = {
  title: 'Explore Courses & Test Series | ARKE Scholars',
  description: 'Browse JEE, NEET and Foundation courses and test series from ARKE Scholars, with fees and schedules.',
  alternates: { canonical: '/explore-courses' },
};

export default function ExploreCoursesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
