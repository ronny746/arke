import type { Metadata } from 'next';

type PublicCourse = { _id: string; name: string; slug?: string; subtitle?: string; description?: string; updatedAt?: string };

// Server-side read of the public course API, which runs in this same process
// (server.js). Returns null when it is not reachable; callers fall back.
async function getPublic<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`http://127.0.0.1:${process.env.PORT || 3000}/api/v1/public/courses${path}`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    return (await res.json())?.data ?? null;
  } catch {
    return null;
  }
}

export const coursePath = (course: PublicCourse) => `/explore-courses/${course.slug || course._id}`;

export const listPublicCourses = async () => (await getPublic<PublicCourse[]>('')) || [];

export async function courseMetadata(idOrSlug: string): Promise<Metadata> {
  const course = await getPublic<PublicCourse>(`/${encodeURIComponent(decodeURIComponent(idOrSlug))}`);
  // alternates: null drops the course list's canonical link, which this page would inherit.
  if (!course?.name) return { title: 'Course | ARKE Scholars', alternates: null };
  const description = String(course.subtitle || course.description || '').replace(/\s+/g, ' ').trim().slice(0, 160);
  return {
    title: `${course.name} | ARKE Scholars`,
    ...(description ? { description } : {}),
    // The same course also opens at /course/<id>; search engines should keep one.
    alternates: { canonical: coursePath(course) },
  };
}
