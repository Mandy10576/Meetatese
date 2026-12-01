import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../features/auth/AuthContext';
import { Alert } from '../../features/auth/ui';
import { AddressForm } from '../../features/addresses/AddressForm';
import { deleteAddress, listAddresses, saveAddress, setDefaultAddress, type Address } from '../../features/addresses/api';
import type { AddressValues } from '../../validations/address';
import { Link } from '../../router.jsx';

/** `'new'` for a new address, an address for editing, null for the list. */
type Editing = Address | 'new' | null;

export default function Addresses() {
  const { user, profile } = useAuth();
  const userId = user?.id ?? '';
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setAddresses(await listAddresses(userId));
    } catch {
      setMessage({ kind: 'err', text: 'Your addresses could not be loaded. Please try again.' });
    }
  }, [userId]);

  useEffect(() => {
    if (userId) void load();
  }, [userId, load]);

  const open = (next: Editing) => {
    setMessage(null);
    setConfirming(null);
    setEditing(next);
    window.scrollTo({ top: 0 });
  };

  const save = async (values: AddressValues) => {
    await saveAddress(userId, values, editing && editing !== 'new' ? editing.id : undefined);
    await load();
    open(null);
    setMessage({ kind: 'ok', text: 'Address saved.' });
  };

  const run = async (action: () => Promise<void>, done: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ kind: 'ok', text: done });
    } catch {
      setMessage({ kind: 'err', text: 'That did not work. Please try again.' });
    }
    await load();
    setConfirming(null);
    setBusy(false);
  };

  const remove = (address: Address) =>
    run(async () => {
      await deleteAddress(userId, address.id);
      // Keep a default as long as any address remains.
      const next = addresses?.find((a) => a.id !== address.id);
      if (address.is_default && next) await setDefaultAddress(userId, next.id);
    }, 'Address deleted.');

  return (
    <div className="wrap auth">
      <div className="auth-card">
        <h1 className="serif">My addresses</h1>

        {editing ? (
          <AddressForm
            key={editing === 'new' ? 'new' : editing.id}
            address={editing === 'new' ? undefined : editing}
            mustBeDefault={editing === 'new' ? addresses?.length === 0 : editing.is_default}
            defaultName={profile?.full_name ?? ''}
            defaultPhone={profile?.phone ?? ''}
            onSave={save}
            onCancel={() => open(null)}
          />
        ) : (
          <>
            {message && <Alert kind={message.kind}>{message.text}</Alert>}
            {addresses === null ? (
              message?.kind === 'err'
                ? <button type="button" className="btn btn-outline" onClick={() => { setMessage(null); void load(); }}>Try again</button>
                : <span className="spinner address-spinner" role="status" aria-label="Loading addresses" />
            ) : (
              <>
                {addresses.length === 0 && <p className="muted">You have not saved an address yet.</p>}
                <ul className="address-list">
                  {addresses.map((a) => (
                    <li key={a.id} className={`address ${a.is_default ? 'is-default' : ''}`}>
                      {a.is_default && <span className="role-tag">Default</span>}
                      <p><strong>{a.full_name}</strong></p>
                      <p>{[a.line1, a.line2, a.landmark].filter(Boolean).join(', ')}</p>
                      <p>{a.city}, {a.state} {a.pincode}</p>
                      <p className="muted">+91 {a.phone}</p>
                      {confirming === a.id ? (
                        <div className="address-actions">
                          <span>Delete this address?</span>
                          <button type="button" className="link-btn danger" disabled={busy} onClick={() => void remove(a)}>Yes, delete</button>
                          <button type="button" className="link-btn" disabled={busy} onClick={() => setConfirming(null)}>Keep it</button>
                        </div>
                      ) : (
                        <div className="address-actions">
                          <button type="button" className="link-btn" disabled={busy} onClick={() => open(a)}>Edit</button>
                          <button type="button" className="link-btn" disabled={busy} onClick={() => setConfirming(a.id)}>Delete</button>
                          {!a.is_default && (
                            <button type="button" className="link-btn" disabled={busy} onClick={() => void run(() => setDefaultAddress(userId, a.id), 'Default address updated.')}>Set as default</button>
                          )}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                <button type="button" className="btn btn-primary btn-block" onClick={() => open('new')}>Add new address</button>
              </>
            )}
          </>
        )}
        <div className="auth-foot"><p><Link to="/account">Back to my account</Link></p></div>
      </div>
    </div>
  );
}
