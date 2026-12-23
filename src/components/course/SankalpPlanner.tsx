"use client";

import { ArrowRight, CheckCircle2, ChevronDown, Star } from 'lucide-react';

// Everything here comes from the client's brochure "Sankalp NEET 2027".
// Price is not repeated here: the course page shows it from the course record.

type SankalpPlannerProps = { onEnroll?: () => void; isEnrolled?: boolean };

// The course is created in the admin panel, so it is recognised by name.
export const isSankalpCourse = (course?: { name?: string } | null) => /sankalp/i.test(course?.name || '');

export const sankalpHero = {
  eyebrow: 'Sankalp Test Series · NEET 2027',
  title: 'Build your NEET power, test by test, all the way to the exam hall.',
  subtitle: '86 chapter tests, 15 part tests and 25 full syllabus tests. Attempt chapter tests whenever you finish a chapter, and follow the scheduled tests every 3–4 days.',
  chips: ['First part test · 25 Dec', 'Full tests from 11 Feb', 'Last test · 30 Apr'],
};

type TestKind = 'part' | 'full' | 'special';
type ScheduledTest = { day: number; label: string; kind: TestKind; theme?: string };

const pt = (day: number, n: number): ScheduledTest => ({ day, label: `PT-${n}`, kind: 'part' });
const fst = (day: number, n: number, theme?: string): ScheduledTest => ({ day, label: `FST-${n}`, kind: theme ? 'special' : 'full', theme });

const months: { name: string; tests: ScheduledTest[] }[] = [
  { name: 'December 2026', tests: [pt(25, 1), pt(28, 2), pt(31, 3)] },
  { name: 'January 2027', tests: [pt(4, 4), pt(7, 5), pt(10, 6), pt(13, 7), pt(17, 8), pt(20, 9), pt(23, 10), pt(26, 11), pt(30, 12)] },
  { name: 'February 2027', tests: [pt(2, 13), pt(5, 14), pt(8, 15), fst(11, 1), fst(15, 2), fst(18, 3), fst(21, 4, 'NCERT Diagram & Table'), fst(24, 5), fst(28, 6)] },
  { name: 'March 2027', tests: [fst(3, 7), fst(6, 8, 'PYQ Replica 1'), fst(9, 9), fst(13, 10), fst(16, 11, 'Statement Master 1'), fst(19, 12), fst(22, 13, 'High-Weightage Chapters'), fst(25, 14), fst(29, 15, 'PYQ Replica 2')] },
  { name: 'April 2027', tests: [fst(1, 16), fst(4, 17, 'Most-Missed Topics'), fst(7, 18), fst(11, 19), fst(14, 20, 'Statement Master 2'), fst(17, 21), fst(20, 22, 'Twist & Tough'), fst(24, 23, 'Grand Final Mock'), fst(27, 24, 'Grand Final Mock'), fst(30, 25, 'Grand Final Mock')] },
];

const phases = [
  { name: 'Unit-wise Part Tests', tests: 'PT 1–12', dates: '25 Dec – 30 Jan', copy: 'One unit per test, plus about 15% Spiral Recall from earlier units.' },
  { name: 'Class-wise Part Tests', tests: 'PT 13–15', dates: '2 Feb – 8 Feb', copy: 'Complete Class 11, complete Class 12, then Class 11 + 12 as the bridge to full tests.' },
  { name: 'Full Syllabus Tests', tests: 'FST 1–25', dates: '11 Feb – 30 Apr', copy: 'Complete Class 11 + 12 papers, getting harder phase by phase. The last three are Grand Final Mocks.' },
];

type PartTest = { n: number; date: string; cls: string; physics: string[]; chemistry: string[]; biology: string[] };

const partTests: PartTest[] = [
  { n: 1, date: '25 Dec 2026', cls: 'Class 11', physics: ['Basic Mathematics Used in Physics', 'Vectors', 'Units, Dimensions and Measurement'], chemistry: ['Some Basic Concepts – Mole Concept', 'Atomic Structure'], biology: ['The Living World', 'Biological Classification', 'Plant Kingdom'] },
  { n: 2, date: '28 Dec 2026', cls: 'Class 11', physics: ['Kinematics', 'Laws of Motion and Friction'], chemistry: ['Classification of Elements and Periodicity', 'Chemical Bonding and Molecular Structure'], biology: ['Animal Kingdom', 'Structural Organisation in Animals'] },
  { n: 3, date: '31 Dec 2026', cls: 'Class 11', physics: ['Work, Energy and Power', 'Circular Motion'], chemistry: ['Thermodynamics', 'Chemical Equilibrium'], biology: ['Morphology of Flowering Plants', 'Anatomy of Flowering Plants'] },
  { n: 4, date: '4 Jan 2027', cls: 'Class 11', physics: ['Collisions and Centre of Mass', 'Rotational Motion'], chemistry: ['Ionic Equilibrium', 'Redox Reactions'], biology: ['Cell: The Unit of Life', 'Biomolecules', 'Cell Cycle and Cell Division'] },
  { n: 5, date: '7 Jan 2027', cls: 'Class 11 + 12', physics: ['Gravitation', 'Properties of Matter and Fluid Mechanics'], chemistry: ['Chemical Kinetics', 'Solutions'], biology: ['Photosynthesis in Higher Plants', 'Respiration in Plants', 'Plant Growth and Development'] },
  { n: 6, date: '10 Jan 2027', cls: 'Class 11 + 12', physics: ['Thermal Physics', 'Oscillations'], chemistry: ['Electrochemistry', 'Coordination Compounds'], biology: ['Breathing and Exchange of Gases', 'Body Fluids and Circulation'] },
  { n: 7, date: '13 Jan 2027', cls: 'Class 11 + 12', physics: ['Wave Motion', 'Experimental Skills – XI', 'Electrostatics'], chemistry: ['d and f Block Elements', 'p-Block Elements (Group 13 to 18)'], biology: ['Excretory Products and Their Elimination', 'Locomotion and Movement'] },
  { n: 8, date: '17 Jan 2027', cls: 'Class 11 + 12', physics: ['Capacitor', 'Current Electricity'], chemistry: ['Classification and Nomenclature', 'Isomerism (incl. Optical Isomerism)', 'General Organic Chemistry'], biology: ['Neural Control and Coordination', 'Chemical Coordination and Integration'] },
  { n: 9, date: '20 Jan 2027', cls: 'Class 11 + 12', physics: ['Magnetic Effect of Current and Magnetism', 'Electromagnetic Induction'], chemistry: ['Hydrocarbons', 'Haloalkanes and Haloarenes'], biology: ['Sexual Reproduction in Flowering Plants', 'Human Reproduction', 'Reproductive Health'] },
  { n: 10, date: '23 Jan 2027', cls: 'Class 12', physics: ['Alternating Current', 'Electromagnetic Waves', 'Ray Optics and Optical Instruments'], chemistry: ['Alcohol–Phenol–Ether', 'Aldehyde–Ketone–Carboxylic Acid'], biology: ['Principles of Inheritance and Variation', 'Molecular Basis of Inheritance', 'Evolution'] },
  { n: 11, date: '26 Jan 2027', cls: 'Class 12', physics: ['Wave Optics', 'Modern Physics'], chemistry: ['Amines', 'Biomolecules'], biology: ['Human Health and Disease', 'Microbes in Human Welfare', 'Biotechnology: Principles and Process', 'Biotechnology and Its Applications'] },
  { n: 12, date: '30 Jan 2027', cls: 'Class 11 + 12', physics: ['Semiconductor Electronics', 'Experimental Skills – XII'], chemistry: ['Purification', 'Quantitative and Qualitative Analysis', 'Practical Chemistry (Inorganic)', 'Practical Chemistry (Physical)'], biology: ['Organisms and Populations', 'Ecosystem', 'Biodiversity and Conservation'] },
  { n: 13, date: '2 Feb 2027', cls: 'Complete Class 11', physics: ['All Class 11 chapters (15)'], chemistry: ['All Class 11 chapters (17)'], biology: ['All Class 11 chapters (19)'] },
  { n: 14, date: '5 Feb 2027', cls: 'Complete Class 12', physics: ['All Class 12 chapters (12)'], chemistry: ['All Class 12 chapters (13)'], biology: ['All Class 12 chapters (13)'] },
  { n: 15, date: '8 Feb 2027', cls: 'Class 11 + 12', physics: ['Full syllabus (27 chapters)'], chemistry: ['Full syllabus (27 chapters)'], biology: ['Full syllabus (32 chapters)'] },
];

const steps = [
  { name: 'Test', copy: 'Take Part Tests and Full Syllabus Tests on screen, in the latest NTA pattern.' },
  { name: 'Analyse', copy: 'Mistake X-Ray tags every wrong answer as concept gap, NCERT line missed, silly mistake or misread.' },
  { name: 'Fix', copy: 'Use the NCERT Line Tracker for the exact page and line behind each Biology answer, and join the Weekly Doubt Clinic.' },
];

const features = [
  ['Real Exam Feel', 'NEET 2027 is expected in computer-based mode. Practise on screen, not just on OMR.'],
  ['Percentile Tracker', 'See your percentile after every test and track your growth over time.'],
  ['Chapter Health Card', 'Green, Yellow or Red status for every chapter, so weak spots stand out.'],
  ['Time Master', 'Time per question and your best subject order, after every test.'],
  ['Question-Type Radar', 'Accuracy in Statement, Assertion-Reason, Match the Column and Diagram questions.'],
  ['Spiral Recall', 'Every Part Test brings back about 15% of questions from earlier units, so nothing is forgotten.'],
];

const kindStyle: Record<TestKind, string> = {
  part: 'bg-[#FF6B00] text-black',
  full: 'bg-[#3A3A3D] text-white',
  special: 'bg-[#FFCC1A] text-black',
};

const heading = 'text-2xl sm:text-3xl font-extrabold leading-tight text-[#F5F5F7]';
const panel = 'rounded-2xl bg-[#1C1C1E]';

function Subject({ name, chapters }: { name: string; chapters: string[] }) {
  return (
    <div>
      <h5 className="text-xs font-bold text-[#FF8A24]">{name}</h5>
      <ul className="mt-1.5 space-y-1 text-sm leading-snug text-[#D1D1D6]">
        {chapters.map((chapter) => <li key={chapter}>{chapter}</li>)}
      </ul>
    </div>
  );
}

export function SankalpPlanner({ onEnroll, isEnrolled }: SankalpPlannerProps) {
  return (
    <section aria-label="Sankalp Test Series plan" className="overflow-hidden rounded-[28px] bg-black text-[#F5F5F7]">
      {/* Headline and test count */}
      <div className="bg-[radial-gradient(ellipse_at_bottom,rgba(255,107,0,0.42),transparent_68%)] px-5 pb-12 pt-10 text-center sm:px-8 sm:pb-16 sm:pt-14">
        <p className="text-xl font-bold text-[#FF8A24] sm:text-3xl">Sankalp Test Series · <span className="whitespace-nowrap">NEET 2027</span></p>
        <h2 className="mt-3 text-5xl font-extrabold leading-none tracking-tight text-[#F5F5F7] sm:text-7xl">
          <span className="bg-gradient-to-r from-[#FFAD55] to-[#FF5000] bg-clip-text text-transparent">126</span> tests.
        </h2>
        <p className="mx-auto mt-4 max-w-md text-base text-[#A1A1A6] sm:text-lg">Chapter tests. Part tests. Full syllabus tests.</p>
        <dl className="mx-auto mt-8 grid max-w-xl grid-cols-3 divide-x divide-white/15">
          {[['86', 'Chapter tests', 'Attempt anytime'], ['15', 'Part tests', 'From 25 Dec'], ['25', 'Full tests', 'From 11 Feb']].map(([value, label, note]) => (
            <div key={label} className="flex flex-col-reverse justify-end px-2">
              <dt className="mt-1 text-xs font-semibold sm:text-base">{label}<span className="block font-normal text-[#A1A1A6] sm:text-sm">{note}</span></dt>
              <dd className="text-4xl font-extrabold text-[#FF8A24] sm:text-5xl">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="space-y-12 px-4 pb-8 pt-10 sm:px-8 sm:pb-10">
        {/* Calendar */}
        <div>
          <h3 className={heading}>Three phases, one test every 3–4 days.</h3>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#A1A1A6]">Part Tests and Full Syllabus Tests run from 25 December 2026 to 30 April 2027. Chapter tests have no fixed date.</p>

          <ol className={`${panel} mt-5 divide-y divide-white/10`}>
            {phases.map((phase, i) => (
              <li key={phase.name} className="grid gap-1 p-4 sm:grid-cols-[1fr_auto] sm:gap-x-6 sm:p-5">
                <h4 className="text-base font-bold text-[#F5F5F7]"><span className="text-[#FF8A24]">{i + 1}.</span> {phase.name}</h4>
                <p className="text-sm font-semibold text-[#FF8A24] sm:text-right">{phase.tests} · {phase.dates}</p>
                <p className="text-sm leading-relaxed text-[#A1A1A6] sm:col-span-2">{phase.copy}</p>
              </li>
            ))}
          </ol>

          <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#D1D1D6]">
            <span className="flex items-center gap-2"><i className="h-3 w-3 rounded-sm bg-[#FF6B00]" />Part test (PT)</span>
            <span className="flex items-center gap-2"><i className="h-3 w-3 rounded-sm bg-[#3A3A3D]" />Full syllabus test (FST)</span>
            <span className="flex items-center gap-2"><i className="h-3 w-3 rounded-sm bg-[#FFCC1A]" />Special theme test</span>
          </div>
          <div className="mt-4 gap-3 sm:columns-2">
            {months.map((month) => (
              <div key={month.name} className={`${panel} mb-3 break-inside-avoid p-4`}>
                <h4 className="text-sm font-bold text-[#F5F5F7]">{month.name}</h4>
                <ul className="mt-3 space-y-2">
                  {month.tests.map((test) => (
                    <li key={test.label} className="flex items-center gap-3 text-sm">
                      <span className="w-6 shrink-0 text-right font-semibold tabular-nums text-[#D1D1D6]">{test.day}</span>
                      <span className={`inline-flex w-[72px] shrink-0 items-center justify-center gap-1 rounded-md px-2 py-1 text-xs font-bold ${kindStyle[test.kind]}`}>
                        {test.label}{test.kind === 'special' && <Star size={10} fill="currentColor" aria-hidden="true" />}
                      </span>
                      {test.theme && <span className="min-w-0 text-xs text-[#D1D1D6]">{test.theme}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Levels and paper pattern */}
        <div>
          <h3 className={heading}>Pick your level in every Part Test.</h3>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className={`${panel} p-5`}>
              <h4 className="text-xl font-extrabold text-[#F5F5F7]">Builder</h4>
              <p className="mt-2 text-sm leading-relaxed text-[#D1D1D6]">Direct NCERT lines, diagrams and examples. Ideal for students still finishing the syllabus.</p>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-[#FF9A3D] to-[#FF6B00] p-5 text-black">
              <h4 className="text-xl font-extrabold text-black">Challenger</h4>
              <p className="mt-2 text-sm font-medium leading-relaxed">Multi-concept and application questions, heavy on Statement, Assertion-Reason and Match-type items, for students aiming at a top score.</p>
            </div>
          </div>
          <dl className={`${panel} mt-3 grid divide-y divide-white/10 sm:grid-cols-3 sm:divide-x sm:divide-y-0`}>
            {[['180', 'questions, all compulsory'], ['720', 'marks: +4 for correct, −1 for wrong'], ['45 · 45 · 90', 'Physics, Chemistry, Biology questions']].map(([value, label]) => (
              <div key={label} className="flex flex-col-reverse justify-end p-4 sm:p-5">
                <dt className="mt-1 text-sm text-[#A1A1A6]">{label}</dt>
                <dd className="text-2xl font-extrabold text-[#FF8A24]">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Syllabus */}
        <div>
          <h3 className={heading}>What comes in each Part Test.</h3>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#A1A1A6]">Tap a test to see its chapters. Part Tests also carry about 15% Spiral Recall questions from earlier chapters.</p>
          <div className={`${panel} mt-5 divide-y divide-white/10`}>
            {partTests.map((test) => (
              <details key={test.n} className="group">
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#FF8A24] sm:px-5 [&::-webkit-details-marker]:hidden">
                  <span className="w-12 shrink-0 text-sm font-extrabold text-[#FF8A24]">PT-{test.n}</span>
                  <span className="min-w-0 flex-1 text-sm font-semibold sm:flex sm:gap-3">{test.date}<span className="block font-normal text-[#A1A1A6]">{test.cls}</span></span>
                  <ChevronDown size={18} aria-hidden="true" className="shrink-0 text-[#A1A1A6] transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                </summary>
                <div className="grid gap-4 px-4 pb-5 pt-1 sm:grid-cols-3 sm:px-5">
                  <Subject name="Physics" chapters={test.physics} />
                  <Subject name="Chemistry" chapters={test.chemistry} />
                  <Subject name="Biology" chapters={test.biology} />
                </div>
              </details>
            ))}
          </div>
        </div>

        {/* Method */}
        <div>
          <h3 className={heading}>Test, analyse and fix until the mistake is gone.</h3>
          <ol className="mt-5 grid gap-5 sm:grid-cols-3">
            {steps.map((step, i) => (
              <li key={step.name} className="border-t-2 border-[#FF6B00] pt-3">
                <h4 className="text-lg font-extrabold text-[#F5F5F7]">{i + 1}. {step.name}</h4>
                <p className="mt-1 text-sm leading-relaxed text-[#A1A1A6]">{step.copy}</p>
              </li>
            ))}
          </ol>
          <dl className="mt-8 grid gap-x-8 gap-y-5 border-t border-white/10 pt-6 sm:grid-cols-2">
            {features.map(([name, copy]) => (
              <div key={name}>
                <dt className="text-sm font-bold">{name}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-[#A1A1A6]">{copy}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Enrol */}
        <div className="flex flex-col gap-4 rounded-2xl bg-[radial-gradient(ellipse_at_bottom,rgba(255,107,0,0.5),transparent_75%)] bg-[#1C1C1E] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h3 className="text-xl font-extrabold text-[#F5F5F7]">Start your NEET 2027 rehearsal today.</h3>
            <p className="mt-1 text-sm text-[#D1D1D6]">Your first Part Test is on Friday, 25 December 2026.</p>
          </div>
          {isEnrolled ? (
            <span className="inline-flex shrink-0 items-center justify-center gap-2 font-bold text-emerald-300"><CheckCircle2 size={18} /> Enrolled</span>
          ) : onEnroll && (
            <button type="button" onClick={onEnroll} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#FF6B00] px-7 py-3.5 text-base font-bold text-black transition-colors hover:bg-[#FF8A24] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              Enrol now <ArrowRight size={18} />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
