import React from 'react';
import { ChartBarIcon, ClipboardDocumentListIcon, ClockIcon, DevicePhoneMobileIcon } from '@heroicons/react/24/outline';
import { GlowIcon } from '../../../components/GlowTile';
import { Link } from 'react-router-dom';
import { Reveal, SectionHeading, SECTION_SPACING } from '../motion';
import { useFeatures } from '../features';
import { buttonPrimary } from '../ui';

const ITEMS = [
  { icon: ClockIcon, title: 'Practise like the real exam', text: 'A countdown timer, a question palette and “mark for review”, so computer-based exams feel familiar.' },
  { icon: ClipboardDocumentListIcon, title: 'See every answer', text: 'After a test, go through it question by question: what you chose and what was correct.' },
  { icon: ChartBarIcon, title: 'Know what to study next', text: 'Your strongest and weakest topics, your score trend and your rank in each test.' },
  { icon: DevicePhoneMobileIcon, title: 'Use any device', text: 'Take tests on a phone, tablet or computer. If the internet drops, your answers stay on your device.' },
];

const Students: React.FC = () => {
  const { freePractice } = useFeatures();
  return (
  <section className={`${SECTION_SPACING} relative bg-canvas light:bg-paper`}>
    <div className="container mx-auto grid gap-x-16 gap-y-4 px-6 lg:grid-cols-[1fr_1.5fr]">
      <div className="lg:sticky lg:top-32 lg:self-start">
        <SectionHeading align="left" eyebrow="For students" title="Practice that shows you what to fix" subtitle="Your school or institute gives you a login. Your tests, results and progress are all in one place." className="!mb-8" />
        {freePractice && (
          <div className="mb-8">
            <p className="text-gray-300">Not with a school yet? You can still take practice tests.</p>
            <Link to="/signup/student" className={`${buttonPrimary} mt-4 px-7 py-3.5 text-base`}>Start practising free</Link>
          </div>
        )}
      </div>
      <ul className="grid gap-x-10 gap-y-9 sm:grid-cols-2">
        {ITEMS.map(({ icon, title, text }, i) => (
          <Reveal as="li" key={title} delay={(i % 2) * 90}>
            <GlowIcon icon={icon} />
            <h3 className="mt-4 text-lg font-bold text-white">{title}</h3>
            <p className="mt-1.5 leading-relaxed text-gray-400">{text}</p>
          </Reveal>
        ))}
      </ul>
    </div>
  </section>
  );
};

export default Students;
