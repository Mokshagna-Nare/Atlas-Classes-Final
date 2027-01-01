import React from 'react';
import { Reveal, SectionHeading, SECTION_SPACING } from '../motion';
import { Features, useFeatures } from '../features';

const steps = (f: Features) => [
  f.weeklyPlans
    ? { title: 'We share your weekly plan', text: 'You tell us your classes and subjects. We set up your students’ logins and plan what each class covers and when it’s tested.', who: 'You and Atlas' }
    : { title: 'We agree the plan', text: 'You tell us your classes, subjects and test dates. We set up your institute and your students’ logins.', who: 'You and Atlas' },
  { title: 'We prepare the test', text: 'Our team builds each test from a bank of 4,700+ questions and assigns it to the right classes.', who: 'Atlas' },
  { title: 'Your students take it', text: 'They log in and write the test online, inside the time window set for their class.', who: 'Your students' },
  { title: 'You see the results', text: `Scores, ranks and weak topics are in your dashboard as soon as students submit.${f.parentReports ? ' Parents get a short report too.' : ''}`, who: f.parentReports ? 'You and parents' : 'You' },
];

const HowItWorks: React.FC = () => {
  const STEPS = steps(useFeatures());
  return (
  <section className={`${SECTION_SPACING} relative bg-canvas-cool light:bg-canvas-cool`}>
    <div className="container mx-auto px-6">
      <SectionHeading eyebrow="How it works" title="Four steps, and we do the heavy ones" subtitle="No software to install and no papers for your teachers to set." />
      <ol className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map(({ title, text, who }, i) => (
          <Reveal as="li" key={title} delay={i * 90} className="relative">
            {i < STEPS.length - 1 && <span aria-hidden="true" className="absolute left-14 right-0 top-5 hidden h-px bg-gradient-to-r from-emerald-400/40 to-emerald-400/5 lg:block light:from-brand-line light:to-brand-line/40" />}
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-b from-emerald-400 to-emerald-500 text-base font-black text-gray-950 shadow-[0_0_20px_-4px_rgba(16,185,129,0.8)] light:from-atlas-primary light:to-atlas-primary light:text-on-accent light:shadow-none">{i + 1}</span>
            <h3 className="mt-5 text-xl font-bold text-white">{title}</h3>
            <p className="mt-2 leading-relaxed text-gray-400">{text}</p>
            <p className="mt-3 text-sm font-semibold text-emerald-300 light:text-brand-deep">{who}</p>
          </Reveal>
        ))}
      </ol>
    </div>
  </section>
  );
};

export default HowItWorks;
