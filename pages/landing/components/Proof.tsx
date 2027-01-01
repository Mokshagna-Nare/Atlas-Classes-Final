import React from 'react';
import { Reveal, SectionHeading, SECTION_SPACING } from '../motion';
import { useFeatures } from '../features';
import { cardStatic } from '../ui';

interface ProofData {
  numbers: { value: string; label: string }[];
  quotes: { text: string; name: string; role: string }[];
}

/** Only real numbers, and quotes from people who agreed to be named. Hidden from visitors while null. */
export const PROOF: ProofData | null = null;

const LAYOUT_SAMPLE: ProofData = {
  numbers: [{ value: '—', label: 'Schools (add your number)' }, { value: '—', label: 'Students (add your number)' }, { value: '—', label: 'Tests taken (add your number)' }],
  quotes: [1, 2].map(n => ({ text: 'A real quote from a principal, teacher or student goes here.', name: `Name ${n}`, role: 'Role, school' })),
};

const Proof: React.FC = () => {
  const { preview } = useFeatures();
  const data = PROOF ?? (preview ? LAYOUT_SAMPLE : null);
  if (!data) return null;
  return (
    <section className={`${SECTION_SPACING} relative bg-canvas light:bg-paper`}>
      <div className="container mx-auto px-6">
        <SectionHeading eyebrow="Schools’ words" title="What schools say about Atlas" className="!mb-10" />
        <dl className="mx-auto grid max-w-4xl gap-8 text-center sm:grid-cols-3">
          {data.numbers.map(({ value, label }) => (
            <div key={label} className="flex flex-col-reverse"><dt className="mt-1 text-gray-400">{label}</dt><dd className="text-4xl font-bold text-emerald-300 light:text-brand-deep">{value}</dd></div>
          ))}
        </dl>
        <div className="mx-auto mt-12 grid max-w-5xl gap-6 md:grid-cols-2">
          {data.quotes.map(({ text, name, role }, i) => (
            <Reveal key={name} delay={i * 90}>
              <figure className={`${cardStatic} h-full p-7`}>
                <blockquote className="text-lg leading-relaxed text-gray-200">“{text}”</blockquote>
                <figcaption className="mt-5 text-sm text-gray-400"><b className="block text-base text-white">{name}</b>{role}</figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Proof;
