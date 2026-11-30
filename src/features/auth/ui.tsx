import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { useAuth } from './AuthContext';

export function AuthLayout({ title, intro, children, footer }: { title: string; intro?: string; children: ReactNode; footer?: ReactNode }) {
  const { configured } = useAuth();
  return (
    <div className="wrap auth">
      <div className="auth-card">
        <h1 className="serif">{title}</h1>
        {intro && <p className="muted">{intro}</p>}
        {!configured && <Alert kind="err">Sign-in is not configured on this site yet.</Alert>}
        {children}
        {footer && <div className="auth-foot">{footer}</div>}
      </div>
    </div>
  );
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string };

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field({ label, error, hint, type = 'text', ...rest }, ref) {
  const id = useId();
  const [show, setShow] = useState(false);
  const password = type === 'password';
  return (
    <div className={`field ${error ? 'invalid' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="field-box">
        <input
          id={id} ref={ref} type={password && show ? 'text' : type}
          aria-invalid={Boolean(error)} aria-describedby={error || hint ? `${id}-msg` : undefined} {...rest}
        />
        {password && (
          <button type="button" className="field-toggle" onClick={() => setShow(!show)} aria-pressed={show}>
            {show ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
      {(error || hint) && <p id={`${id}-msg`} className="field-msg">{error ?? hint}</p>}
    </div>
  );
});

export function Alert({ kind, children }: { kind: 'ok' | 'err'; children: ReactNode }) {
  return <p className={`alert alert-${kind}`} role={kind === 'err' ? 'alert' : 'status'}>{children}</p>;
}

export function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  const { configured } = useAuth();
  return (
    <button type="submit" className="btn btn-primary btn-block" disabled={busy || !configured}>
      {busy ? 'Please wait…' : children}
    </button>
  );
}

export function StatusPage({ title, text, busy, children }: { title: string; text?: string; busy?: boolean; children?: ReactNode }) {
  return (
    <div className="wrap auth" aria-busy={busy}>
      <div className="auth-card auth-status">
        {busy && <span className="spinner" aria-hidden="true" />}
        <h1 className="serif">{title}</h1>
        {text && <p className="muted">{text}</p>}
        {children}
      </div>
    </div>
  );
}
