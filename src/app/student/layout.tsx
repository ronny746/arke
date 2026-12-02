"use client";

import { DashboardLayout, Sidebar, Topbar } from '@/components/layout/index.jsx';
import { Home, FileCheck, Video, LineChart, BookOpen, LayoutList, MessageSquare, ShieldAlert, CreditCard, Sparkles, Calendar, Swords, LifeBuoy } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ProfileCompletionModal } from '@/components/ProfileCompletionModal';
import { PortalAccessGuard } from '@/components/common/PortalAccessGuard';

// New channel name: tabs still running the old guard (which cleared storage
// on FORCE_LOGOUT) cannot hear or block the new one.
const TAB_CHANNEL = 'arke_student_tab_v2';
const TAB_CHECK_MS = 300;

export default function StudentLayout({ children }) {
  const pathname = usePathname();
  const [user, setUser] = useState<any>(null);
  const [isDuplicateTab, setIsDuplicateTab] = useState(false);
  const [access, setAccess] = useState({
    liveClasses: true,
    studyMaterials: true,
    dpps: true,
    testSeries: true,
  });

  useEffect(() => {
    const stored = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    if (stored) setUser(JSON.parse(stored));

    // The user saved at sign-in goes stale when the institute changes it
    // (e.g. a new roll number). Refresh it once per visit and tell pages.
    if (token) {
      fetch('/api/v1/users/me', { headers: { Authorization: `Bearer ${token}` } })
        .then(res => (res.ok ? res.json() : null))
        .then(data => {
          const fresh = data?.success ? data.data : null;
          if (!fresh?._id) return;
          let current: any = {};
          try { current = JSON.parse(localStorage.getItem('user') || '{}'); } catch {}
          const merged = { ...current, ...fresh, metadata: { ...(current.metadata || {}), ...(fresh.metadata || {}) } };
          localStorage.setItem('user', JSON.stringify(merged));
          setUser(merged);
          window.dispatchEvent(new CustomEvent('arke:user-updated', { detail: merged }));
        })
        .catch(() => {});
    }

    if (token) {
      fetch('/api/v1/batches/my-batches', {
        headers: { Authorization: `Bearer ${token}` }
      })
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          const newAccess = { liveClasses: false, studyMaterials: false, dpps: false, testSeries: false };
          for (const batch of data.data) {
            if (batch.courseId?.access) {
              if (batch.courseId.access.liveClasses) newAccess.liveClasses = true;
              if (batch.courseId.access.studyMaterials) newAccess.studyMaterials = true;
              if (batch.courseId.access.dpps) newAccess.dpps = true;
              if (batch.courseId.access.testSeries) newAccess.testSeries = true;
            }
          }
          // If no batches, they see nothing anyway, but let's default to false if they have batches but no access
          if (data.data.length > 0) {
            setAccess(newAccess);
          }
        }
      })
      .catch(console.error);
    }
  }, []);

  // Single-tab guard. Only a second tab that is *visible at the same time*
  // (e.g. two windows side by side) is blocked. Background, restored, PWA and
  // old mobile tabs are hidden, so they never block anyone. Nothing here
  // clears storage: localStorage is shared, so clearing it in one tab would
  // sign the student out everywhere. If anything is unsupported or unsure,
  // the student is allowed to continue.
  const takeOverRef = useRef<() => void>(() => setIsDuplicateTab(false));

  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;

    const myId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const isVisible = () => document.visibilityState === 'visible';
    let bc: BroadcastChannel;
    try {
      bc = new BroadcastChannel(TAB_CHANNEL);
    } catch {
      return;
    }

    let blocked = false;
    // While a check runs: when it started, and whether a visible tab answered.
    let checkStartedAt = 0;
    let foundActiveTab = false;
    let checkTimer: ReturnType<typeof setTimeout> | null = null;

    const setBlocked = (value: boolean) => {
      blocked = value;
      setIsDuplicateTab(value);
    };
    const send = (msg: Record<string, unknown>) => {
      try { bc.postMessage({ ...msg, from: myId }); } catch {}
    };

    // Ask the other tabs whether one of them is visible and in use.
    const check = () => {
      if (!isVisible() || checkTimer) return;
      checkStartedAt = Date.now();
      foundActiveTab = false;
      send({ type: 'HELLO', startedAt: checkStartedAt });
      checkTimer = setTimeout(() => {
        checkTimer = null;
        checkStartedAt = 0;
        setBlocked(foundActiveTab && isVisible());
      }, TAB_CHECK_MS);
    };

    bc.onmessage = (event) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object' || msg.from === myId) return;

      if (msg.type === 'HELLO') {
        // A blocked tab never answers, so it can never block another tab.
        if (blocked) return;
        send({ type: 'HERE', to: msg.from, visible: isVisible(), checkingSince: checkStartedAt });
      } else if (msg.type === 'HERE' && msg.to === myId && checkTimer) {
        if (!msg.visible) return; // hidden tabs do not count
        // Two tabs checking at the same moment: the earlier one wins
        // (ties broken by id) so they never block each other.
        const otherChecking = Number(msg.checkingSince) || 0;
        if (otherChecking && (otherChecking > checkStartedAt || (otherChecking === checkStartedAt && String(msg.from) > myId))) return;
        foundActiveTab = true;
      } else if (msg.type === 'TAKEOVER') {
        // The student chose another tab: show the blocked screen here.
        // Storage is left alone, so the chosen tab stays signed in.
        if (checkTimer) { clearTimeout(checkTimer); checkTimer = null; checkStartedAt = 0; }
        setBlocked(true);
      } else if (msg.type === 'BYE' && blocked) {
        // The tab in use was closed: this one may be free now.
        check();
      }
    };

    takeOverRef.current = () => {
      if (checkTimer) { clearTimeout(checkTimer); checkTimer = null; checkStartedAt = 0; }
      send({ type: 'TAKEOVER' });
      setBlocked(false);
    };

    // Coming back to a tab re-checks it; a hidden tab is never blocked by a
    // tab it cannot see.
    const onVisibility = () => { if (isVisible()) check(); };
    const onPageHide = () => { if (!blocked) send({ type: 'BYE' }); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    check();

    return () => {
      if (checkTimer) clearTimeout(checkTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      takeOverRef.current = () => setIsDuplicateTab(false);
      try { bc.close(); } catch {}
    };
  }, []);

  if (isDuplicateTab) {
    return (
      <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center p-6 text-center text-white">
        <ShieldAlert className="w-24 h-24 text-red-500 mb-6" />
        <h1 className="text-4xl font-bold mb-4">Multiple Tabs Blocked</h1>
        <p className="text-xl text-gray-300 max-w-2xl mb-8">
          The LMS is open in another tab or window. You can use it in one place at a time:
          close this tab, or continue here and the other tab will pause. You stay signed in.
        </p>
        <button 
          onClick={() => takeOverRef.current()}
          className="mt-6 px-8 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold transition-colors shadow-lg"
        >
          Use This Tab Instead
        </button>
      </div>
    );
  }

  if (pathname?.includes('/play') || (pathname?.startsWith('/student/battle/') && pathname !== '/student/battle')) {
    return <div className="min-h-screen bg-[#090d16] text-slate-100">{children}</div>;
  }

  const navGroups = [
    {
      label: 'Main',
      items: [
        { icon: Home, label: 'Dashboard', to: '/student/dashboard' },
        { icon: LineChart, label: 'My Performance', to: '/student/performance' },
        { icon: Calendar, label: 'Attendance', to: '/student/attendance' },
        { icon: CreditCard, label: 'Transactions & Fees', to: '/student/transactions' },
        { icon: LifeBuoy, label: 'Help & Support', to: '/student/help' },
      ]
    },
    {
      label: 'Academics',
      items: [
        { icon: LayoutList, label: 'My Courses', to: '/student/batches' },
        { icon: BookOpen, label: 'Study Materials', to: '/student/study-materials' },
        { icon: Video, label: 'Live Classes', to: '/student/live-classes' },
        { icon: Calendar, label: 'Timetable', to: '/student/timetable' },
        { icon: MessageSquare, label: 'Q&A / Doubts', to: '/student/doubts' },
      ]
    },
    {
      label: 'Examinations & Practice',
      items: [
        { icon: Sparkles, label: 'Daily Practice (DPP)', to: '/student/dpp' },
        { icon: FileCheck, label: 'Online Tests', to: '/student/exams' },
        // { icon: Swords, label: 'Quiz Battle ⚔️', to: '/student/battle' },
      ]
    }
  ];

  // Check if current route is restricted
  const isRestricted = (
    (pathname.includes('/student/study-materials') && !access.studyMaterials) ||
    (pathname.includes('/student/live-classes') && !access.liveClasses) ||
    (pathname.includes('/student/timetable') && !access.liveClasses) ||
    ((pathname.includes('/student/dpp') || pathname.includes('/student/practice')) && !access.dpps) ||
    (pathname.includes('/student/exams') && !access.testSeries)
  );

  return (
    <PortalAccessGuard allowedRoles={["student"]}>
    <DashboardLayout sidebar={
      <Sidebar
        title="ARKE Scholars"
        subtitle="Student Portal"
        portalInitial="S"
        navGroups={navGroups}
        user={user}
      />
    }>
      <Topbar title="ARKE Scholars | Student" user={user} />
      <main className="p-4 md:p-6 h-full">
        {isRestricted ? (
          <div className="flex flex-col items-center justify-center h-[70vh] text-center max-w-lg mx-auto animate-fade-in">
            <div className="w-24 h-24 bg-gradient-to-br from-orange-400 to-red-500 rounded-3xl flex items-center justify-center mb-8 shadow-xl shadow-red-500/20 transform rotate-3">
              <BookOpen size={48} className="text-white transform -rotate-3" />
            </div>
            <h2 className="text-3xl font-display font-bold text-surface-900 dark:text-white mb-4">
              Upgrade Your Plan
            </h2>
            <p className="text-surface-600 dark:text-surface-400 text-lg mb-8 leading-relaxed">
              You currently do not have access to this feature. Upgrade your course package to unlock premium study materials, live classes, and daily practice problems.
            </p>
            <button onClick={() => window.location.href = '/'} className="bg-gradient-to-r from-accent-600 to-accent-700 hover:from-accent-500 hover:to-accent-600 text-white font-bold py-4 px-8 rounded-2xl shadow-lg shadow-accent-500/30 transition-all transform hover:-translate-y-1">
              View Available Courses
            </button>
          </div>
        ) : (
          children
        )}
      </main>
      <ProfileCompletionModal user={user} onComplete={setUser} />
    </DashboardLayout>
    </PortalAccessGuard>
  );
}
