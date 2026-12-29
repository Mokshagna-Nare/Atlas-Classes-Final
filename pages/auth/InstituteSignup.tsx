import React, { useState } from 'react';
import AuthScreen from '../../components/auth/AuthScreen';
import AuthField, { AuthError, AuthSubmit } from '../../components/auth/AuthField';
import { sendEnquiry } from '../../services/enquiries';
import { CheckCircleIcon } from '../../components/appIcons';
import { InstituteGlyph, NameTagGlyph, PhoneGlyph, MailGlyph, AddUserTile, LaptopTile, TargetTile } from '../../components/appIcons';

// Institute logins are created by the Atlas team, so this page asks for one instead of making one.
const RequestPanel: React.FC = () => {
  const [institute, setInstitute] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await sendEnquiry({ source: 'institute', institute_name: institute, name, phone, email, message: '', website });
      setSent(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div role="status" className="py-6 text-center">
        <CheckCircleIcon className="mx-auto h-14 w-14 text-atlas-primary" />
        <h2 className="mt-5 text-2xl font-black tracking-tight">Request sent</h2>
        <p className="mt-2 text-sm text-gray-400">Thank you, {name.trim()}. The Atlas team will contact you to set up the login for {institute.trim()}.</p>
      </div>
    );
  }

  return (
    <>
      <h2 className="text-2xl font-black tracking-tight sm:text-3xl">Bring Atlas to your institute</h2>
      <p className="mt-2 text-sm text-gray-500">Tell us who you are. Our team will contact you and create your institute’s login.</p>
      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <AuthField label="Institute name" icon={InstituteGlyph} value={institute} onChange={setInstitute} autoComplete="organization" placeholder="Your school, college or coaching centre" required maxLength={160} autoFocus />
        <AuthField label="Your name" icon={NameTagGlyph} value={name} onChange={setName} autoComplete="name" placeholder="Who should we ask for?" required maxLength={120} />
        <AuthField label="Phone" icon={PhoneGlyph} type="tel" inputMode="tel" value={phone} onChange={setPhone} autoComplete="tel" placeholder="+91 98765 43210" required maxLength={30} />
        <AuthField label="Email address" icon={MailGlyph} type="email" value={email} onChange={setEmail} autoComplete="email" placeholder="you@example.com" required maxLength={200} />
        <input type="text" name="website" value={website} onChange={e => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px opacity-0" />
        {error && <AuthError key={error}>{error}</AuthError>}
        <AuthSubmit busy={busy} busyLabel="Sending…">Request access</AuthSubmit>
      </form>
    </>
  );
};

const InstituteSignup: React.FC = () => (
  <AuthScreen
    role="institute"
    portalLabel="Institute Portal"
    title=""
    subtitle=""
    emailPlaceholder=""
    showTabs={false}
    altLink={{ text: 'Already have a login?', label: 'Sign in', to: '/login/institute' }}
    headline={<>Your whole institute, <span className="bg-gradient-to-r from-emerald-300 to-atlas-primary bg-clip-text text-transparent">on one platform.</span></>}
    features={[
      { icon: AddUserTile, title: 'Manage your students', text: 'Classes, roll numbers and logins in one place.' },
      { icon: LaptopTile, title: 'Run online tests', text: 'Tests assigned class by class and taken in the browser.' },
      { icon: TargetTile, title: 'See who needs help', text: 'Results by student, subject and topic.' },
    ]}
    panel={<RequestPanel />}
  />
);

export default InstituteSignup;
