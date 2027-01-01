import React from 'react';
import { Tick } from '../emblems';
import { FEATURE_ART, FeatureArtName } from '../featureArt';
import { cardHover } from '../ui';

export interface Feature { art: FeatureArtName; title: string; text: string; points: string[] }

/** One feature: a small product picture, then what it does. */
const FeatureCard: React.FC<Feature> = ({ art, title, text, points }) => (
  <article className={`${cardHover} flex h-full flex-col overflow-hidden`}>
    <div aria-hidden="true" className="relative h-56 overflow-hidden border-b border-white/[0.07] bg-[radial-gradient(75%_95%_at_50%_0%,rgba(16,185,129,0.34),rgba(6,78,59,0.16)_55%,transparent)] [mask-image:linear-gradient(#000_92%,transparent)] light:border-transparent light:bg-[radial-gradient(80%_100%_at_50%_0%,#bff0d8,#eafaf2_60%,transparent)]">
      {FEATURE_ART[art]()}
    </div>
    <div className="relative flex flex-1 flex-col px-6 pb-7 pt-3 sm:px-7">
      <h3 className="text-xl font-bold text-white">{title}</h3>
      <p className="mt-2 leading-relaxed text-gray-400">{text}</p>
      <ul className="mt-5 space-y-2.5 border-t border-white/[0.07] pt-5 light:border-gray-700">
        {points.map(point => (
          <li key={point} className="flex items-start gap-2.5 text-[15px] text-gray-300"><Tick />{point}</li>
        ))}
      </ul>
    </div>
  </article>
);

export default FeatureCard;
