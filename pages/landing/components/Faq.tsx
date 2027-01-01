import React from 'react';
import { ChevronDownIcon } from '@heroicons/react/24/solid';
import { Reveal, SectionHeading, SECTION_SPACING } from '../motion';
import { cardStatic, focusRing } from '../ui';

const QUESTIONS = [
  { q: 'Do our teachers have to make the tests?', a: 'No. The Atlas team prepares the questions, builds each test and assigns it to your classes. Your teachers see the results.' },
  { q: 'What do we need to run a test?', a: 'A phone, tablet or computer with a browser and internet for each student. There is nothing to install. If you’d rather test on paper, we can share a printable question paper.' },
  { q: 'How do you discourage cheating?', a: 'Tests run in full screen where the device allows it, and the student’s login is marked faintly across the page. Switching tabs, leaving full screen and similar actions are recorded, and that result is marked as flagged for you.' },
  { q: 'What happens if the internet drops during a test?', a: 'Answers are kept on the student’s device, so they can carry on and submit once the connection is back.' },
  { q: 'How are tests scored?', a: 'The score is the percentage of questions answered correctly. Marks aren’t deducted for wrong answers.' },
  { q: 'Which classes are the programmes for?', a: 'The JEE, NEET and Complete Foundation programmes are for Grades 6 to 10. If you need tests for another class, ask us.' },
  { q: 'Can a student join without a school?', a: 'Tests are assigned through a school or institute. If yours isn’t with Atlas yet, send us a message and tell us its name.' },
  { q: 'How much does it cost?', a: 'It depends on how many students and classes you have. Book a demo and we’ll send you a quote.' },
];

const Faq: React.FC = () => (
  <section className={`${SECTION_SPACING} relative bg-canvas light:bg-paper`}>
    <div className="container mx-auto px-6">
      <SectionHeading eyebrow="FAQ" title="Questions schools ask us" className="!mb-10" />
      <Reveal className="mx-auto max-w-3xl space-y-3">
        {QUESTIONS.map(({ q, a }) => (
          <details key={q} className={`group ${cardStatic} !shadow-none`}>
            <summary className={`flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-4 text-base font-semibold text-white sm:px-6 [&::-webkit-details-marker]:hidden ${focusRing}`}>
              {q}
              <ChevronDownIcon className="h-5 w-5 shrink-0 text-atlas-primary transition-transform duration-300 group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="px-5 pb-5 leading-relaxed text-gray-400 sm:px-6">{a}</p>
          </details>
        ))}
      </Reveal>
    </div>
  </section>
);

export default Faq;
