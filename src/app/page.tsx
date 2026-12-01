"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen, Video, ArrowRight, Shield, Sparkles,
  BarChart, GraduationCap, CheckCircle2, Star, Trophy, Target,
  FlaskConical, Atom, HeartPulse, Brain, Award, ChevronRight,
  ChevronDown, Play, Phone, Mail, MapPin, Menu, X, TrendingUp, FileText, Layers, Users, HelpCircle, Check, Smartphone
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { LoginModal } from "@/components/LoginModal";
import { BannerCarousel } from "@/components/BannerCarousel";
import { CounsellingBanner } from "@/components/CounsellingBanner";
import ArkeLogo from "@/components/ArkeLogo";

// ─── Mentor Data (Under the Shadow of Titans Poster Format) ──────────────────
const TITAN_HERO = {
  name: "Pawan Goyal",
  degree: "MIT - USA | AIR 4 (IIT-JEE)",
  extra: "International Olympiad Gold Medalist",
  image: "/arke/pawan-goyal.jpeg"
};

const IIM_MENTORS = [
  { name: "Aayush", exp: "IIT-K • IIM-A", image: "/arke/Aayush.png" },
  { name: "Rushi Patel", exp: "IIT-D • IIM-A", image: "/arke/rushi patel.jpeg" },
];

const IIT_TOP_RANKERS = [
  { name: "Mayank Motwani", exp: "AIR 5 (IIT-B)", image: "/arke/mayank motwani.jpeg" },
  { name: "Vishwajeet Agarwal", exp: "AIR 5 (IIT-D)", image: "/arke/vishwajet agarwal.jpeg" },
  { name: "Samarth Agarwal", exp: "AIR 25 (IIT-B)", image: "/arke/samarth agarwal.jpeg" },
  { name: "Yash Jain", exp: "AIR 27 (IIT-B)", image: "/arke/yash jain.jpeg" },
  { name: "Aryan Gupta", exp: "AIR 29 (IIT-B)", image: "/arke/aryan gupta.jpeg" },
  { name: "Sankalp", exp: "AIR 30 (IIT-B)", image: "/arke/sankalp.jpeg" },
  { name: "Aankan Sarkar", exp: "AIR 67 (IIT-B)", image: "/arke/aankan sarkar.jpeg" },
];

const OTHER_FACULTY = [
  { name: "Kartikey Mittal", exp: "IIT Bombay Alumnus", image: "/arke/kartikey mittal.jpeg" },
  { name: "Abhishek Kumar Singh", exp: "Senior NEET Specialist", image: "/arke/abhishek kumar singh.jpeg" },
  { name: "Utkarsh Daga", exp: "IIT Kharagpur Alumnus", image: "/arke/utkarsh daga .jpeg" },
];

// ─── FAQ Data ─────────────────────────────────────────────────────────────────
const FAQS = [
  {
    question: "What courses does ARKE Scholars offer?",
    answer: "ARKE Scholars provides specialized online coaching for JEE Main, JEE Advanced, NEET UG, and Foundation courses (Classes 8th to 10th). Our programs include live interactive classes, comprehensive study notes, daily practice problems (DPPs), and computer-based mock test series."
  },
  {
    question: "Who will be teaching the live classes?",
    answer: "Classes are conducted by top educators including IITians, IIMians, and experienced NEET specialists who have produced All India Rankers in JEE and NEET over the past decade."
  },
  {
    question: "Are mock tests based on the latest NTA pattern?",
    answer: "Yes, 100%. All mock tests replicate the exact NTA exam interface, timing, question palette, and marking schemes (+4 / -1) for both JEE and NEET."
  },
  {
    question: "How does 24/7 AI & Mentor doubt resolution work?",
    answer: "Students can take a photo of any question or concept query and upload it via the ARKE app or portal to receive instant step-by-step video and text solutions, complemented by live teacher assistance."
  },
  {
    question: "Can I access recorded classes if I miss a live session?",
    answer: "Yes! Every live class is recorded automatically and posted to your dashboard with topic-wise video markers for convenient, high-speed revision anytime."
  }
];

export default function LandingPage() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [user, setUser] = useState<any>(null);
  const router = useRouter();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 30);
    window.addEventListener("scroll", handleScroll);

    // Auth Check
    const storedUser = localStorage.getItem("user");
    if (storedUser) {
      try { setUser(JSON.parse(storedUser)); } catch (e) { }
    }

    if (window.location.search.includes('login=true')) {
      setIsLoginModalOpen(true);
    }

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleDashboardRedirect = () => {
    if (!user) {
      setIsLoginModalOpen(true);
      return;
    }
    const role = user.role || "student";
    if (role === "admin") router.push("/admin/dashboard");
    else if (role === "teacher") router.push("/teacher/dashboard");
    else router.push("/student/dashboard");
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans selection:bg-primary/20 selection:text-primary overflow-x-hidden w-full max-w-full">
      {/* ─── Top Contact Info Bar ────────────────────────────────────────── */}
      <div className="bg-[#1B2952] text-white/90 text-xs py-2 px-3 sm:px-4 border-b border-white/10 hidden sm:block">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          <div className="flex flex-wrap items-center gap-3 sm:gap-6 text-[11px] sm:text-xs">
            <a href="tel:+917607151617" className="flex items-center gap-1.5 hover:text-[#10B981] transition-colors">
              <Phone className="w-3.5 h-3.5 text-[#10B981]" />
              <span>+91-7607151617</span>
            </a>
            <a href="https://wa.me/917607151617?text=Hi%2C%20I%20want%20to%20book%20a%20free%20counselling%20session%20with%20ARKE%20Scholars" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-[#25D366] transition-colors">
              <Smartphone className="w-3.5 h-3.5 text-[#25D366]" />
              <span>WhatsApp: +91-7607151617</span>
            </a>
            <a href="mailto:Contact@arkescholars.com" className="flex items-center gap-1.5 hover:text-[#10B981] transition-colors">
              <Mail className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Contact@arkescholars.com</span>
            </a>
          </div>
          <div className="flex items-center gap-4">
            <a
              href="https://wa.me/917607151617?text=Hi%2C%20I%20want%20to%20book%20a%20free%20counselling%20session%20with%20ARKE%20Scholars"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0C8044] hover:bg-[#0A6C38] text-white font-bold text-[11px] transition-all shadow-sm"
            >
              <span>Book a Free Counselling Session</span>
              <ChevronRight className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>

      {/* ─── Header / Navigation Bar ────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-[#23346B]/95 text-white border-b border-white/10 shadow-lg py-3 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          {/* Logo & Brand Name */}
          <Link href="/" className="flex items-center gap-2 group py-1">
            <ArkeLogo variant="light" size="md" />
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-semibold text-white/90">
            <Link href="/one-on-one" className="text-emerald-400 font-bold hover:text-emerald-300 transition-colors flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              1:1 Coaching
            </Link>
            <Link href="/explore-courses" className="hover:text-emerald-400 transition-colors">Explore Courses</Link>
            <a href="#features" className="hover:text-emerald-400 transition-colors">Why ARKE</a>
            <a href="#mentors" className="hover:text-emerald-400 transition-colors">Mentors</a>
            <a href="#mobile-app" className="hover:text-emerald-400 transition-colors">App</a>
            <a href="#faqs" className="hover:text-emerald-400 transition-colors">FAQs</a>
          </nav>

          {/* Action Buttons */}
          <div className="hidden md:flex items-center gap-3">
            <a
              href="https://wa.me/917607151617?text=Hi%2C%20I%20want%20to%20book%20a%20free%20counselling%20session%20with%20ARKE%20Scholars"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0C8044] hover:bg-[#0A6C38] px-4 py-2 text-xs font-bold text-white shadow-md transition-all duration-200"
            >
              Free Counselling
              <ChevronRight className="h-3.5 w-3.5" />
            </a>
            {user ? (
              <button
                onClick={handleDashboardRedirect}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0C8044] via-[#0FA056] to-[#10B981] px-6 py-2.5 text-sm font-bold text-white shadow-md hover:opacity-95 transition-all duration-200 hover:scale-[1.02]"
              >
                Go to Dashboard
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                onClick={() => setIsLoginModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0C8044] via-[#0FA056] to-[#10B981] px-6 py-2.5 text-sm font-bold text-white shadow-md hover:opacity-95 transition-all duration-200 hover:scale-[1.02]"
              >
                Sign in / Register
                <Sparkles className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg text-foreground hover:bg-muted transition-colors"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {/* Mobile Dropdown Menu */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden border-b border-white/10 bg-[#1B2952] px-5 pt-4 pb-6 space-y-3 text-white shadow-xl"
            >
              <Link
                href="/one-on-one"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 py-2.5 text-base font-bold text-[#10B981] border-b border-white/10"
              >
                <Sparkles className="w-4 h-4 text-[#10B981]" />
                1:1 Coaching Program
              </Link>
              <a
                href="/explore-courses"
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-base font-semibold text-white/90 hover:text-[#10B981] transition-colors"
              >
                Explore Courses
              </a>
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-base font-semibold text-white/90 hover:text-[#10B981] transition-colors"
              >
                Why ARKE
              </a>
              <a
                href="#mentors"
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-base font-semibold text-white/90 hover:text-[#10B981] transition-colors"
              >
                Mentors
              </a>
              <a
                href="#mobile-app"
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-base font-semibold text-white/90 hover:text-[#10B981] transition-colors"
              >
                Mobile App
              </a>
              <a
                href="#faqs"
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-base font-semibold text-white/90 hover:text-[#10B981] transition-colors"
              >
                FAQs
              </a>

              <div className="pt-4 border-t border-white/10 flex flex-col gap-3">
                {user ? (
                  <button
                    onClick={() => { setMobileMenuOpen(false); handleDashboardRedirect(); }}
                    className="w-full text-center rounded-full bg-gradient-to-r from-[#0C8044] via-[#0FA056] to-[#10B981] py-3 text-sm font-bold text-white shadow-lg"
                  >
                    Go to Dashboard
                  </button>
                ) : (
                  <button
                    onClick={() => { setMobileMenuOpen(false); setIsLoginModalOpen(true); }}
                    className="w-full text-center rounded-full bg-gradient-to-r from-[#0C8044] via-[#0FA056] to-[#10B981] py-3 text-sm font-bold text-white shadow-lg"
                  >
                    Sign in / Register
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* ─── Public Banner Carousel ────────────────────────────────────────── */}
      {/* <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
        <BannerCarousel />
      </div> */}

      {/* ─── Hero Section ─────────────────────────────────────────────────── */}
      <section className="bg-white dark:bg-[#070D1F] overflow-hidden pt-3 sm:pt-6 pb-6 md:pt-10 md:pb-0">
        <div className="max-w-[70rem] mx-auto px-3 sm:px-4">
          <div className="grid items-end gap-4 md:gap-6 md:grid-cols-2">
            {/* Hero Left Text & Actions */}
            <div className="text-center md:text-left md:pb-[6rem] order-2 md:order-1">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 sm:px-4 py-1 sm:py-1.5 text-[10px] sm:text-sm font-bold text-[#0C8044]">
                <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#0C8044]" />
                India & Gulf's Premier EdTech Platform
              </span>

              <h1 className="mt-2.5 sm:mt-6 font-display">
                <span className="block text-lg sm:text-3xl md:text-5xl lg:text-6xl font-black text-slate-900 dark:text-white tracking-tight leading-snug sm:leading-tight">
                  JEE, NEET & Foundation
                </span>
                <span className="block text-lg sm:text-3xl md:text-5xl lg:text-6xl font-black bg-gradient-to-r from-[#23346B] via-[#2563EB] to-[#0C8044] bg-clip-text text-transparent tracking-tight mt-0.5 sm:mt-1 leading-snug sm:leading-tight">
                  Exam Prep That Works.
                </span>
              </h1>

              <p className="mt-2 sm:mt-5 mx-auto md:mx-0 max-w-lg text-[11px] sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                <strong className="text-slate-900 dark:text-white font-bold">ARKE Scholars</strong> helps you master JEE Main, JEE Advanced, NEET & Foundation exams with live 1:1 classes from top educators, AI-powered doubt solving, and smart test analytics.
              </p>

              <div className="mt-4 sm:mt-8 flex flex-wrap items-center justify-center md:justify-start gap-2 sm:gap-3.5">
                <button
                  onClick={() => user ? router.push("/student/dashboard") : setIsLoginModalOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#0C8044] via-[#0FA056] to-[#10B981] px-4 sm:px-7 py-2 sm:py-3.5 text-xs sm:text-base font-bold text-white shadow-lg shadow-emerald-950/20 hover:scale-[1.02] transition-all"
                >
                  {user ? "Explore Courses" : "Sign in / Register"}
                  <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </button>
                <a
                  href="#courses"
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-slate-200 dark:border-white/20 bg-white dark:bg-white/10 px-4 sm:px-6 py-2 sm:py-3.5 text-xs sm:text-base font-bold text-slate-800 dark:text-white hover:bg-slate-50 transition-colors"
                >
                  Browse Courses
                </a>
              </div>
            </div>

            {/* Hero Right: sliding Shakti Test Series banners (managed in Admin > Settings >
                Promotional Banners; any banner whose image, title or link mentions Shakti).
                Falls back to the mentor poster if none is active. */}
            <div className="relative flex justify-center md:justify-end items-center order-1 md:order-2 md:self-center md:pb-[6rem]">
              <BannerCarousel
                className="w-full max-w-xl"
                aspectRatio="aspect-[16/9]"
                maxHeight="max-h-none"
                autoPlayInterval={4000}
                showOverlay={false}
                match={(b) => /shakti/i.test(`${b.title || ''} ${b.imageUrl || ''} ${b.linkUrl || ''}`)}
                fallback={
                  <Image
                    src="/hero-image-new-tsp.png"
                    alt="ARKE Scholars Mentor guiding students for JEE, NEET and Foundation exams"
                    width={720}
                    height={620}
                    priority
                    className="w-auto h-40 sm:h-72 md:h-[36rem] object-contain object-bottom drop-shadow-xl"
                  />
                }
              />
            </div>
          </div>
        </div>
      </section>

      {/* ─── Free Counselling Session Banner ─────────────────────────────── */}
      <CounsellingBanner />

      {/* ─── Key Stats Bar ────────────────────────────────────────────────── */}
      <section className="bg-card py-3 sm:py-8 md:pb-6 md:pt-0 border-y md:border-y-0 border-border">
        <div className="max-w-[70rem] mx-auto px-2.5 sm:px-4 relative md:bottom-10 md:-mb-10">
          <div className="rounded-2xl border border-border bg-card shadow-[0_10px_40px_-12px_rgba(0,0,0,0.12)] p-1.5 sm:p-0">
            <div className="grid grid-cols-2 md:grid-cols-4 divide-y-0 divide-x-0 md:divide-x divide-border gap-1.5 sm:gap-0">
              <div className="flex flex-col items-center text-center gap-0.5 sm:gap-2 px-2 sm:px-4 py-2.5 sm:py-6 md:py-8 bg-slate-50/50 sm:bg-transparent rounded-xl sm:rounded-none">
                <Users className="h-4 w-4 sm:h-7 sm:w-7 text-primary" />
                <p className="text-base sm:text-2xl md:text-3xl font-black font-display text-foreground">20+</p>
                <p className="text-[9px] sm:text-xs md:text-sm font-medium text-muted-foreground leading-tight">Founding Faculty (IITians)</p>
              </div>

              <div className="flex flex-col items-center text-center gap-0.5 sm:gap-2 px-2 sm:px-4 py-2.5 sm:py-6 md:py-8 bg-slate-50/50 sm:bg-transparent rounded-xl sm:rounded-none">
                <FileText className="h-4 w-4 sm:h-7 sm:w-7 text-primary" />
                <p className="text-base sm:text-2xl md:text-3xl font-black font-display text-foreground">500+</p>
                <p className="text-[9px] sm:text-xs md:text-sm font-medium text-muted-foreground leading-tight">Mock Tests & DPP Sets</p>
              </div>

              <div className="flex flex-col items-center text-center gap-0.5 sm:gap-2 px-2 sm:px-4 py-3 sm:py-6 md:py-8 bg-slate-50/50 sm:bg-transparent rounded-xl sm:rounded-none">
                <GraduationCap className="h-4 w-4 sm:h-7 sm:w-7 text-primary" />
                <p className="text-base sm:text-2xl md:text-3xl font-black font-display text-foreground">1-on-1</p>
                <p className="text-[9px] sm:text-xs md:text-sm font-medium text-muted-foreground leading-tight">Personalized Mentorship</p>
              </div>

              <div className="flex flex-col items-center text-center gap-0.5 sm:gap-2 px-2 sm:px-4 py-2.5 sm:py-6 md:py-8 bg-slate-50/50 sm:bg-transparent rounded-xl sm:rounded-none">
                <Trophy className="h-4 w-4 sm:h-7 sm:w-7 text-primary" />
                <p className="text-base sm:text-2xl md:text-3xl font-black font-display text-foreground">100%</p>
                <p className="text-[9px] sm:text-xs md:text-sm font-medium text-muted-foreground leading-tight">Comprehensive Coverage</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Choose Your Exam Section ─────────────────────────────────────── */}
      <section id="courses" className="bg-card py-8 sm:py-16 md:py-24">
        <div className="max-w-[70rem] mx-auto px-3 sm:px-4">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-xl sm:text-4xl font-black font-display text-foreground tracking-tight leading-tight">
              Explore Live Courses
            </h2>
            <p className="mt-1.5 sm:mt-3 text-xs sm:text-base text-muted-foreground">
              Preview every active ARKE course before you sign in
            </p>
            <Link href="/explore-courses" className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs font-black text-navy shadow-sm transition hover:brightness-105 sm:text-sm">
              Browse all live courses <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 sm:mt-12 grid gap-4 sm:gap-6 md:grid-cols-3">
            {/* IIT-JEE Card */}
            <div className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
              <div className="p-2 sm:p-3">
                <div className="overflow-hidden rounded-xl bg-[#F7EFD9] dark:bg-[#121C3B] p-2 sm:p-4 flex items-center justify-center">
                  <Image
                    src="/exam-svgs/iit-jee.svg"
                    alt="IIT-JEE courses"
                    width={400}
                    height={260}
                    className="h-28 sm:h-44 w-full object-contain transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
              </div>
              <div className="px-4 pb-4 pt-1 sm:px-6 sm:pb-6 sm:pt-2 flex flex-col flex-1">
                <h3 className="mb-2 sm:mb-4 text-lg sm:text-2xl font-black font-display text-foreground">
                  IIT-JEE Main & Advanced
                </h3>
                <ul className="space-y-2 sm:space-y-3 mb-4 sm:mb-6 flex-1">
                  <li className="flex items-center gap-2.5 text-xs sm:text-sm text-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary shrink-0" />
                    Strong Subject Conceptual Foundations
                  </li>
                  <li className="flex items-center gap-2.5 text-xs sm:text-sm text-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary shrink-0" />
                    Advanced Problem-Solving Worksheets
                  </li>
                  <li className="flex items-center gap-2.5 text-xs sm:text-sm text-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary shrink-0" />
                    Complete JEE Main & Advanced Syllabus
                  </li>
                  <li className="flex items-center gap-2.5 text-xs sm:text-sm text-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary shrink-0" />
                    IIT Admission-Focused Test Series
                  </li>
                </ul>
                <button
                  onClick={() => router.push('/explore-courses?targetExam=IIT-JEE')}
                  className="w-full text-center rounded-xl bg-primary/10 border border-primary/30 py-2 sm:py-2.5 text-xs sm:text-sm font-bold text-primary group-hover:bg-primary group-hover:text-navy transition-colors"
                >
                  Explore JEE Prep
                </button>
              </div>
            </div>

            {/* NEET Card */}
            <div className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
              <div className="p-2 sm:p-3">
                <div className="overflow-hidden rounded-xl bg-[#F7EFD9] dark:bg-[#121C3B] p-2 sm:p-4 flex items-center justify-center">
                  <Image
                    src="/exam-svgs/neet.svg"
                    alt="NEET courses"
                    width={400}
                    height={260}
                    className="h-28 sm:h-44 w-full object-contain transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
              </div>
              <div className="px-4 pb-4 pt-1 sm:px-6 sm:pb-6 sm:pt-2 flex flex-col flex-1">
                <h3 className="mb-2 sm:mb-4 text-lg sm:text-2xl font-black font-display text-foreground">
                  NEET UG Medical
                </h3>
                <ul className="space-y-2 sm:space-y-3 mb-4 sm:mb-6 flex-1">
                  <li className="flex items-center gap-2.5 text-xs sm:text-sm text-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary shrink-0" />
                    Dedicated Medical Entrance Focus
                  </li>
                  <li className="flex items-center gap-2.5 text-xs sm:text-sm text-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary shrink-0" />
                    NCERT Line-by-Line Biology Breakdown
                  </li>
                  <li className="flex items-center gap-2.5 text-xs sm:text-sm text-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary shrink-0" />
                    High-Yield Physics & Chemistry DPPs
                  </li>
                  <li className="flex items-center gap-2.5 text-xs sm:text-sm text-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary shrink-0" />
                    NTA Replica CBT Mock Test Series
                  </li>
                </ul>
                <button
                  onClick={() => router.push('/explore-courses?targetExam=NEET')}
                  className="w-full text-center rounded-xl bg-primary/10 border border-primary/30 py-2 sm:py-2.5 text-xs sm:text-sm font-bold text-primary group-hover:bg-primary group-hover:text-navy transition-colors"
                >
                  Explore NEET Prep
                </button>
              </div>
            </div>

            {/* Foundation Card */}
            <div className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
              <div className="p-2 sm:p-3">
                <div className="overflow-hidden rounded-xl bg-[#F7EFD9] dark:bg-[#121C3B] p-2 sm:p-4 flex items-center justify-center">
                  <Image
                    src="/exam-svgs/foundation.svg"
                    alt="Foundation courses"
                    width={400}
                    height={260}
                    className="h-28 sm:h-44 w-full object-contain transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
              </div>
              <div className="px-4 pb-4 pt-1 sm:px-6 sm:pb-6 sm:pt-2 flex flex-col flex-1">
                <h3 className="mb-2 sm:mb-4 text-lg sm:text-2xl font-black font-display text-foreground">
                  Foundation (8th - 10th)
                </h3>
                <ul className="space-y-2 sm:space-y-3 mb-4 sm:mb-6 flex-1">
                  <li className="flex items-center gap-2.5 text-xs sm:text-sm text-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary shrink-0" />
                    Classes 8th, 9th & 10th Curriculum
                  </li>
                  <li className="flex items-center gap-2.5 text-xs sm:text-sm text-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary shrink-0" />
                    Olympiad & NTSE Groundwork
                  </li>
                  <li className="flex items-center gap-2.5 text-xs sm:text-sm text-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary shrink-0" />
                    Early Competitive Exam Edge
                  </li>
                  <li className="flex items-center gap-2.5 text-xs sm:text-sm text-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-primary shrink-0" />
                    Conceptual Science & Math Mastery
                  </li>
                </ul>
                <button
                  onClick={() => router.push('/explore-courses?targetExam=FOUNDATION-9-10')}
                  className="w-full text-center rounded-xl bg-primary/10 border border-primary/30 py-2 sm:py-2.5 text-xs sm:text-sm font-bold text-primary group-hover:bg-primary group-hover:text-navy transition-colors"
                >
                  Explore Foundation
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Mobile App Promotion ─────────────────────────────────────────── */}
      <section id="mobile-app" className="bg-primary/5 py-10 sm:py-16 md:py-24 border-y border-border">
        <div className="max-w-[70rem] mx-auto px-3 sm:px-4">
          <div className="grid items-center gap-6 md:gap-10 md:grid-cols-2">
            <div className="text-center md:text-left">
              <h2 className="text-xl sm:text-3xl md:text-4xl font-black font-display text-foreground tracking-tight leading-tight">
                Join thousands of students on the app today!
              </h2>
              <ul className="mt-4 sm:mt-6 space-y-2.5 sm:space-y-4 inline-block text-left">
                <li className="flex items-center gap-2.5 sm:gap-3.5 text-xs sm:text-base md:text-lg text-foreground font-semibold">
                  <span className="flex h-5 w-5 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-full bg-primary text-navy">
                    <Check className="h-3 w-3 sm:h-4 sm:w-4 stroke-[3]" />
                  </span>
                  Live & recorded classes available at ease
                </li>
                <li className="flex items-center gap-2.5 sm:gap-3.5 text-xs sm:text-base md:text-lg text-foreground font-semibold">
                  <span className="flex h-5 w-5 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-full bg-primary text-navy">
                    <Check className="h-3 w-3 sm:h-4 sm:w-4 stroke-[3]" />
                  </span>
                  Smart dashboard for progress tracking
                </li>
                <li className="flex items-center gap-2.5 sm:gap-3.5 text-xs sm:text-base md:text-lg text-foreground font-semibold">
                  <span className="flex h-5 w-5 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-full bg-primary text-navy">
                    <Check className="h-3 w-3 sm:h-4 sm:w-4 stroke-[3]" />
                  </span>
                  Lakhs of practice questions & PYQ banks
                </li>
              </ul>

              <div className="mt-6 sm:mt-8 flex flex-wrap justify-center md:justify-start gap-2.5 sm:gap-4">
                <button
                  onClick={() => setIsLoginModalOpen(true)}
                  className="flex items-center gap-2.5 sm:gap-3 rounded-xl bg-navy px-4 py-2 sm:px-6 sm:py-3 text-white hover:bg-navy/90 transition-colors shadow-md"
                >
                  <Smartphone className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                  <div className="text-left">
                    <span className="block text-[9px] sm:text-[10px] uppercase tracking-wider text-white/70">GET IT ON</span>
                    <span className="block text-xs sm:text-base font-bold">Google Play</span>
                  </div>
                </button>
                <button
                  onClick={() => setIsLoginModalOpen(true)}
                  className="flex items-center gap-2.5 sm:gap-3 rounded-xl bg-navy px-4 py-2 sm:px-6 sm:py-3 text-white hover:bg-navy/90 transition-colors shadow-md"
                >
                  <Smartphone className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                  <div className="text-left">
                    <span className="block text-[9px] sm:text-[10px] uppercase tracking-wider text-white/70">Download on the</span>
                    <span className="block text-xs sm:text-base font-bold">App Store</span>
                  </div>
                </button>
              </div>
            </div>

            <div className="flex justify-center mt-2 sm:mt-0">
              <Image
                src="/mobile-app.png"
                alt="ARKE Scholars mobile app preview"
                width={300}
                height={500}
                className="w-36 sm:w-52 md:w-64 drop-shadow-2xl hover:scale-105 transition-transform duration-300"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ─── Under the Shadow of TITANS Section ────────────────────────────────────── */}
      <section id="mentors" className="bg-slate-50/70 py-8 sm:py-16 md:py-24 border-y border-emerald-100/60 overflow-hidden">
        <div className="max-w-[70rem] mx-auto px-3 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-6 sm:mb-12">
            <h2 className="text-xl sm:text-4xl md:text-5xl font-black font-display text-[#0F6B3E] tracking-tight leading-tight">
              Under the shadow of TITANS
            </h2>
            <p className="mt-1.5 sm:mt-3 text-xs sm:text-base text-gray-600 font-medium">
              Learn directly from MIT Graduates, IIM Alumni & Top IIT Rankers
            </p>
          </div>

          {/* 1. MIT Hero Section */}
          <div className="flex flex-col items-center mb-8 sm:mb-14">
            <div className="bg-[#1B2952] text-white px-4 sm:px-7 py-0.5 sm:py-1.5 rounded-full text-[9px] sm:text-xs font-black tracking-widest uppercase mb-2.5 sm:mb-5 shadow-md">
              MIT
            </div>
            <div className="bg-white border-2 border-amber-400 rounded-2xl p-3.5 sm:p-6 shadow-md hover:shadow-lg transition-all flex flex-col items-center text-center max-w-[250px] sm:max-w-sm w-full">
              <div className="relative w-20 h-24 sm:w-28 sm:h-32 rounded-xl overflow-hidden mb-2 sm:mb-3 border-2 border-amber-300 shadow-sm shrink-0">
                <Image src={TITAN_HERO.image} alt={TITAN_HERO.name} fill className="object-cover" />
              </div>
              <h3 className="font-extrabold text-base sm:text-xl text-gray-900 leading-snug">{TITAN_HERO.name}</h3>
              <p className="text-[10px] sm:text-xs font-bold text-emerald-700 bg-emerald-50 px-2 sm:px-3.5 py-0.5 sm:py-1 rounded-full mt-1 sm:mt-1.5 border border-emerald-200/60 leading-tight max-w-full truncate">
                {TITAN_HERO.degree}
              </p>
              <p className="text-[9px] sm:text-[11px] font-semibold text-emerald-800 mt-1 leading-tight max-w-full truncate">
                {TITAN_HERO.extra}
              </p>
            </div>
          </div>

          {/* 2. IIM Section */}
          <div className="flex flex-col items-center mb-8 sm:mb-14">
            <div className="bg-[#1B2952] text-white px-4 sm:px-7 py-0.5 sm:py-1.5 rounded-full text-[9px] sm:text-xs font-black tracking-widest uppercase mb-3 sm:mb-6 shadow-md">
              IIM
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:gap-6 max-w-sm sm:max-w-md w-full">
              {IIM_MENTORS.map((m, i) => (
                <div key={i} className="bg-white border-2 border-amber-400/80 rounded-xl sm:rounded-2xl p-2 sm:p-4 shadow-sm hover:shadow-md transition-all flex flex-col items-center text-center min-w-0 w-full overflow-hidden">
                  <div className="relative w-16 h-20 sm:w-20 sm:h-24 rounded-lg overflow-hidden mb-1.5 sm:mb-3 border border-amber-300 shadow-sm shrink-0">
                    <Image src={m.image} alt={m.name} fill className="object-cover" />
                  </div>
                  <h4 className="font-bold text-xs sm:text-base text-gray-900 leading-snug w-full truncate">{m.name}</h4>
                  <p className="text-[9px] sm:text-xs font-extrabold text-emerald-700 bg-emerald-50 px-1.5 sm:px-2.5 py-0.5 rounded-full mt-1 border border-emerald-200/50 leading-tight max-w-full truncate">
                    {m.exp}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 3. IIT (Top 200) Section */}
          <div className="flex flex-col items-center mb-8 sm:mb-14">
            <div className="bg-[#1B2952] text-white px-4 sm:px-7 py-0.5 sm:py-1.5 rounded-full text-[9px] sm:text-xs font-black tracking-widest uppercase mb-3 sm:mb-6 shadow-md">
              IIT (Top 200)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 sm:gap-5 w-full">
              {IIT_TOP_RANKERS.map((m, i) => (
                <div key={i} className="bg-white border-2 border-amber-400/70 hover:border-amber-500 rounded-xl p-2 sm:p-3.5 shadow-sm hover:shadow-md transition-all flex flex-col items-center text-center min-w-0 w-full overflow-hidden">
                  <div className="relative w-16 h-20 sm:w-20 sm:h-24 rounded-lg overflow-hidden mb-1.5 sm:mb-2.5 border border-amber-300/60 shadow-sm shrink-0">
                    <Image src={m.image} alt={m.name} fill className="object-cover" />
                  </div>
                  <h4 className="font-bold text-xs sm:text-sm text-gray-900 leading-snug w-full truncate">{m.name}</h4>
                  <p className="text-[9px] sm:text-[11px] font-extrabold text-emerald-700 bg-emerald-50 px-1.5 sm:px-2 py-0.5 rounded-full mt-1 border border-emerald-200/50 leading-tight max-w-full truncate">
                    {m.exp}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 4. Mentors Section */}
          <div className="flex flex-col items-center">
            <div className="bg-[#1B2952] text-white px-4 sm:px-7 py-0.5 sm:py-1.5 rounded-full text-[9px] sm:text-xs font-black tracking-widest uppercase mb-3 sm:mb-6 shadow-md">
              Mentors
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-5 max-w-2xl w-full">
              {OTHER_FACULTY.map((m, i) => (
                <div key={i} className="bg-white border border-slate-200 hover:border-amber-400 rounded-xl p-2 sm:p-3.5 shadow-sm hover:shadow-md transition-all flex flex-col items-center text-center min-w-0 w-full overflow-hidden">
                  <div className="relative w-16 h-20 sm:w-20 sm:h-24 rounded-lg overflow-hidden mb-1.5 sm:mb-2.5 border border-slate-200 shadow-sm shrink-0">
                    <Image src={m.image} alt={m.name} fill className="object-cover" />
                  </div>
                  <h4 className="font-bold text-xs sm:text-sm text-gray-900 leading-snug w-full truncate">{m.name}</h4>
                  <p className="text-[9px] sm:text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 sm:px-2 py-0.5 rounded-full mt-1 border border-emerald-200/50 leading-tight max-w-full truncate">
                    {m.exp}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── Why ARKE Features Section ───────────────────────────────────── */}
      <section id="features" className="bg-card py-8 sm:py-16 md:py-24 border-t border-border">
        <div className="max-w-[70rem] mx-auto px-3 sm:px-4">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-xl sm:text-4xl font-black font-display text-foreground tracking-tight leading-tight">
              Why ARKE Scholars?
            </h2>
            <p className="mt-1.5 sm:mt-3 text-xs sm:text-base text-muted-foreground">
              Everything you need to crack JEE Main, JEE Advanced & NEET
            </p>
          </div>

          <div className="mt-6 sm:mt-12 grid gap-3 sm:gap-8 md:grid-cols-3">
            <div className="rounded-2xl border border-border bg-background p-3.5 sm:p-6 space-y-2 sm:space-y-4">
              <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <Video className="h-4 w-4 sm:h-6 sm:w-6" />
              </div>
              <h3 className="text-sm sm:text-xl font-bold font-display text-foreground">Interactive Live HD Classes</h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Real-time classroom streaming with live polls, raised hand audio feature, and automatic topic-wise class recordings.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-background p-3.5 sm:p-6 space-y-2 sm:space-y-4">
              <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <BookOpen className="h-4 w-4 sm:h-6 sm:w-6" />
              </div>
              <h3 className="text-sm sm:text-xl font-bold font-display text-foreground">Structured Study Material</h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Chapter-wise theory notes, mind maps, formula handbooks, and line-by-line NCERT breakdowns for Physics, Chemistry & Biology.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-background p-3.5 sm:p-6 space-y-2 sm:space-y-4">
              <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <FileText className="h-4 w-4 sm:h-6 sm:w-6" />
              </div>
              <h3 className="text-sm sm:text-xl font-bold font-display text-foreground">NTA-Pattern CBT Mock Tests</h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Authentic computer-based test replica featuring chapter tests, major mock series, instant score analytics & All India Ranks.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-background p-3.5 sm:p-6 space-y-2 sm:space-y-4">
              <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <BarChart className="h-4 w-4 sm:h-6 sm:w-6" />
              </div>
              <h3 className="text-sm sm:text-xl font-bold font-display text-foreground">AI-Powered Analytics</h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Smart weakness heatmaps, score predictors, and automated level-wise revision problem recommendations.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-background p-3.5 sm:p-6 space-y-2 sm:space-y-4">
              <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <Brain className="h-4 w-4 sm:h-6 sm:w-6" />
              </div>
              <h3 className="text-sm sm:text-xl font-bold font-display text-foreground">24/7 Doubt Resolution</h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Snap & solve photo engine providing instant step-by-step video solutions backed by live mentor assistance.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-background p-3.5 sm:p-6 space-y-2 sm:space-y-4">
              <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <Shield className="h-4 w-4 sm:h-6 sm:w-6" />
              </div>
              <h3 className="text-sm sm:text-xl font-bold font-display text-foreground">1-on-1 Mentorship</h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Dedicated personal academic counsellors to keep your study schedule on track and build exam confidence.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Frequently Asked Questions ───────────────────────────────────── */}
      <section id="faqs" className="bg-background py-8 sm:py-16 md:py-24">
        <div className="max-w-4xl mx-auto px-3 sm:px-4">
          <div className="text-center">
            <h2 className="text-xl sm:text-4xl font-black font-display text-foreground tracking-tight leading-tight">
              Frequently Asked Questions
            </h2>
            <p className="mt-1.5 sm:mt-3 text-xs sm:text-base text-muted-foreground">
              Got questions? We've got answers.
            </p>
          </div>

          <div className="mt-5 sm:mt-10 space-y-2.5 sm:space-y-4">
            {FAQS.map((faq, index) => (
              <div
                key={index}
                className="overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-all"
              >
                <button
                  onClick={() => setOpenFaq(openFaq === index ? null : index)}
                  className="flex w-full items-center justify-between gap-2.5 px-3.5 py-3 sm:px-6 sm:py-5 text-left font-display font-bold text-xs sm:text-lg text-foreground hover:text-primary transition-colors leading-snug"
                >
                  <span>{faq.question}</span>
                  <ChevronDown className={`h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-muted-foreground transition-transform duration-200 ${openFaq === index ? "rotate-180 text-primary" : ""
                    }`} />
                </button>

                <AnimatePresence>
                  {openFaq === index && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="px-3.5 pb-3.5 sm:px-6 sm:pb-5 text-xs sm:text-sm text-muted-foreground leading-relaxed border-t border-border/50 pt-2.5"
                    >
                      {faq.answer}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Bottom Call to Action Banner ──────────────────────────────────── */}
      <section className="bg-gradient-to-r from-navy via-navy-light to-navy py-8 sm:py-16 text-white text-center">
        <div className="max-w-4xl mx-auto px-3 sm:px-4 space-y-3 sm:space-y-6">
          <h2 className="text-xl sm:text-4xl md:text-5xl font-black font-display tracking-tight text-white leading-tight">
            Ready to Crack JEE or NEET?
          </h2>
          <p className="text-xs sm:text-base md:text-lg text-white/80 max-w-xl mx-auto leading-relaxed">
            Join thousands of scholars achieving top ranks with ARKE Scholars today.
          </p>
          <div>
            <button
              onClick={() => setIsLoginModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-pill bg-gradient-to-r from-[#E4B94F] via-[#C99A2E] to-[#9A6E1C] px-5 py-2.5 sm:px-8 sm:py-4 text-xs sm:text-base font-bold text-navy shadow-xl hover:scale-105 transition-transform"
            >
              Start Free Trial Now
              <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </div>
        </div>
      </section>

      {/* ─── Footer ────────────────────────────────────────────────────────── */}
      <footer className="bg-navy text-white/80 py-6 sm:py-12 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid gap-5 sm:gap-8 grid-cols-1 sm:grid-cols-2 md:grid-cols-4">
          {/* Brand Col */}
          <div className="space-y-2.5 sm:space-y-4">
            <div className="flex items-center gap-3">
              <ArkeLogo variant="light" size="md" />
            </div>
            <p className="text-xs text-white/70 leading-relaxed">
              India & UAE's premier online coaching platform for JEE Main, JEE Advanced, NEET UG & Foundation exams.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="font-display font-bold text-xs sm:text-sm text-white uppercase tracking-wider mb-2 sm:mb-4">Exam Prep</h4>
            <ul className="space-y-1.5 sm:space-y-2 text-xs">
              <li><a href="#courses" className="hover:text-primary transition-colors">IIT-JEE Main & Advanced</a></li>
              <li><a href="#courses" className="hover:text-primary transition-colors">NEET UG Medical Prep</a></li>
              <li><a href="#courses" className="hover:text-primary transition-colors">Class 8th - 10th Foundation</a></li>
              <li><a href="#courses" className="hover:text-primary transition-colors">NTA Mock Test Series</a></li>
            </ul>
          </div>

          {/* Features Links */}
          <div>
            <h4 className="font-display font-bold text-xs sm:text-sm text-white uppercase tracking-wider mb-2 sm:mb-4">Features</h4>
            <ul className="space-y-1.5 sm:space-y-2 text-xs">
              <li><a href="#features" className="hover:text-primary transition-colors">Interactive Live Classes</a></li>
              <li><a href="#features" className="hover:text-primary transition-colors">NCERT Study Material</a></li>
              <li><a href="#features" className="hover:text-primary transition-colors">AI Performance Analytics</a></li>
              <li><a href="#features" className="hover:text-primary transition-colors">24/7 Photo Doubt Engine</a></li>
            </ul>
          </div>

          {/* Legal / Contact */}
          <div>
            <h4 className="font-display font-bold text-xs sm:text-sm text-white uppercase tracking-wider mb-2 sm:mb-4">Contact & Support</h4>
            <ul className="space-y-1.5 sm:space-y-2 text-xs text-white/70">
              <li className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>Phone: <a href="tel:+917607151617" className="hover:text-white font-medium">+91-7607151617</a></span>
              </li>
              <li className="flex items-center gap-2">
                <Smartphone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Whatsapp: <a href="https://wa.me/917607151617?text=Hi%2C%20I%20want%20to%20book%20a%20free%20counselling%20session%20with%20ARKE%20Scholars" target="_blank" rel="noopener noreferrer" className="hover:text-white font-medium">+91-7607151617</a></span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="truncate">Email: <a href="mailto:Contact@arkescholars.com" className="hover:text-white font-medium">Contact@arkescholars.com</a></span>
              </li>
              <li className="flex items-center gap-2">
                <Shield className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>Website: <a href="https://arkescholars.com" target="_blank" rel="noopener noreferrer" className="hover:text-white font-medium">arkescholars.com</a></span>
              </li>
              <li className="pt-2">
                <Link href="/privacy-policy" className="hover:text-primary transition-colors">Privacy Policy</Link>
                {" · "}
                <Link href="/terms-conditions" className="hover:text-primary transition-colors">Terms of Service</Link>
                {" · "}
                <Link href="/refund-cancellation" className="hover:text-primary transition-colors">Refund Policy</Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 mt-5 sm:mt-8 pt-4 sm:pt-6 border-t border-white/10 text-center text-xs text-white/50">
          © 2026 ARKE Scholars (arkescholars.com). All rights reserved.
        </div>
      </footer>

      {/* ─── Login & OTP Modal Component (Preserved) ───────────────────────── */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />
    </div>
  );
}
