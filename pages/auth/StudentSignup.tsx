import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AuthScreen from '../../components/auth/AuthScreen';
import AuthField, { AuthError, AuthSubmit } from '../../components/auth/AuthField';
import { useAuth } from '../../contexts/AuthContext';
import { ChartPieIcon, ClipboardCheckIcon, DocumentTextIcon, EnvelopeIcon, IdentificationIcon, KeyIcon } from '../../components/icons';

const SignupPanel: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const auth = useAuth();
  const navigate = useNavigate();
  const { search } = useLocation();
  // Arriving from a test link: go back to that test afterwards (only test links are accepted).
  const next = new URLSearchParams(search).get('next');
  const returnTo = next && /^\/test\/[\w-]+$/.test(next) ? next : '/dashboard/student';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth || busy) return;
    if (password.length < 8) return setError('Use at least 8 characters for your password.');
    if (password !== confirm) return setError('The two passwords don’t match.');
    setError('');
    setBusy(true);
    try {
      await auth.signup({ name: name.trim(), email: email.trim(), password, role: 'student' });
    } catch (err: any) {
      setError(/network error|failed to fetch/i.test(err?.message) ? 'We couldn’t reach the server. Check your connection and try again.' : err?.message || 'We couldn’t create your account. Please try again.');
      setBusy(false);
      return;
    }
    try {
      await auth.login({ email: email.trim(), password }, 'student');
      navigate(returnTo, { replace: true });
    } catch {
      navigate(`/login/student${search}`, { replace: true }); // the account exists; they can sign in
    }
  };

  return (
    <>
      <h2 className="text-2xl font-black tracking-tight sm:text-3xl">Create your account</h2>
      <p className="mt-2 text-sm text-gray-500">For students preparing on their own. If your institute uses Atlas, sign in with the details they gave you.</p>
      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <AuthField label="Full name" icon={IdentificationIcon} value={name} onChange={setName} autoComplete="name" placeholder="As it should appear on your results" required minLength={2} maxLength={120} autoFocus />
        <AuthField label="Email address" icon={EnvelopeIcon} type="email" value={email} onChange={setEmail} autoComplete="username" placeholder="you@example.com" required maxLength={200} />
        <AuthField label="Password" icon={KeyIcon} type="password" value={password} onChange={setPassword} autoComplete="new-password" placeholder="Choose a password" required hint="At least 8 characters." />
        <AuthField label="Confirm password" icon={KeyIcon} type="password" value={confirm} onChange={setConfirm} autoComplete="new-password" placeholder="Type it again" required />
        {error && <AuthError key={error}>{error}</AuthError>}
        <AuthSubmit busy={busy} busyLabel="Creating your account…">Create account</AuthSubmit>
      </form>
    </>
  );
};

const StudentSignup: React.FC = () => (
  <AuthScreen
    role="student"
    portalLabel="Student Portal"
    title=""
    subtitle=""
    emailPlaceholder=""
    showTabs={false}
    altLink={{ text: 'Already have an account?', label: 'Sign in', to: '/login/student' }}
    headline={<>Practise like it’s <span className="bg-gradient-to-r from-emerald-300 to-atlas-primary bg-clip-text text-transparent">the real exam.</span></>}
    features={[
      { icon: ClipboardCheckIcon, title: 'Take mock tests', text: 'Open any Atlas test link while signed in and your result is saved here.' },
      { icon: DocumentTextIcon, title: 'Review every answer', text: 'See what you got right and wrong, question by question.' },
      { icon: ChartPieIcon, title: 'Watch yourself improve', text: 'Your scores by subject, topic and difficulty, test after test.' },
    ]}
    panel={<SignupPanel />}
  />
);

export default StudentSignup;
