import { useEffect, useState } from 'react';
import { useProfile } from '../context/ProfileContext';
import styles from './LoginPage.module.css';

export default function VerifyEmailPage({ token, onNavigate }) {
  const { verifyEmail } = useProfile();
  const [message, setMessage] = useState('Verifying your email…');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    verifyEmail(token)
      .then(() => { if (active) setMessage('Your email is verified. You can sign in now.'); })
      .catch((error) => {
        if (active) {
          setFailed(true);
          setMessage(error.message);
        }
      });
    return () => { active = false; };
  }, [token, verifyEmail]);

  return (
    <main className={styles.page}>
      <section className={styles.shell}>
        <div className={styles.formPanel}>
          <div className={styles.formInner}>
            <p className={styles.eyebrow}>ClackLabs account</p>
            <h1>{failed ? 'Link unavailable.' : 'Email verification'}</h1>
            <p className={failed ? styles.error : styles.success} role="status">{message}</p>
            <button className={styles.primaryButton} type="button" onClick={() => onNavigate('#/login')}>
              Go to sign in
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
