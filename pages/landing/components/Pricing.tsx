import React from 'react';
import { Link } from 'react-router-dom';
import { Aurora, Emblem, Tick } from '../emblems';
import { Reveal, SectionHeading, SECTION_SPACING } from '../motion';
import { useFeatures } from '../features';
import { buttonPrimary, buttonSecondary, cardStatic } from '../ui';

/** Fill in when prices are decided, e.g. '₹499 per student a year'. Until then the card asks for a quote. */
const INSTITUTE_PRICE: string | null = null;

const List: React.FC<{ items: (string | false)[]; wide?: boolean }> = ({ items, wide }) => (
  <ul className={`grid gap-x-8 gap-y-3 ${wide ? 'sm:grid-cols-2' : ''}`}>
    {items.filter(Boolean).map(item => (
      <li key={item as string} className="flex items-start gap-2.5 text-gray-300"><Tick />{item}</li>
    ))}
  </ul>
);

const Pricing: React.FC<{ onGetQuote: () => void }> = ({ onGetQuote }) => {
  const f = useFeatures();
  return (
    <section className={`${SECTION_SPACING} relative bg-canvas-cool`}>
      <Aurora side="right" />
      <div className="container relative mx-auto px-6">
        <SectionHeading eyebrow="Pricing" title="Priced for the size of your school" subtitle="Tell us your classes and student numbers, and we’ll send you one clear quote." className="!mb-10" />
        <div className={`mx-auto grid gap-6 ${f.freePractice ? 'max-w-5xl lg:grid-cols-[1.6fr_1fr]' : 'max-w-4xl'}`}>
          <Reveal className="h-full">
            <article className={`${cardStatic} flex h-full flex-col p-6 sm:p-9`}>
              <div className="flex flex-col gap-5 border-b border-white/[0.07] pb-7 sm:flex-row sm:items-center sm:justify-between light:border-gray-700">
                <div className="flex items-center gap-4 sm:gap-5">
                  <Emblem name="school" className="h-16 w-16 sm:h-[4.5rem] sm:w-[4.5rem]" />
                  <div>
                    <h3 className="text-2xl font-bold text-white">Schools and institutes</h3>
                    <p className="mt-1 text-gray-400">{INSTITUTE_PRICE ?? 'Based on your number of students'}</p>
                  </div>
                </div>
                <button type="button" onClick={onGetQuote} className={`${buttonPrimary} shrink-0 px-7 py-3.5 text-base`}>Get a quote</button>
              </div>
              <div className="pt-7">
                <List wide items={[
                  'Online tests made and assigned by Atlas',
                  'A login for every student',
                  'Results, ranks and weak topics',
                  'Flags for tab switching and leaving full screen',
                  'Question papers to download and print',
                  'Class results as a CSV file',
                  f.weeklyPlans && 'A weekly plan for each class',
                  f.brandedPapers && 'Your logo on every paper',
                  f.paperSets && 'Paper Sets A, B, C and D',
                  f.parentReports && 'Reports for parents',
                ]} />
              </div>
            </article>
          </Reveal>
          {f.freePractice && (
            <Reveal delay={90} className="h-full">
              <article className={`${cardStatic} flex h-full flex-col p-6 sm:p-9`}>
                <Emblem name="students" className="mb-5 h-16 w-16" />
                <h3 className="text-2xl font-bold text-white">Students</h3>
                <p className="mt-1 text-gray-400">Free practice, no school needed</p>
                <div className="my-7"><List items={['Practice tests with a timer', 'See every correct answer', 'Your strong and weak topics']} /></div>
                <Link to="/signup/student" className={`${buttonSecondary} mt-auto px-7 py-3.5 text-base`}>Start practising free</Link>
              </article>
            </Reveal>
          )}
        </div>
      </div>
    </section>
  );
};

export default Pricing;
