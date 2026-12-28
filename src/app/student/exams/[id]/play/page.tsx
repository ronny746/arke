"use client";

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Clock, AlertTriangle, ShieldAlert, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button.jsx';
import ImageZoomModal from '@/components/ui/ImageZoomModal';
import BasicCalculator from '@/components/exams/BasicCalculator';
import { studentAPI } from '@/api/index.js';
import toast from 'react-hot-toast';

export default function ExamPlayer() {
  const { id } = useParams();
  const router = useRouter();
  
  const getSubjectName = (q) => q?.subject?.name || q?.subjectName || (typeof q?.subject === 'string' ? q.subject : 'General');

  const [examState, setExamState] = useState(null);
  const [submission, setSubmission] = useState(null);
  const [loading, setLoading] = useState(true);
  
  const [timeLeft, setTimeLeft] = useState(0);
  const [violations, setViolations] = useState({ tabSwitches: 0, fullScreenExits: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // Set at once on submit: leaving full screen then is ours, not a warning.
  const submittingRef = useRef(false);
  const [submitted, setSubmitted] = useState(false);
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [activeSubject, setActiveSubject] = useState(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [zoomedImage, setZoomedImage] = useState(null);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  // The start screen. The attempt (and its clock) begins only when the student
  // presses Start here, not when the page opens.
  const [startInfo, setStartInfo] = useState(null);
  const [starting, setStarting] = useState(false);
  // An option picked but not saved yet ({ [questionId]: changed fields }).
  // It is never sent on its own: only Save & Next / Save & Mark For Review
  // turn it into an answer, so the result always matches the question list.
  const [drafts, setDrafts] = useState({});

  const handleContentClick = (e) => {
    const target = e.target;
    if (target && target.tagName === 'IMG') {
      e.preventDefault();
      e.stopPropagation();
      const src = target.src;
      if (src) {
        setZoomedImage(src);
      }
    }
  };

  const handleRefreshQuestion = () => {
    setIsRefreshing(true);
    // Add a slight delay so the user sees the refresh happening visually
    setTimeout(() => {
      // Incrementing the key will remount the component.
      // To ensure broken images are re-fetched, we append a timestamp to image sources in the question HTML.
      setRefreshKey(prev => prev + 1);
      setIsRefreshing(false);
    }, 500);
  };

  // Webcam Refs
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  
  const timerRef = useRef(null);
  // When the time ends, by this device's clock. The seconds left are always
  // worked out from it, so a sleeping tab or a failed submit cannot stop time.
  const endsAtRef = useRef(0);
  // Why the test must be handed in now ('time' or 'violations'). Once set, it
  // is sent again and again until the server has it.
  const [mustSubmit, setMustSubmit] = useState<'time' | 'violations' | null>(null);
  const mustSubmitRef = useRef<'time' | 'violations' | null>(null);
  const nextTryAtRef = useRef(0);
  const [sendFailed, setSendFailed] = useState(false);
  const snapshotIntervalRef = useRef(null);
  const questionOpenedAtRef = useRef(Date.now());

  const elapsedForQuestion = (questionId) => {
    const existing = submission?.answers?.find(answer => answer.questionId === questionId);
    const elapsed = Math.max(0, Math.ceil((Date.now() - questionOpenedAtRef.current) / 1000));
    return Number(existing?.timeSpentSeconds || 0) + elapsed;
  };

  useEffect(() => {
    questionOpenedAtRef.current = Date.now();
  }, [currentQIdx]);

  const takeAndUploadSnapshot = async () => {
    if (!videoRef.current || !canvasRef.current || submitting) return;
    
    const context = canvasRef.current.getContext('2d');
    canvasRef.current.width = videoRef.current.videoWidth;
    canvasRef.current.height = videoRef.current.videoHeight;
    context.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);
    
    canvasRef.current.toBlob(async (blob) => {
      if (!blob) return;
      const formData = new FormData();
      formData.append('snapshot', blob, 'snapshot.jpg');
      formData.append('type', 'PERIODIC_SNAPSHOT');
      
      try {
        await studentAPI.uploadSnapshot(id, formData);
      } catch (e) {
        console.error('Failed to upload snapshot', e);
      }
    }, 'image/jpeg', 0.5);
  };

  // Sends the test in. True once the server has it, also when an earlier try
  // arrived but its answer got lost on the way back.
  const sendSubmit = async (isAutoSubmit: boolean) => {
    const within = (promise, ms) => Promise.race([
      promise,
      new Promise((_, reject) => { setTimeout(() => reject(new Error('timeout')), ms); }),
    ]);
    try {
      await within(studentAPI.submitExam(id, { isAutoSubmit, violations }), 30000);
      return true;
    } catch {
      try {
        const res: any = await within(studentAPI.getExamRules(id), 10000);
        return ['SUBMITTED', 'AUTO_SUBMITTED', 'EVALUATED'].includes(res.data.data.submissionStatus);
      } catch {
        return false;
      }
    }
  };

  const finishExam = (message: string) => {
    clearInterval(timerRef.current);
    clearInterval(snapshotIntervalRef.current);
    setSubmitted(true);
    toast.success(message);
    cleanupSecurity();
    // Straight to the result; Back must not reopen the finished test.
    router.replace(`/student/exams/${id}/analysis`);
  };

  const handleAutoSubmit = useCallback(async (reason: 'time' | 'violations' = 'time') => {
    mustSubmitRef.current = mustSubmitRef.current || reason;
    setMustSubmit(mustSubmitRef.current);
    if (submittingRef.current) return; // the clock tries again if this one fails
    submittingRef.current = true;
    setSubmitting(true);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});

    if (await sendSubmit(true)) {
      finishExam(mustSubmitRef.current === 'violations'
        ? 'Exam submitted after too many warnings. (Warnings poori ho gayi, test submit ho gaya.)'
        : 'Time is up! Exam auto-submitted. (Time khatam, test apne aap submit ho gaya.)');
      return;
    }
    setSendFailed(true);
    nextTryAtRef.current = Date.now() + 5000;
    submittingRef.current = false;
  }, [id, violations, router]);

  const autoSubmitRef = useRef(handleAutoSubmit);
  useEffect(() => { autoSubmitRef.current = handleAutoSubmit; }, [handleAutoSubmit]);

  // Opening the page only reads the rules; it does not start the clock.
  useEffect(() => {
    let active = true;
    studentAPI.getExamRules(id)
      .then((res) => {
        if (!active) return;
        const info = res.data.data;
        if (['SUBMITTED', 'AUTO_SUBMITTED', 'EVALUATED'].includes(info.submissionStatus)) {
          toast('You have already submitted this test. Here is your result.');
          router.replace(`/student/exams/${id}/analysis`);
          return;
        }
        setStartInfo(info);
        setLoading(false);
      })
      .catch((error) => {
        if (!active) return;
        toast.error(error?.response?.data?.message || 'Failed to load exam');
        router.push('/student/exams');
      });

    return () => {
      active = false;
      clearInterval(timerRef.current);
      clearInterval(snapshotIntervalRef.current);
      stopWebcam();
      cleanupSecurity();
    };
  }, [id]);

  const beginExam = async () => {
    if (starting) return;
    setStarting(true);
    try {
      // Full screen first (it needs the click), then the camera question, and
      // only then the attempt: neither pop-up uses up exam time.
      if (startInfo?.security?.requireFullScreen && !(await requestFullscreen())) return;
      if (startInfo?.security?.enableProctoring) await startWebcam(startInfo.security.proctoringIntervalSeconds);

      // Slow (2G/3G) or data-saver connection: ask for smaller figures.
      const conn = typeof navigator !== 'undefined' ? (navigator as any).connection : null;
      const lowData = Boolean(conn && (conn.saveData || ['slow-2g', '2g', '3g'].includes(conn.effectiveType)));
      const res = await studentAPI.startExam(id, { lowData });
      const { submission: sub, questions, settings, security } = res.data.data;

      const sortedQuestions = (questions || []).sort((a, b) => (a.order || 0) - (b.order || 0));
      setActiveSubject(sortedQuestions.length > 0 ? getSubjectName(sortedQuestions[0]) : 'General');

      // Prefer the server's time left (its clock, and it knows the window end).
      const serverLeft = res.data.data.secondsLeft;
      let remaining;
      if (typeof serverLeft === 'number') {
        remaining = Math.max(0, Math.floor(serverLeft));
      } else {
        const start = new Date(sub.startTime).getTime();
        const durationMs = settings.durationMinutes * 60 * 1000;
        remaining = Math.max(0, Math.floor((durationMs - (Date.now() - start)) / 1000));
      }
      setTimeLeft(remaining);
      endsAtRef.current = Date.now() + remaining * 1000;

      if (sub.violations) {
        setViolations({
          tabSwitches: sub.violations.tabSwitches || 0,
          fullScreenExits: sub.violations.fullScreenExits || 0
        });
      }

      questionOpenedAtRef.current = Date.now();
      setSubmission(sub);
      setExamState({ ...res.data.data, questions: sortedQuestions });
      if (security.disableCopyPaste) setupAntiCopy();
      // A pop-up can close full screen before the test opens; ask again then.
      if (document.documentElement.requestFullscreen) setIsFullscreen(Boolean(document.fullscreenElement));

      clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        const left = Math.max(0, Math.ceil((endsAtRef.current - Date.now()) / 1000));
        setTimeLeft(left);
        if ((left === 0 || mustSubmitRef.current) && !submittingRef.current && Date.now() >= nextTryAtRef.current) {
          autoSubmitRef.current(mustSubmitRef.current || 'time');
        }
      }, 1000);
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Failed to load exam');
      stopWebcam();
      clearInterval(snapshotIntervalRef.current);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      router.push('/student/exams');
    } finally {
      setStarting(false);
    }
  };

  useEffect(() => {
    if (!examState || submitting) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        const newViolations = { ...violations, tabSwitches: violations.tabSwitches + 1 };
        setViolations(newViolations);
        toast.error('Warning: Tab switch detected! This incident has been recorded. (Dusra tab mat kholo, har baar warning count hogi.)', { duration: 6000, icon: '🚨' });
        
        studentAPI.saveAnswer(id, { violations: newViolations }).catch(()=>console.error('Failed to log violation'));

        if (examState.security.maxTabSwitchesAllowed && newViolations.tabSwitches >= examState.security.maxTabSwitchesAllowed) {
          toast.error('Maximum violations reached. Auto-submitting exam. (Warnings poori ho gayi, test submit ho raha hai.)');
          handleAutoSubmit('violations');
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [examState, violations, submitting]);

  useEffect(() => {
    if (!examState || submitting || !examState.security.requireFullScreen) return;

    const handleFullscreenChange = () => {
      if (submittingRef.current) return;
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
        const newViolations = { ...violations, fullScreenExits: violations.fullScreenExits + 1 };
        setViolations(newViolations);
        toast.error('Warning: You exited full screen! Return immediately. (Turant full screen par wapas aao.)', { duration: 6000, icon: '🚨' });
        studentAPI.saveAnswer(id, { violations: newViolations }).catch(console.error);
      } else {
        setIsFullscreen(true);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [examState, violations, submitting]);

  // Ensure stream stays attached if video element re-renders
  useEffect(() => {
    if (videoRef.current && streamRef.current && videoRef.current.srcObject !== streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  });

  const requestFullscreen = async () => {
    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      setIsFullscreen(true);
      return true;
    } catch (e) {
      toast.error('Could not enter full screen mode. Please try again.');
      return false;
    }
  };

  const startWebcam = async (intervalSecs) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
      if (intervalSecs && intervalSecs > 0) {
        snapshotIntervalRef.current = setInterval(takeAndUploadSnapshot, intervalSecs * 1000);
      }
    } catch (err) {
      // The test works without it, so do not call the camera "required".
      toast('Camera is off. You can still take the test. (Camera ke bina bhi test de sakte ho.)', { duration: 6000 });
    }
  };

  const stopWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  const setupAntiCopy = () => {
    document.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('selectstart', e => e.preventDefault());
    document.addEventListener('copy', e => e.preventDefault());
  };

  const cleanupSecurity = () => {
    document.removeEventListener('contextmenu', e => e.preventDefault());
    document.removeEventListener('selectstart', e => e.preventDefault());
    document.removeEventListener('copy', e => e.preventDefault());
  };

  // Auto set to NOT_ANSWERED if not visited
  useEffect(() => {
    if (!examState || submitting) return;
    const qId = examState.questions[currentQIdx]?._id;
    if (!qId) return;
    
    const newAnswers = [...(submission?.answers || [])];
    const existingIdx = newAnswers.findIndex(a => a.questionId === qId);
    if (existingIdx === -1) {
      newAnswers.push({ questionId: qId, selectedOptionId: null, status: 'NOT_ANSWERED' });
      setSubmission({ ...submission, answers: newAnswers });
      studentAPI.saveAnswer(id, { questionId: qId, selectedOptionId: null, status: 'NOT_ANSWERED', timeSpentSeconds: elapsedForQuestion(qId) }).catch(()=>{});
    }
  }, [currentQIdx, examState, submitting]);

  const setDraft = (questionId, fields) => setDrafts((all) => ({ ...all, [questionId]: { ...all[questionId], ...fields } }));
  const dropDraft = (questionId) => setDrafts((all) => Object.fromEntries(Object.entries(all).filter(([qId]) => qId !== questionId)));
  const savedAnswerOf = (questionId) => submission?.answers?.find(a => a.questionId === questionId);
  // What the screen shows: the saved answer with any unsaved change on top.
  const answerOnScreen = (questionId) => {
    const saved = savedAnswerOf(questionId);
    return drafts[questionId] ? { ...saved, ...drafts[questionId] } : saved;
  };

  const handleOptionSelect = (questionId, optionId) => setDraft(questionId, { selectedOptionId: optionId });

  const handleMultiOptionToggle = (questionId, optionId) => {
    const current = answerOnScreen(questionId)?.selectedOptionIds;
    const selected = Array.isArray(current) ? current : [];
    const selectedOptionIds = selected.includes(optionId) ? selected.filter(o => o !== optionId) : [...selected, optionId];
    setDraft(questionId, { selectedOptionIds, selectedOptionId: selectedOptionIds[0] || null });
  };

  const handleNumericChange = (questionId, value) => setDraft(questionId, { numericAnswer: value, subjectiveAnswerText: value });

  // Leaving a question with NEXT, BACK or the question list drops a pick that
  // was not saved, as the real exam does, and says so.
  const openQuestionId = examState?.questions?.[currentQIdx]?._id;
  useEffect(() => {
    const left = Object.keys(drafts).filter((qId) => qId !== openQuestionId);
    if (!left.length) return;
    setDrafts((all) => (all[openQuestionId] ? { [openQuestionId]: all[openQuestionId] } : {}));
    toast('Answer not saved. Press SAVE & NEXT to save it. (Answer save nahi hua.)', { duration: 5000, icon: '⚠️' });
  }, [openQuestionId]);

  const goToNext = () => {
    if (currentQIdx < examState.questions.length - 1) {
      const nextIdx = currentQIdx + 1;
      setCurrentQIdx(nextIdx);
      setActiveSubject(getSubjectName(examState.questions[nextIdx]));
    }
  };

  const goToPrev = () => {
    if (currentQIdx > 0) {
      const nextIdx = currentQIdx - 1;
      setCurrentQIdx(nextIdx);
      setActiveSubject(getSubjectName(examState.questions[nextIdx]));
    }
  };

  const hasAnswered = (ans) => {
    if (!ans) return false;
    if (ans.selectedOptionId) return true;
    if (ans.selectedOptionIds && ans.selectedOptionIds.length > 0) return true;
    if (ans.numericAnswer !== undefined && ans.numericAnswer !== null && ans.numericAnswer.toString().trim() !== '') return true;
    if (ans.subjectiveAnswerText !== undefined && ans.subjectiveAnswerText !== null && ans.subjectiveAnswerText.toString().trim() !== '') return true;
    return false;
  };

  const savingRef = useRef(false);
  const updateStatusAndNext = async (qId, status, answer) => {
    if (savingRef.current) return;
    savingRef.current = true;
    const fields = {
      selectedOptionId: answer?.selectedOptionId ?? null,
      selectedOptionIds: answer?.selectedOptionIds || [],
      numericAnswer: answer?.numericAnswer ?? '',
      subjectiveAnswerText: answer?.subjectiveAnswerText ?? '',
    };
    const body = { questionId: qId, ...fields, status, timeSpentSeconds: elapsedForQuestion(qId) };
    try {
      await studentAPI.saveAnswer(id, body).catch(() => studentAPI.saveAnswer(id, body));
    } catch (error) {
      // Stay on the question with the pick intact: showing it as answered
      // when the server does not have it would give wrong marks.
      toast.error('Answer not saved. Check your internet and press the button again. (Internet check karke dobara dabao.)', { duration: 6000 });
      return;
    } finally {
      savingRef.current = false;
    }
    setSubmission((current) => {
      const answers = current?.answers || [];
      const next = { ...answers.find(a => a.questionId === qId), questionId: qId, ...fields, status };
      return {
        ...current,
        answers: answers.some(a => a.questionId === qId) ? answers.map(a => (a.questionId === qId ? next : a)) : [...answers, next],
      };
    });
    dropDraft(qId);
    goToNext();
  };

  const handleSaveAndNext = (qId) => {
    const ans = answerOnScreen(qId);
    updateStatusAndNext(qId, hasAnswered(ans) ? 'ANSWERED' : 'NOT_ANSWERED', ans);
  };

  const handleSaveAndMarkReview = (qId) => {
    const ans = answerOnScreen(qId);
    if (hasAnswered(ans)) {
      updateStatusAndNext(qId, 'ANSWERED_AND_MARKED_FOR_REVIEW', ans);
    } else {
      toast.error('Please enter or select an answer first to Save & Mark for Review');
    }
  };

  // Marks without saving a new pick. An answer saved earlier is kept, and the
  // question list then shows it as answered and marked.
  const handleMarkReviewAndNext = (qId) => {
    const saved = savedAnswerOf(qId);
    const keep = ['ANSWERED', 'ANSWERED_AND_MARKED_FOR_REVIEW'].includes(saved?.status) && hasAnswered(saved);
    updateStatusAndNext(qId, keep ? 'ANSWERED_AND_MARKED_FOR_REVIEW' : 'MARKED_FOR_REVIEW', keep ? saved : null);
  };

  const handleClearResponse = async (questionId) => {
    dropDraft(questionId);
    const newAnswers = [...(submission?.answers || [])];
    const existingIdx = newAnswers.findIndex(a => a.questionId === questionId);
    
    if (existingIdx !== -1) {
      newAnswers[existingIdx].selectedOptionId = null;
      newAnswers[existingIdx].selectedOptionIds = [];
      newAnswers[existingIdx].numericAnswer = '';
      newAnswers[existingIdx].subjectiveAnswerText = '';
      newAnswers[existingIdx].status = 'NOT_ANSWERED';
      setSubmission({ ...submission, answers: newAnswers });
      await studentAPI.saveAnswer(id, { 
        questionId, 
        selectedOptionId: null, 
        selectedOptionIds: [],
        numericAnswer: '',
        subjectiveAnswerText: '',
        status: 'NOT_ANSWERED', 
        timeSpentSeconds: elapsedForQuestion(questionId) 
      });
    }
  };

  const formatTime = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    const pad = (num) => String(num).padStart(2, '0');
    if (h > 0) return `${pad(h)}:${pad(m)}:${pad(s)}`;
    return `${pad(m)}:${pad(s)}`;
  };

  // Closing or reloading the page does not submit: the attempt stays open and
  // continues with the server's time left when the student comes back.

  const handleManualSubmit = () => {
    if (submitting) return;
    setShowSubmitModal(true);
  };

  const confirmSubmit = async () => {
    setShowSubmitModal(false);
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    if (document.fullscreenElement) document.exitFullscreen().catch(e => {});

    if (await sendSubmit(false)) {
      finishExam('Exam submitted successfully!');
      return;
    }
    submittingRef.current = false;
    // Time ran out meanwhile: the clock keeps sending it from here.
    if (mustSubmitRef.current || Date.now() >= endsAtRef.current) return;
    setSubmitting(false);
    toast.error('Test not submitted. Check your internet and press Submit again. Your saved answers are safe.', { duration: 8000 });
    if (document.documentElement.requestFullscreen) setIsFullscreen(Boolean(document.fullscreenElement));
  };

  if (loading) {
    return <div className="flex justify-center items-center h-screen bg-gray-50"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div></div>;
  }

  if (!examState) {
    const fullScreen = Boolean(startInfo?.security?.requireFullScreen);
    return (
      <div className="flex flex-col justify-center items-center min-h-screen bg-gray-900 text-white p-6 text-center space-y-5">
        <Clock className="w-16 h-16 text-warning-500" />
        <h1 className="text-2xl sm:text-3xl font-bold max-w-2xl">{startInfo?.title || 'Online test'}</h1>
        <p className="text-gray-300 max-w-md">
          {startInfo?.started
            ? 'You started this test earlier. Your saved answers are kept, and the clock has kept running.'
            : `Time: ${startInfo?.settings?.durationMinutes} minutes. The clock starts only when you press the button below.`}
        </p>
        <p className="text-gray-400 max-w-md text-sm">
          {fullScreen && 'Test full screen mein chalega. Bahar jaane ya dusra tab kholne par warning count hogi. '}
          Har answer ke baad SAVE &amp; NEXT dabao, tabhi answer count hoga.
        </p>
        {startInfo?.security?.enableProctoring && (
          <p className="text-gray-400 max-w-md text-sm">This test asks for your camera. The clock does not run while you answer that question.</p>
        )}
        <Button variant="primary" size="lg" onClick={beginExam} disabled={starting}>
          {starting ? 'Starting...' : `${fullScreen ? 'Enter Full Screen to ' : ''}${startInfo?.started ? 'Resume' : 'Start'}${fullScreen ? '' : ' Test'}`}
        </Button>
        <button type="button" className="text-sm text-gray-400 underline" onClick={() => router.push('/student/exams')}>Go back</button>
      </div>
    );
  }

  if (mustSubmit) {
    return (
      <div className="flex flex-col justify-center items-center min-h-screen bg-gray-900 text-white p-6 text-center space-y-5" role="status">
        <Clock className="w-16 h-16 text-warning-500" aria-hidden="true" />
        <h1 className="text-2xl sm:text-3xl font-bold">{mustSubmit === 'time' ? 'Time is up' : 'Too many warnings'}</h1>
        {sendFailed ? (
          <p className="text-gray-300 max-w-md">
            Your test could not be sent yet. Check your internet and keep this page open: it tries again every few seconds. Your saved answers are safe.
            <span className="mt-3 block text-sm text-gray-400">Internet check karo aur ye page band mat karo. Test apne aap submit ho jayega.</span>
          </p>
        ) : (
          <p className="text-gray-300 max-w-md">Submitting your test...</p>
        )}
      </div>
    );
  }

  if (examState?.security?.requireFullScreen && !isFullscreen) {
    return (
      <div className="flex flex-col justify-center items-center h-screen bg-gray-900 text-white p-6 text-center space-y-6">
        <ShieldAlert className="w-20 h-20 text-warning-500" />
        <h1 className="text-3xl font-bold">Full Screen Required</h1>
        <p className="text-gray-300 max-w-md">This exam requires you to be in full-screen mode to prevent cheating. Exiting full screen will be recorded as a violation.</p>
        <p className="text-gray-400 max-w-md text-sm">Test full screen mein hi chalega. Full screen se bahar jaane ya dusra tab kholne par warning count hogi. Time khatam hone par test apne aap submit ho jayega.</p>
        <Button variant="primary" size="lg" onClick={requestFullscreen}>Return to Full Screen</Button>
      </div>
    );
  }

  const currentQuestion = examState?.questions?.[currentQIdx];
  const currentAnswer = currentQuestion && answerOnScreen(currentQuestion._id);
  
  const subjects = examState?.questions ? [...new Set(examState.questions.map(q => getSubjectName(q)))] : [];

  const counts = {
    notVisited: examState?.questions?.length || 0,
    notAnswered: 0,
    answered: 0,
    markedForReview: 0,
    answeredAndMarked: 0
  };
  
  submission?.answers?.forEach(ans => {
    if (ans.status === 'NOT_ANSWERED') {
       counts.notAnswered++;
       counts.notVisited--;
    } else if (ans.status === 'ANSWERED') {
       counts.answered++;
       counts.notVisited--;
    } else if (ans.status === 'MARKED_FOR_REVIEW') {
       counts.markedForReview++;
       counts.notVisited--;
    } else if (ans.status === 'ANSWERED_AND_MARKED_FOR_REVIEW') {
       counts.answeredAndMarked++;
       counts.notVisited--;
    }
  });

  if (!currentQuestion) {
    return (
      <div className="flex flex-col justify-center items-center h-screen bg-gray-50 text-gray-700 p-6 text-center space-y-4">
        <AlertTriangle className="w-16 h-16 text-warning-500 animate-bounce" />
        <h1 className="text-2xl font-bold">No Questions Available</h1>
        <p className="text-gray-500 max-w-sm">This exam does not contain any questions yet. Please contact your instructor or administrator.</p>
        <Button variant="primary" onClick={() => router.push('/student/exams')}>Go Back</Button>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-white overflow-hidden select-none font-sans">
      {/* Hidden Canvas for Proctoring Screenshots */}
      {examState.security.enableProctoring && (
        <canvas ref={canvasRef} className="hidden" />
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden border-r border-gray-300">
        {/* Top Header */}
        <header className="bg-[#1c75b8] text-white h-[56px] lg:h-[60px] flex items-center gap-2 px-3 lg:px-6 z-10 flex-shrink-0">
          <div className="font-bold text-base lg:text-xl truncate flex-1 min-w-0 tracking-wide">
             {examState.title || 'Online Assessment'}
          </div>
          {/* Phones and tablets: timer and the question palette live here */}
          <div className="lg:hidden flex items-center gap-2 shrink-0">
            <span className="bg-white/15 font-bold font-mono px-2 py-1 rounded text-sm tracking-wider" aria-label="Time left">
              {formatTime(timeLeft)}
            </span>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="bg-white text-[#1c75b8] font-bold text-xs px-3 py-1.5 rounded uppercase"
            >
              Questions
            </button>
          </div>
        </header>

        {/* Question Area */}
        <main className="flex-1 overflow-y-auto relative bg-white">
           {/* Watermark to deter photo capture */}
           <div className="absolute inset-0 pointer-events-none opacity-5 flex items-center justify-center flex-wrap gap-10 overflow-hidden z-0">
              {Array.from({length: 30}).map((_, i) => (
                <span key={i} className="text-2xl font-bold rotate-45">{examState.studentName || 'CANDIDATE'}</span>
              ))}
           </div>

           <div 
             key={refreshKey} 
             onClickCapture={handleContentClick}
             className={`p-3 sm:p-6 relative z-10 flex flex-col h-full transition-opacity duration-300 ${isRefreshing ? 'opacity-20' : 'opacity-100'}`}
           >
              <div className="flex justify-between items-center border-b border-gray-200 pb-3 mb-5">
                <div className="flex items-center gap-3">
                  <h2 className="text-lg font-bold text-gray-800">Q.{currentQIdx + 1}</h2>
                  <button 
                    onClick={handleRefreshQuestion}
                    disabled={isRefreshing}
                    className="flex items-center gap-1.5 text-sm font-medium text-blue-600 bg-blue-50 px-2 py-1 rounded hover:bg-blue-100 transition-colors disabled:opacity-50"
                    title="Refresh Question (if images failed to load)"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                    <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
                  </button>
                </div>
                <div className="flex gap-2 sm:gap-4 text-xs sm:text-sm font-bold bg-gray-100 px-2 sm:px-3 py-1 rounded">
                  <span className="text-green-700">+{currentQuestion.marks || 4} Marks</span>
                  <span className="text-red-700">-{currentQuestion.negativeMarks || 1} Marks</span>
                </div>
              </div>

              {/* Question Text */}
              <div 
                className="prose max-w-none text-gray-900 text-base mb-8 font-medium leading-relaxed question-content" 
                dangerouslySetInnerHTML={{ 
                  __html: currentQuestion.questionText.replace(/src="([^"]+)"/g, (match, url) => `src="${url}${url.includes('?') ? '&' : '?'}retry=${refreshKey}"`) 
                }} 
              />

              {/* Question Input / Options based on question type */}
              {(!currentQuestion.options || currentQuestion.options.length === 0 || ['INTEGER', 'NUMERICAL', 'FILL_BLANKS', 'SUBJECTIVE'].includes(currentQuestion.type)) ? (
                <div className="max-w-md sm:ml-4 p-4 sm:p-5 bg-white rounded-xl border border-gray-300 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-bold text-gray-700">Enter Numerical / Text Answer:</label>
                    <span className="text-xs bg-blue-100 text-blue-800 font-semibold px-2 py-0.5 rounded">
                      {currentQuestion.type || 'INTEGER'}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={currentAnswer?.numericAnswer ?? currentAnswer?.subjectiveAnswerText ?? ''}
                    onChange={(e) => handleNumericChange(currentQuestion._id, e.target.value)}
                    placeholder="Enter value (e.g. 2, 45, -1.5)"
                    className="w-full text-xl font-bold font-mono px-4 py-2.5 border-2 border-primary-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/30 text-gray-900 bg-gray-50"
                  />
                  {/* On-screen Keypad */}
                  <div className="grid grid-cols-3 gap-2 pt-2">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '-'].map(key => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          const currentVal = (currentAnswer?.numericAnswer ?? currentAnswer?.subjectiveAnswerText ?? '').toString();
                          handleNumericChange(currentQuestion._id, currentVal + key);
                        }}
                        className="py-2.5 bg-gray-100 hover:bg-gray-200 active:bg-gray-300 rounded font-bold text-gray-800 text-base shadow-sm border border-gray-300 transition-colors"
                      >
                        {key}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        const currentVal = (currentAnswer?.numericAnswer ?? currentAnswer?.subjectiveAnswerText ?? '').toString();
                        handleNumericChange(currentQuestion._id, currentVal.slice(0, -1));
                      }}
                      className="col-span-1 py-2.5 bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-sm rounded shadow-sm border border-amber-300 transition-colors"
                    >
                      ⌫ Back
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNumericChange(currentQuestion._id, '')}
                      className="col-span-2 py-2.5 bg-red-100 hover:bg-red-200 text-red-900 font-bold text-sm rounded shadow-sm border border-red-300 transition-colors"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              ) : currentQuestion.type === 'MULTIPLE_CORRECT' ? (
                /* Multiple Correct Option Checkboxes */
                <div className="space-y-3 flex-1 sm:ml-4">
                  <div className="text-xs text-amber-700 font-semibold mb-2 bg-amber-50 border border-amber-200 rounded px-2.5 py-1 inline-block">
                    ★ Multiple Correct Options: One or more options may be correct.
                  </div>
                  {currentQuestion.options?.map((opt, idx) => {
                    const optionLabel = opt.label || String.fromCharCode(65 + idx);
                    const isSelected = Array.isArray(currentAnswer?.selectedOptionIds) && currentAnswer.selectedOptionIds.includes(opt._id);
                    return (
                      <label 
                        key={opt._id}
                        className={`flex items-start gap-3 p-2.5 rounded-lg border transition-all cursor-pointer group ${
                          isSelected 
                            ? 'bg-blue-50/70 border-[#1c75b8]' 
                            : 'bg-white border-gray-200 hover:bg-gray-50 hover:border-gray-300'
                        }`}
                      >
                        <input 
                          type="checkbox" 
                          className="w-4 h-4 mt-1.5 text-[#1c75b8] rounded border-gray-400 focus:ring-[#1c75b8] cursor-pointer shrink-0"
                          checked={isSelected}
                          onChange={() => handleMultiOptionToggle(currentQuestion._id, opt._id)}
                        />
                        <span className={`w-6 h-6 rounded flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 border select-none transition-colors ${
                          isSelected 
                            ? 'bg-[#1c75b8] text-white border-[#1c75b8]' 
                            : 'bg-gray-100 text-gray-700 border-gray-300 group-hover:bg-gray-200'
                        }`}>
                          {optionLabel}
                        </span>
                        <div 
                          className="text-gray-800 text-sm leading-relaxed flex-1 min-w-0 option-content" 
                          dangerouslySetInnerHTML={{ 
                            __html: opt.text.replace(/src="([^"]+)"/g, (match, url) => `src="${url}${url.includes('?') ? '&' : '?'}retry=${refreshKey}"`) 
                          }} 
                        />
                      </label>
                    );
                  })}
                </div>
              ) : (
                /* Standard Single Choice Options */
                <div className="space-y-3 flex-1 sm:ml-4">
                  {currentQuestion.options?.map((opt, idx) => {
                    const optionLabel = opt.label || String.fromCharCode(65 + idx);
                    const isSelected = currentAnswer?.selectedOptionId === opt._id;
                    return (
                      <label 
                        key={opt._id}
                        className={`flex items-start gap-3 p-2.5 rounded-lg border transition-all cursor-pointer group ${
                          isSelected 
                            ? 'bg-blue-50/70 border-[#1c75b8]' 
                            : 'bg-white border-gray-200 hover:bg-gray-50 hover:border-gray-300'
                        }`}
                      >
                        <input 
                          type="radio" 
                          name="question_option" 
                          className="w-4 h-4 mt-1.5 text-[#1c75b8] border-gray-400 focus:ring-[#1c75b8] cursor-pointer shrink-0"
                          checked={isSelected}
                          onChange={() => handleOptionSelect(currentQuestion._id, opt._id)}
                        />
                        <span className={`w-6 h-6 rounded flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 border select-none transition-colors ${
                          isSelected 
                            ? 'bg-[#1c75b8] text-white border-[#1c75b8]' 
                            : 'bg-gray-100 text-gray-700 border-gray-300 group-hover:bg-gray-200'
                        }`}>
                          {optionLabel}
                        </span>
                        <div 
                          className="text-gray-800 text-sm leading-relaxed flex-1 min-w-0 option-content" 
                          dangerouslySetInnerHTML={{ 
                            __html: opt.text.replace(/src="([^"]+)"/g, (match, url) => `src="${url}${url.includes('?') ? '&' : '?'}retry=${refreshKey}"`) 
                          }} 
                        />
                      </label>
                    );
                  })}
                </div>
              )}
           </div>
        </main>
        
        {/* NTA Action Footer */}
        <div className="bg-[#f5f5f5] p-2 sm:p-3 flex flex-col sm:flex-row gap-2 sm:justify-between sm:items-center border-t border-gray-300 flex-shrink-0 shadow-[0_-2px_5px_rgba(0,0,0,0.05)]">
           <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
             <button className="bg-[#5cb85c] hover:bg-[#4cae4c] text-white rounded-[3px] text-[11px] sm:text-[13px] px-2 sm:px-4 py-2 font-bold shadow-sm transition-colors uppercase tracking-tight" onClick={() => handleSaveAndNext(currentQuestion._id)}>
               Save & Next
             </button>
             <button className="bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 rounded-[3px] text-[11px] sm:text-[13px] px-2 sm:px-4 py-2 font-bold shadow-sm transition-colors uppercase tracking-tight" onClick={() => handleClearResponse(currentQuestion._id)}>
               Clear Response
             </button>
             <button className="bg-[#f0ad4e] hover:bg-[#eea236] text-white rounded-[3px] text-[11px] sm:text-[13px] px-2 sm:px-4 py-2 font-bold shadow-sm transition-colors uppercase tracking-tight" onClick={() => handleSaveAndMarkReview(currentQuestion._id)}>
               Save & Mark For Review
             </button>
             <button className="bg-[#337ab7] hover:bg-[#286090] text-white rounded-[3px] text-[11px] sm:text-[13px] px-2 sm:px-4 py-2 font-bold shadow-sm transition-colors uppercase tracking-tight" onClick={() => handleMarkReviewAndNext(currentQuestion._id)}>
               Mark For Review & Next
             </button>
           </div>
           <div className="grid grid-cols-2 sm:flex gap-2">
              <button className="bg-white border border-gray-300 text-gray-700 hover:bg-gray-100 rounded-[3px] text-[13px] px-4 py-2 font-bold shadow-sm disabled:opacity-50 transition-colors uppercase tracking-tight" disabled={currentQIdx === 0} onClick={() => goToPrev()}>
                &lt;&lt; Back
              </button>
              <button className="bg-white border border-gray-300 text-gray-700 hover:bg-gray-100 rounded-[3px] text-[13px] px-4 py-2 font-bold shadow-sm disabled:opacity-50 transition-colors uppercase tracking-tight" disabled={currentQIdx === examState.questions.length - 1} onClick={() => goToNext()}>
                Next &gt;&gt;
              </button>
           </div>
        </div>
      </div>

      {/* Right Sidebar (a slide-over drawer on phones and tablets) */}
      {paletteOpen && (
        <div className="lg:hidden fixed inset-0 z-30 bg-black/40" onClick={() => setPaletteOpen(false)} aria-hidden="true" />
      )}
      <aside className={`bg-[#eef1f8] flex flex-col flex-shrink-0 z-40 w-[88vw] max-w-[320px] lg:w-[320px] fixed inset-y-0 right-0 lg:static transition-transform duration-200 ${paletteOpen ? 'translate-x-0' : 'translate-x-full'} lg:translate-x-0`}>
         <div className="lg:hidden flex items-center justify-between bg-[#1c75b8] text-white px-3 h-[48px] shrink-0">
           <span className="font-bold text-sm uppercase">Question palette</span>
           <button type="button" onClick={() => setPaletteOpen(false)} className="font-bold text-sm px-2 py-1" aria-label="Close question palette">✕</button>
         </div>
         
         {/* Live Proctoring & Candidate Info */}
         <div className="bg-white flex flex-col border-b border-gray-300 p-3 pb-2 shadow-sm">
           {examState.security.enableProctoring && (
             <div className="w-full bg-black rounded overflow-hidden relative mb-3 flex-shrink-0 border border-gray-200" style={{ height: '140px' }}>
                <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover" style={{ transform: 'scaleX(-1)' }} />
                <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-black/60 px-2 py-0.5 rounded-full border border-white/20">
                  <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></div>
                  <span className="text-white text-[10px] font-bold tracking-wider uppercase">Live</span>
                </div>
             </div>
           )}
           <div className="flex items-start justify-between">
              <div className="flex-1">
                 <div className="text-[11px] text-gray-500 uppercase font-bold tracking-wide">Candidate</div>
                 <div className="text-[15px] font-bold text-gray-800 leading-tight">
                   {examState.studentName || 'Student'}
                 </div>
              </div>
              <div className="text-right ml-2">
                <div className="text-[11px] text-gray-500 font-bold uppercase tracking-wide mb-1">Time Left</div>
                <div className="bg-[#e4f3f9] border border-[#bce8f1] text-[#31708f] font-bold px-2 py-1 rounded text-[15px] inline-block tracking-widest shadow-inner">
                  {formatTime(timeLeft)}
                </div>
              </div>
           </div>
         </div>

         {/* Legend */}
         {/* The real NEET allows no calculator, so NEET tests do not show one */}
         {examState.calculatorAllowed !== false && <BasicCalculator open={calculatorOpen} onToggle={() => setCalculatorOpen(open => !open)} />}

         <div className="p-3 bg-[#e8f1f8] grid grid-cols-2 gap-x-1 gap-y-2 text-[11px] font-bold text-gray-700 border-b border-white border-t border-t-gray-200/50">
            <div className="flex items-center gap-2">
               <div className="w-[30px] h-[26px] bg-[#f0f0f0] border border-[#cccccc] shadow-[inset_0_-2px_0_rgba(0,0,0,0.05)] flex items-center justify-center font-bold text-gray-700 rounded-[3px]">
                 {counts.notVisited}
               </div> 
               <span className="leading-none mt-1">Not Visited</span>
            </div>
            <div className="flex items-center gap-2">
               <div className="w-[30px] h-[26px] bg-[#d9534f] border border-[#d43f3a] text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.15)] flex items-center justify-center font-bold rounded-t-[3px] rounded-bl-[3px] rounded-br-[10px]">
                 {counts.notAnswered}
               </div>
               <span className="leading-none mt-1">Not Answered</span>
            </div>
            <div className="flex items-center gap-2">
               <div className="w-[30px] h-[26px] bg-[#5cb85c] border border-[#4cae4c] text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.15)] flex items-center justify-center font-bold rounded-t-[3px] rounded-bl-[3px] rounded-br-[10px]">
                 {counts.answered}
               </div>
               <span className="leading-none mt-1">Answered</span>
            </div>
            <div className="flex items-center gap-2">
               <div className="w-[28px] h-[28px] bg-[#9b59b6] border border-[#8e44ad] text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.15)] flex items-center justify-center font-bold rounded-full">
                 {counts.markedForReview}
               </div>
               <span className="leading-none mt-1">Marked for Review</span>
            </div>
            <div className="flex items-center gap-2 col-span-2 mt-1">
               <div className="w-[28px] h-[28px] bg-[#9b59b6] border border-[#8e44ad] text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.15)] flex items-center justify-center font-bold rounded-full relative">
                 {counts.answeredAndMarked}
                 <div className="absolute bottom-[2px] right-[2px] w-[8px] h-[8px] bg-[#5cb85c] rounded-full border border-white"></div>
               </div>
               <span className="leading-tight mt-1 text-[10px]">Answered & Marked for Review<br/>(will be considered for evaluation)</span>
            </div>
         </div>

         {/* Subject Tabs */}
         <div className="bg-[#428bca] text-white flex overflow-x-auto shadow-inner h-[38px] flex-shrink-0">
            {subjects.map(sub => (
              <button
                key={sub}
                onClick={() => {
                  setActiveSubject(sub);
                  const firstIdx = examState.questions.findIndex(q => getSubjectName(q) === sub);
                  if (firstIdx !== -1) setCurrentQIdx(firstIdx);
                }}
                className={`px-3 py-0 text-[12px] font-bold whitespace-nowrap transition-colors uppercase tracking-tight flex-1 ${activeSubject === sub ? 'bg-white text-gray-800' : 'hover:bg-[#3276b1]'}`}
              >
                {sub}
              </button>
            ))}
         </div>

         {/* Question Palette */}
         <div className="bg-[#eef1f8] p-3 flex-1 overflow-y-auto">
           <div className="text-[12px] font-bold text-gray-700 mb-2 uppercase tracking-wide px-1">Choose a Question</div>
           <div className="grid grid-cols-5 gap-2 px-1">
             {examState.questions.map((q, i) => {
               if (getSubjectName(q) !== activeSubject) return null;
               
               const ans = submission?.answers?.find(a => a.questionId === q._id);
               
               // NTA Styles
               let styleClass = "bg-[#f0f0f0] border-[#cccccc] text-gray-700 shadow-[inset_0_-2px_0_rgba(0,0,0,0.05)] rounded-[3px]"; // NOT VISITED
               let innerContent = i + 1;
               
               if (ans) {
                 if (ans.status === 'NOT_ANSWERED') {
                   styleClass = "bg-[#d9534f] border-[#d43f3a] text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.15)] rounded-t-[3px] rounded-bl-[3px] rounded-br-[12px]";
                 } else if (ans.status === 'ANSWERED') {
                   styleClass = "bg-[#5cb85c] border-[#4cae4c] text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.15)] rounded-t-[3px] rounded-bl-[3px] rounded-br-[12px]";
                 } else if (ans.status === 'MARKED_FOR_REVIEW') {
                   styleClass = "bg-[#9b59b6] border-[#8e44ad] text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.15)] rounded-full";
                 } else if (ans.status === 'ANSWERED_AND_MARKED_FOR_REVIEW') {
                   styleClass = "bg-[#9b59b6] border-[#8e44ad] text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.15)] rounded-full relative";
                   innerContent = (
                     <>
                       {i + 1}
                       <div className="absolute bottom-[2px] right-[2px] w-[8px] h-[8px] bg-[#5cb85c] rounded-full border border-white"></div>
                     </>
                   );
                 }
               }
               
               // Highlight current question slightly if needed, but usually NTA doesn't heavily highlight the palette, just relies on the statuses. We'll add a subtle ring if active.
               const isActive = currentQIdx === i;

               return (
                 <button
                   key={q._id}
                   onClick={() => { setCurrentQIdx(i); setPaletteOpen(false); }}
                   className={`w-full aspect-square flex items-center justify-center text-[13px] font-bold border transition-all ${styleClass} ${isActive ? 'ring-[3px] ring-blue-300 scale-105' : 'hover:opacity-90'}`}
                 >
                   {innerContent}
                 </button>
               );
             })}
           </div>
         </div>
         
         {/* Submit Area */}
         <div className="p-3 bg-[#e8f1f8] border-t border-gray-300 flex justify-center shadow-[0_-2px_5px_rgba(0,0,0,0.05)]">
            <button className="bg-[#5cb85c] hover:bg-[#4cae4c] border border-[#4cae4c] text-white w-full rounded-[3px] py-2.5 text-[15px] font-bold shadow-md transition-colors uppercase tracking-widest" onClick={() => { setPaletteOpen(false); handleManualSubmit(); }} disabled={submitting}>
              Submit Exam
            </button>
         </div>
      </aside>
    
      {/* Submit Confirmation Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
           <div className="bg-white p-6 rounded-lg shadow-2xl max-w-sm w-full mx-4 border-t-4 border-[#1c75b8]">
              <h3 className="text-xl font-bold text-gray-900 mb-2">Submit Exam?</h3>
              <p className="text-gray-600 mb-2 text-sm">Are you sure you want to submit? You cannot change your answers after submission.</p>
              <p className="text-gray-500 mb-4 text-sm">Submit karne ke baad answers badal nahi paoge.</p>
              <dl className="mb-4 grid grid-cols-2 gap-x-4 gap-y-1 text-sm text-gray-700">
                <dt>Answered</dt><dd className="text-right font-bold">{counts.answered + counts.answeredAndMarked}</dd>
                <dt>Not answered</dt><dd className="text-right font-bold">{counts.notAnswered + counts.notVisited}</dd>
                <dt>Marked for review, no answer</dt><dd className="text-right font-bold">{counts.markedForReview}</dd>
              </dl>
              {drafts[currentQuestion._id] && (
                <p className="mb-4 rounded bg-amber-50 border border-amber-200 p-2 text-sm text-amber-900">
                  {`Your answer to question ${currentQIdx + 1} is not saved. Press Cancel, then SAVE & NEXT, to count it.`}
                </p>
              )}
              <div className="flex gap-3 justify-end">
                <Button variant="outline" onClick={() => setShowSubmitModal(false)}>Cancel</Button>
                <Button variant="primary" className="bg-[#1c75b8] hover:bg-[#155a8f]" onClick={confirmSubmit}>Yes, Submit</Button>
              </div>
           </div>
        </div>
      )}

      {/* Full Image Zoom Lightbox */}
      <ImageZoomModal 
        imageUrl={zoomedImage} 
        onClose={() => setZoomedImage(null)} 
      />
    </div>
  );
}
