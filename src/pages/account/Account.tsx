import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '../../lib/supabase/client';
import { useAuth, type Profile } from '../../features/auth/AuthContext';
import { profileSchema, type ProfileValues } from '../../validations/auth';
import { Alert, Field, SubmitButton } from '../../features/auth/ui';
import { Link } from '../../router.jsx';
import { redirect } from '../../routes/navigation';
import { SendResetLink } from '../../features/auth/SendResetLink';

function ProfileForm({ profile, onSaved }: { profile: Profile; onSaved: () => Promise<void> }) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: profile.full_name ?? '', phone: profile.phone ?? '' },
  });
  const [message, setMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const submit = handleSubmit(async ({ fullName, phone }) => {
    if (!supabase) return;
    setMessage(null);
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName, phone: phone || null })
      .eq('id', profile.id)
      .select('id')
      .single();
    if (error) {
      setMessage({ kind: 'err', text: 'Your details could not be saved. Please try again.' });
      return;
    }
    await onSaved();
    setMessage({ kind: 'ok', text: 'Your details have been saved.' });
  });

  return (
    <form onSubmit={submit} noValidate>
      {message && <Alert kind={message.kind}>{message.text}</Alert>}
      <Field label="Full name" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
      <Field label="Mobile number" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} error={errors.phone?.message} {...register('phone')} />
      <SubmitButton busy={isSubmitting}>Save details</SubmitButton>
    </form>
  );
}

export default function Account() {
  const { user, profile, isStaff, isAdmin, refreshAccount, signOut } = useAuth();
  const [error, setError] = useState<string | null>(null);

  const leave = async () => {
    const failed = await signOut();
    if (failed) setError(failed);
    else redirect('/');
  };

  return (
    <div className="wrap auth">
      <div className="auth-card">
        <h1 className="serif">My account</h1>
        <p className="muted account-email">{user?.email}</p>
        {isStaff && <span className="role-tag">{isAdmin ? 'Administrator' : 'Staff'}</span>}
        {profile && !profile.is_active && <Alert kind="err">This account is currently disabled. Please contact support.</Alert>}
        {profile ? <ProfileForm profile={profile} onSaved={refreshAccount} /> : <Alert kind="err">Your profile was not found.</Alert>}
        {error && <Alert kind="err">{error}</Alert>}
        <div className="account-actions">
          <Link to="/account/orders" className="btn btn-outline btn-block">My orders</Link>
          <Link to="/account/addresses" className="btn btn-outline btn-block">My addresses</Link>
          {isStaff && <Link to="/admin" className="btn btn-outline btn-block">Admin Panel</Link>}
          {user?.email && <SendResetLink email={user.email} label="Change password" className="btn btn-outline btn-block" />}
          <button type="button" className="btn btn-outline btn-block" onClick={() => void leave()}>Sign out</button>
        </div>
      </div>
    </div>
  );
}
