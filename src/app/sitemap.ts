import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/utils/site';
import { coursePath, listPublicCourses } from '@/utils/public-courses';

// Built per request: the course list is not available while the site is being built.
export const dynamic = 'force-dynamic';

const PAGES = ['', '/explore-courses', '/one-on-one', '/free-trial', '/privacy-policy', '/terms-conditions', '/refund-cancellation'];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const courses = await listPublicCourses();
  return [
    ...PAGES.map((path) => ({ url: `${SITE_URL}${path}` })),
    ...courses.map((course) => ({ url: `${SITE_URL}${coursePath(course)}`, lastModified: course.updatedAt })),
  ];
}
