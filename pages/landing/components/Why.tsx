import React from 'react';
import { Reveal, SectionHeading, SECTION_SPACING } from '../motion';

const REASONS = [
  { title: 'Nothing to build', text: 'No test software, question bank or exam team to pay for. You bring the students, we bring the programme.' },
  { title: 'Close to home', text: 'Students start early for JEE and NEET at their own school, without moving to a big city.' },
  { title: 'A stronger school', text: 'Offer parents a competitive-exam foundation alongside your regular teaching.' },
];

const Why: React.FC = () => (
  <section className={`${SECTION_SPACING} relative bg-canvas light:bg-paper`}>
    <div className="container mx-auto px-6">
      <SectionHeading eyebrow="Why Atlas" title="Why schools work with us" className="!mb-12" />
      <div className="grid gap-10 md:grid-cols-3 md:gap-0 md:divide-x md:divide-white/10 light:md:divide-gray-700">
        {REASONS.map(({ title, text }, i) => (
          <Reveal key={title} delay={i * 90} className="md:px-8 md:first:pl-0 md:last:pr-0">
            <h3 className="text-2xl font-bold tracking-tight text-white">{title}</h3>
            <p className="mt-3 leading-relaxed text-gray-400">{text}</p>
          </Reveal>
        ))}
      </div>
    </div>
  </section>
);

export default Why;
