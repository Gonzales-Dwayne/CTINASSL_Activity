import { useEffect, useState } from 'react';
import { useProfile } from '../context/ProfileContext';
import styles from './LoginPage.module.css';
import { getPasswordValidationError, PASSWORD_REQUIREMENTS } from '../utils/passwordValidation';

const LoginPage = ({ onNavigate }) => {
  const { profile, login, register, resendVerification } = useProfile();
  const [mode, setMode] = useState('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showResetHelp, setShowResetHelp] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [sessionNotice] = useState(() => {
    const notice = window.sessionStorage.getItem('clacklabs-session-notice') || '';
    window.sessionStorage.removeItem('clacklabs-session-notice');
    return notice;
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (profile?.role === 'admin') {
      onNavigate('#/admin');
    } else if (profile) {
      onNavigate('#/');
    }
  }, [profile, onNavigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmedEmail = email.trim();

    if (mode === 'create' && name.trim().length < 2) {
      setError('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    const passwordError = mode === 'create' ? getPasswordValidationError(password) : '';
    if (passwordError) {
      setError(passwordError);
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      const result = mode === 'create'
        ? await register({ name: name.trim(), email: trimmedEmail, password })
        : await login({ email: trimmedEmail, password });

      if (result.requiresVerification) {
        setSuccess('Check your email for a verification link before signing in.');
        setMode('signin');
        setPassword('');
        return;
      }

      setPassword('');
      onNavigate(result.role === 'admin' ? '#/admin' : '#/');
    } catch (authError) {
      setError(authError.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (profile) {
    return null;
  }

  return (
    <main className={styles.page}>
      <section className={styles.shell}>
        <div className={styles.brandPanel}>
          <button
            className={styles.brand}
            type="button"
            onClick={() => onNavigate('#/')}
            aria-label="ClackLabs home"
          >
            CL
          </button>
          <div className={styles.brandCopy}>
            <p className={styles.eyebrow}>ClackLabs account</p>
            <h1>Your setup, remembered.</h1>
            <p>
              Keep your orders, saved items, and preferred gear in one place.
              Sign in to pick up where you left off.
            </p>
          </div>
          <p className={styles.brandFooter}>Mechanical keyboards, carefully chosen.</p>
        </div>

        <div className={styles.formPanel}>
          <div className={styles.formInner}>
            <div className={styles.tabs} role="tablist" aria-label="Account mode">
              <button
                className={mode === 'signin' ? styles.tabActive : styles.tab}
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                onClick={() => {
                  setMode('signin');
                  setError('');
                  setSuccess('');
                  setShowResetHelp(false);
                }}
              >
                Sign in
              </button>
              <button
                className={mode === 'create' ? styles.tabActive : styles.tab}
                type="button"
                role="tab"
                aria-selected={mode === 'create'}
                onClick={() => {
                  setMode('create');
                  setError('');
                  setSuccess('');
                  setShowResetHelp(false);
                }}
              >
                Create account
              </button>
            </div>

            <form className={styles.form} onSubmit={handleSubmit}>
              <div className={styles.heading}>
                <h2>{mode === 'signin' ? 'Welcome back.' : 'Join ClackLabs.'}</h2>
                <p>
                  {mode === 'signin'
                    ? 'Sign in to continue to your account.'
                    : 'Create a profile to start saving your setup.'}
                </p>
              </div>

              {mode === 'create' ? (
                <label className={styles.field}>
                  <span>Name</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    autoComplete="name"
                    placeholder="Your name"
                  />
                </label>
              ) : null}

              <label className={styles.field}>
                <span>Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  placeholder="you@example.com"
                />
              </label>

              <label className={styles.field}>
                <span>Password</span>
                <span className={styles.passwordInputWrap}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    placeholder={mode === 'create' ? 'Create a strong password' : 'Password'}
                    minLength={mode === 'create' ? 8 : undefined}
                    maxLength={mode === 'create' ? 72 : undefined}
                  />
                  <button
                    className={styles.passwordToggle}
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((visible) => !visible)}
                  >
                    {showPassword ? (
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8" />
                        <path d="M9.9 5.2A10.8 10.8 0 0112 5c5.2 0 8.7 4.2 9.5 6-.3.7-1.2 2-2.7 3.5M6.2 6.2C3.9 7.6 2.8 9.6 2.5 11c.8 1.8 4.3 6 9.5 6 1 0 1.9-.2 2.8-.5" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </span>
              </label>

              {mode === 'create' ? <p className={styles.resetHelp}>{PASSWORD_REQUIREMENTS}</p> : null}

              {mode === 'signin' ? (
                <div className={styles.passwordHelp}>
                  <button
                    className={styles.forgotPassword}
                    type="button"
                    aria-expanded={showResetHelp}
                    onClick={() => {
                      setShowResetHelp((visible) => !visible);
                    }}
                  >
                    Forgot password?
                  </button>
                  {showResetHelp ? (
                    <p className={styles.resetHelp} role="note">
                      Password recovery is not available in this school project. Please contact the administrator directly. This is a project limitation.
                    </p>
                  ) : null}
                </div>
              ) : null}

              {error ? (
                <p className={styles.error} role="alert">
                  {error}
                </p>
              ) : null}
              {success ? <p className={styles.success} role="status">{success}</p> : null}
              {sessionNotice ? <p className={styles.resetHelp} role="status">{sessionNotice}</p> : null}
              {mode === 'signin' && /verify your email/i.test(error) ? (
                <button className={styles.forgotPassword} type="button" onClick={async () => {
                  setError('');
                  try {
                    const result = await resendVerification(email.trim());
                    setSuccess(result.message);
                  } catch (resendError) {
                    setError(resendError.message);
                  }
                }}>
                  Resend verification email
                </button>
              ) : null}

              <button
                className={styles.primaryButton}
                type="submit"
                disabled={submitting}
              >
                {submitting
                  ? mode === 'signin'
                    ? 'Signing in...'
                    : 'Creating account...'
                  : mode === 'signin'
                    ? 'Sign in'
                    : 'Create profile'}
              </button>
            </form>

            <p className={styles.note}>
              Passwords are verified against the ClackLabs MongoDB account store.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
};

export default LoginPage;
