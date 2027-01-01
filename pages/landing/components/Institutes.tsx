import React from 'react';
import { ArrowTrendingUpIcon, ClipboardDocumentCheckIcon, DocumentArrowDownIcon, ShieldCheckIcon, UserGroupIcon } from '@heroicons/react/24/outline';
import { CheckIcon } from '@heroicons/react/24/solid';
import { GlowIcon } from '../../../components/GlowTile';
import { Reveal, SectionHeading, SECTION_SPACING } from '../motion';
import { buttonPrimary, cardHover } from '../ui';

/** Everything here is live in the institute dashboard today. Add a promise only once the feature works. */
const FEATURES = [
  { icon: ClipboardDocumentCheckIcon, title: 'Tests made for you', text: 'Atlas creates each online test and assigns it to your classes with a start and end time.', points: ['Mixed by subject, chapter and difficulty', 'You can add your own offline tests to the calendar'] },
  { icon: ArrowTrendingUpIcon, title: 'Know who needs help', text: 'One page shows how every class is doing, and which topics are pulling marks down.', points: ['Weakest topics and subject accuracy', 'Top performers, most improved and needs attention'] },
  { icon: ShieldCheckIcon, title: 'Exams you can trust', text: 'Tests run in full screen with the student’s login marked faintly across the page. Switching tabs or leaving is recorded.', points: ['Each result marked Clean or Flagged', 'Scored on our servers, not on the student’s device'] },
  { icon: DocumentArrowDownIcon, title: 'Papers ready to print', text: 'Need a classroom test? We share finished question papers with your institute for you to download.', points: ['NEET, JEE Main and KCET question patterns', 'All your shared papers in one place'] },
  { icon: UserGroupIcon, title: 'Students set up in minutes', text: 'Add students one at a time, or upload your whole list from Excel. Each one gets their own login.', points: ['Organised by class and roll number', 'Download any test’s class results as a CSV file'] },
];

const Institutes: React.FC<{ onBookDemo: () => void }> = ({ onBookDemo }) => (
  <section className={`${SECTION_SPACING} relative bg-canvas light:bg-paper`}>
    <div className="container mx-auto px-6">
      <SectionHeading eyebrow="For institutes" title="What your institute gets" subtitle="A complete test programme, and one dashboard to see how it’s going." />
      <div data-spotlight-group className="grid gap-5 md:grid-cols-2 lg:grid-cols-6 lg:gap-6">
        {FEATURES.map(({ icon, title, text, points }, i) => (
          <Reveal key={title} delay={(i % 3) * 90} className={`h-full ${i < 2 ? 'lg:col-span-3' : 'lg:col-span-2'} ${i === 4 ? 'md:col-span-2 lg:col-span-2' : ''}`}>
            <article className={`${cardHover} flex h-full flex-col p-6 sm:p-7`}>
              <GlowIcon icon={icon} />
              <h3 className="mt-5 text-xl font-bold text-white">{title}</h3>
              <p className="mt-2 leading-relaxed text-gray-400">{text}</p>
              <ul className="mt-5 space-y-2.5 border-t border-white/[0.07] pt-5 light:border-gray-700">
                {points.map(point => (
                  <li key={point} className="flex items-start gap-2.5 text-[15px] text-gray-300"><CheckIcon className="mt-1 h-4 w-4 shrink-0 text-atlas-primary" />{point}</li>
                ))}
              </ul>
            </article>
          </Reveal>
        ))}
      </div>
      <Reveal className="mt-12 text-center">
        <button type="button" onClick={onBookDemo} className={`${buttonPrimary} px-8 py-4 text-base`}>Book a Demo</button>
        <p className="mt-3 text-sm text-gray-500 light:text-gray-400">We’ll show you the dashboard with sample results.</p>
      </Reveal>
    </div>
  </section>
);

export default Institutes;
