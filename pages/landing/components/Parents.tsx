import React from 'react';
import { CheckIcon } from '@heroicons/react/24/solid';
import { Reveal, SectionHeading, SECTION_SPACING } from '../motion';
import { useFeatures } from '../features';

const TOPICS = [{ name: 'Strong: Laws of motion', pct: 88 }, { name: 'Strong: Cell structure', pct: 81 }, { name: 'Needs work: Ray optics', pct: 42 }];

/** Parent reports. Shown only when the parentReports switch is on. */
const Parents: React.FC = () => {
  const { marking } = useFeatures();
  return (
    <section className={`${SECTION_SPACING} relative bg-canvas light:bg-paper`}>
      <div className="container mx-auto grid items-center gap-12 px-6 lg:grid-cols-2 lg:gap-20">
        <div>
          <SectionHeading align="left" eyebrow="For parents" title="Parents know how every test went" subtitle="After a test, each parent gets a short report they can read in a minute." className="!mb-8" />
          <ul className="space-y-4">
            {['Sent on WhatsApp, or as a PDF you can share', 'Score, rank and weak topics in plain words', 'Fewer “how is my child doing?” calls to your office'].map(point => (
              <li key={point} className="flex items-start gap-3 text-lg text-gray-300"><CheckIcon className="mt-1.5 h-5 w-5 shrink-0 text-atlas-primary" />{point}</li>
            ))}
          </ul>
        </div>
        <Reveal variant="right">
          <div className="mx-auto w-full max-w-[19rem]" role="img" aria-label="Sample parent report on a phone, with score, rank and topics">
            <div aria-hidden="true" className="rounded-[2.5rem] bg-gradient-to-b from-gray-700 to-gray-800 p-2.5 shadow-card-raised ring-1 ring-white/10 light:from-gray-600 light:to-gray-700 light:ring-gray-600">
              <div className="overflow-hidden rounded-[2rem] bg-atlas-dark light:bg-canvas-cool">
                <div className="flex items-center gap-3 bg-emerald-400/[0.14] px-5 pb-3.5 pt-6 light:bg-brand-pale">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-sm font-black text-gray-950">A</span>
                  <span className="text-sm font-bold text-white">Your School <span className="block text-xs font-normal text-gray-400">Test reports</span></span>
                </div>
                <div className="px-3.5 pb-9 pt-5">
                  <div className="rounded-2xl rounded-tl-md bg-atlas-raised p-4 ring-1 ring-inset ring-white/[0.07] light:bg-paper light:ring-gray-700">
                    <p className="text-sm leading-relaxed text-gray-300">Hello! Here is Ananya’s result for <b className="text-white">Weekly Test 6</b>.</p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {[['Score', marking ? '142 / 180' : '79%'], ['Rank in class', '4 of 42']].map(([k, v]) => (
                        <div key={k} className="rounded-xl bg-emerald-400/[0.1] px-3 py-2.5 light:bg-brand-pale"><p className="text-xs text-gray-400">{k}</p><p className="text-base font-bold text-white">{v}</p></div>
                      ))}
                    </div>
                    <div className="mt-4 space-y-2.5">
                      {TOPICS.map(({ name, pct }) => (
                        <div key={name}>
                          <div className="mb-1 flex justify-between text-xs text-gray-300"><span>{name}</span><span className="font-bold tabular-nums">{pct}%</span></div>
                          <div className="h-1.5 rounded-full bg-white/[0.08] light:bg-gray-800"><div className={`h-full rounded-full ${pct < 50 ? 'bg-amber-400' : 'bg-emerald-400'}`} style={{ width: `${pct}%` }} /></div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <p className="mt-4 text-center text-xs text-gray-500">Shown with sample data</p>
          </div>
        </Reveal>
      </div>
    </section>
  );
};

export default Parents;
