import type { Metadata } from 'next';
import { courseMetadata } from '@/utils/public-courses';

export async function generateMetadata({ params }: { params: Promise<{ 'course-slug': string }> }): Promise<Metadata> {
  return courseMetadata((await params)['course-slug']);
}

export default function CourseLayout({ children }: { children: React.ReactNode }) {
  return children;
}
