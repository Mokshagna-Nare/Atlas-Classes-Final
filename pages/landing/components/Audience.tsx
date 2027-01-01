import React from 'react';
import { Aurora } from '../emblems';
import { Reveal, SectionHeading, SECTION_SPACING } from '../motion';
import Institutes from './Institutes';
import PillSwitch from './PillSwitch';
import Students from './Students';

export type AudienceName = 'institutes' | 'students';
const OPTIONS: { value: AudienceName; label: string }[] = [{ value: 'institutes', label: 'For Institutes' }, { value: 'students', label: 'For Students' }];

interface Props { value: AudienceName; onChange: (value: AudienceName) => void; goTo: (section: string) => void }

/** What institutes and students get, in one section with a switch. Both panels stay in the page for search engines. */
const Audience: React.FC<Props> = ({ value, onChange, goTo }) => {
  const panel = (name: AudienceName, intro: string, content: React.ReactNode) => (
    <div role="tabpanel" id={`audience-${name}`} aria-labelledby={`audience-tab-${name}`} hidden={value !== name} className="animate-fade-in">
      <p className="mx-auto mb-10 mt-6 max-w-2xl text-center text-lg leading-relaxed text-gray-400">{intro}</p>
      {content}
    </div>
  );
  return (
    <section className={`${SECTION_SPACING} relative bg-canvas light:bg-paper`}>
      <Aurora />
      <div className="container relative mx-auto px-6">
        <SectionHeading eyebrow="Who it’s for" title="Made for institutes and students" className="!mb-10" />
        <Reveal>
          <PillSwitch label="Show features for" options={OPTIONS} value={value} onChange={onChange} panelId="audience" size="lg" className="mx-auto max-w-md" />
        </Reveal>
        {panel('institutes', 'A complete test programme, and one dashboard to see how it’s going.', <Institutes onBookDemo={() => goTo('contact')} />)}
        {panel('students', 'Practice that shows you what to fix. Your school or institute gives you a login.', <Students onTrySample={() => goTo('sample')} onPredict={() => goTo('predictor')} />)}
      </div>
    </section>
  );
};

export default Audience;
