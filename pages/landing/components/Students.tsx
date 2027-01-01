import React from 'react';
import { Link } from 'react-router-dom';
import { Reveal } from '../motion';
import { useFeatures } from '../features';
import { buttonPrimary, buttonSecondary } from '../ui';
import FeatureCard, { Feature } from './FeatureCard';

const ITEMS: Feature[] = [
  { art: 'examScreen', title: 'Practise like the real exam', text: 'Tests look and work like a computer-based exam, so the real one feels familiar.', points: ['A countdown timer and a question palette', 'Mark a question for review and come back to it'] },
  { art: 'answerReview', title: 'See every answer', text: 'After a test, go through it question by question and learn from each mistake.', points: ['What you chose and what was correct', 'Open your past results at any time'] },
  { art: 'topics', title: 'Know what to study next', text: 'Your results show what you’re good at and what needs more work.', points: ['Strongest and weakest topics', 'Your score trend and your rank in each test'] },
  { art: 'devices', title: 'Use any device', text: 'Take tests on a phone, tablet or computer. There is nothing to install.', points: ['Your tests, results and progress in one place', 'If the internet drops, your answers stay on your device'] },
];

const Students: React.FC<{ onTrySample: () => void; onPredict: () => void }> = ({ onTrySample, onPredict }) => {
  const { freePractice, predictor } = useFeatures();
  return (
    <>
      <div data-spotlight-group className="grid gap-5 md:grid-cols-2 lg:gap-6">
        {ITEMS.map((item, i) => (
          <Reveal key={item.title} delay={(i % 2) * 90} className="h-full"><FeatureCard {...item} /></Reveal>
        ))}
      </div>
      <Reveal className="mt-12 text-center">
        <div className="flex flex-wrap justify-center gap-3">
          {freePractice
            ? <Link to="/signup/student" className={`${buttonPrimary} px-8 py-4 text-base`}>Start practising free</Link>
            : <button type="button" onClick={onTrySample} className={`${buttonPrimary} px-8 py-4 text-base`}>Try a Sample Test</button>}
          {predictor && <button type="button" onClick={onPredict} className={`${buttonSecondary} px-8 py-4 text-base`}>Predict Your Rank</button>}
        </div>
        <p className="mt-3 text-sm text-gray-500 light:text-gray-400">The pictures above show sample data.</p>
      </Reveal>
    </>
  );
};

export default Students;
