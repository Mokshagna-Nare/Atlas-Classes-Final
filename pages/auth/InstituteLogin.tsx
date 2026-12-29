import React from 'react';
import { ATLAS_LOGO, ILEARN_LOGO } from '../../components/brand';
import AuthScreen from '../../components/auth/AuthScreen';
import { PeopleTile, ChartTile, PapersTile } from '../../components/appIcons';

const InstituteLogin: React.FC = () => (
  <AuthScreen
    role="institute"
    portalLabel="Institute Console"
    title="Institute sign-in"
    subtitle="Manage your students, classes, and results."
    emailPlaceholder="institute@example.com"
    brand={
      <div className="flex items-center gap-4">
        <img src={ATLAS_LOGO} alt="Atlas Classes" className="h-12 w-auto object-contain" />
        <div className="h-10 w-px bg-white/10" />
        <img src={ILEARN_LOGO} alt="iLearn" className="w-32 h-auto object-contain" />
      </div>
    }
    headline={<>Your whole campus, <span className="bg-gradient-to-r from-emerald-300 to-atlas-primary bg-clip-text text-transparent">in one view.</span></>}
    features={[
      { icon: PeopleTile, title: 'Student roster', text: 'Enroll students one by one or import a whole class from Excel.' },
      { icon: ChartTile, title: 'Campus analytics', text: 'See how every class performs across tests.' },
      { icon: PapersTile, title: 'Papers & tests', text: 'Access question papers and the tests shared with you.' },
    ]}
  />
);

export default InstituteLogin;
