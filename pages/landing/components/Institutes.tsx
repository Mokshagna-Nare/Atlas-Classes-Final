import React from 'react';
import { Aurora, Emblem, EmblemName, Tick } from '../emblems';
import { FEATURE_ART, FeatureArtName } from '../featureArt';
import { Reveal, SectionHeading, SECTION_SPACING } from '../motion';
import { Features, useFeatures } from '../features';
import { buttonPrimary, cardHover } from '../ui';

/** Cards with a `needs` switch stay hidden until that feature works (see features.ts). */
const FEATURES: { icon: EmblemName; art: FeatureArtName; title: string; text: string; points: string[]; needs?: keyof Features }[] = [
  { icon: 'build', art: 'tests', title: 'Tests made for you', text: 'Atlas creates each online test and assigns it to your classes with a start and end time.', points: ['Mixed by subject, chapter and difficulty', 'You can add your own offline tests to the calendar'] },
  { needs: 'weeklyPlans', icon: 'plan', art: 'plan', title: 'A weekly plan for every class', text: 'See what each class should cover this week and when it will be tested.', points: ['Chapters and tests side by side', 'Your teachers always know what’s next'] },
  { icon: 'focus', art: 'insight', title: 'Know who needs help', text: 'One page shows how every class is doing, and which topics are pulling marks down.', points: ['Weakest topics and subject accuracy', 'Top performers, most improved and needs attention'] },
  { icon: 'shield', art: 'trust', title: 'Exams you can trust', text: 'Tests run in full screen with the student’s login marked faintly across the page. Switching tabs or leaving is recorded.', points: ['Each result marked Clean or Flagged', 'Scored on our servers, not on the student’s device'] },
  { icon: 'paper', art: 'papers', title: 'Papers ready to print', text: 'Need a classroom test? We share finished question papers with your institute for you to download.', points: ['NEET, JEE Main and KCET question patterns', 'All your shared papers in one place'] },
  { needs: 'brandedPapers', icon: 'crest', art: 'logo', title: 'Papers with your logo', text: 'Every question paper carries your school’s name and logo, ready for your students.', points: ['On both PDF and Word papers', 'Looks like your own exam department made it'] },
  { needs: 'paperSets', icon: 'sets', art: 'sets', title: 'Sets A, B, C and D', text: 'The same paper in up to four sets, with the questions in a different order.', points: ['Neighbours can’t copy from each other', 'A separate answer key for each set'] },
  { needs: 'parentReports', icon: 'chat', art: 'parents', title: 'Reports for parents', text: 'Parents get their child’s score, rank and weak topics after each test.', points: ['By WhatsApp or as a PDF', 'Short enough to read in a minute'] },
  { icon: 'students', art: 'students', title: 'Students set up in minutes', text: 'Add students one at a time, or upload your whole list from Excel. Each one gets their own login.', points: ['Organised by class and roll number', 'Download any test’s class results as a CSV file'] },
];

/** Rows of three on wide screens; when the count doesn't divide evenly, the first cards go two to a row. */
const spanFor = (i: number, total: number) => {
  const wide = total % 3 === 2 ? 2 : total % 3 === 1 ? 4 : 0;
  return `${i < wide ? 'lg:col-span-3' : 'lg:col-span-2'} ${total % 2 && i === total - 1 ? 'md:col-span-2' : ''}`;
};

const Institutes: React.FC<{ onBookDemo: () => void }> = ({ onBookDemo }) => {
  const features = useFeatures();
  const cards = FEATURES.filter(({ needs }) => !needs || features[needs]);
  return (
  <section className={`${SECTION_SPACING} relative bg-canvas light:bg-paper`}>
    <Aurora />
    <div className="container relative mx-auto px-6">
      <SectionHeading eyebrow="For institutes" title="What your institute gets" subtitle="A complete test programme, and one dashboard to see how it’s going." />
      <div data-spotlight-group className="grid gap-5 md:grid-cols-2 lg:grid-cols-6 lg:gap-6">
        {cards.map(({ icon, art, title, text, points }, i) => (
          <Reveal key={title} delay={(i % 3) * 90} className={`h-full ${spanFor(i, cards.length)}`}>
            <article className={`${cardHover} flex h-full flex-col overflow-hidden`}>
              <div aria-hidden="true" className="relative h-52 overflow-hidden border-b border-white/[0.07] bg-[radial-gradient(75%_95%_at_50%_0%,rgba(16,185,129,0.34),rgba(6,78,59,0.16)_55%,transparent)] [mask-image:linear-gradient(#000_84%,transparent)] light:border-transparent light:bg-[radial-gradient(80%_100%_at_50%_0%,#bff0d8,#eafaf2_60%,transparent)]">
                {FEATURE_ART[art]()}
              </div>
              <div className="relative flex flex-1 flex-col px-6 pb-7 sm:px-7">
              <Emblem name={icon} className="-mt-9 h-[4.5rem] w-[4.5rem]" />
              <h3 className="mt-5 text-xl font-bold text-white">{title}</h3>
              <p className="mt-2 leading-relaxed text-gray-400">{text}</p>
              <ul className="mt-5 space-y-2.5 border-t border-white/[0.07] pt-5 light:border-gray-700">
                {points.map(point => (
                  <li key={point} className="flex items-start gap-2.5 text-[15px] text-gray-300"><Tick />{point}</li>
                ))}
              </ul>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
      <Reveal className="mt-12 text-center">
        <button type="button" onClick={onBookDemo} className={`${buttonPrimary} px-8 py-4 text-base`}>Book a Demo</button>
        <p className="mt-3 text-sm text-gray-500 light:text-gray-400">The pictures above show sample data.</p>
      </Reveal>
    </div>
  </section>
  );
};

export default Institutes;
