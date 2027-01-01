import React from 'react';
import { Aurora, Emblem, EmblemName } from '../emblems';
import { Reveal, SectionHeading, SECTION_SPACING } from '../motion';

const REASONS: { icon: EmblemName; title: string; text: string }[] = [
  { icon: 'ready', title: 'Nothing to build', text: 'No test software, question bank or exam team to pay for. You bring the students, we bring the programme.' },
  { icon: 'home', title: 'Close to home', text: 'Students start early for JEE and NEET at their own school, without moving to a big city.' },
  { icon: 'school', title: 'A stronger school', text: 'Offer parents a competitive-exam foundation alongside your regular teaching.' },
];

const Why: React.FC = () => (
  <section className={`${SECTION_SPACING} relative bg-canvas light:bg-paper`}>
    <Aurora side="left" />
    <div className="container relative mx-auto px-6">
      <SectionHeading eyebrow="Why Atlas" title="Why schools work with us" className="!mb-12" />
      <div className="grid gap-10 md:grid-cols-3 md:gap-0 md:divide-x md:divide-white/10 light:md:divide-gray-700">
        {REASONS.map(({ icon, title, text }, i) => (
          <Reveal key={title} delay={i * 90} className="md:px-8 md:first:pl-0 md:last:pr-0">
            <Emblem name={icon} className="h-20 w-20" />
            <h3 className="mt-6 text-2xl font-bold tracking-tight text-white">{title}</h3>
            <p className="mt-3 leading-relaxed text-gray-400">{text}</p>
          </Reveal>
        ))}
      </div>
    </div>
  </section>
);

export default Why;
