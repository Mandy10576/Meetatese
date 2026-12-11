import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { saveSettings } from '../../features/admin/api';
import { Loading, Notice, useAction } from '../../components/admin/common';
import { Field } from '../../features/auth/ui';
import { useAuth } from '../../features/auth/AuthContext';
import { SETTINGS_KEY, fetchSettings, type StoreSettings } from '../../features/settings/useSettings';
import { settingsSchema, type SettingsValues } from '../../validations/shop';

function SettingsForm({ current }: { current: StoreSettings }) {
  const action = useAction();
  const queries = useQueryClient();
  const { register, handleSubmit, formState: { errors } } = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: { freeShippingThreshold: current.freeShippingThreshold, shippingFee: current.shippingFee, codEnabled: current.codEnabled, onlineEnabled: current.onlineEnabled },
  });
  return (
    <form className="panel form" noValidate onSubmit={handleSubmit(async (v) => { if (await action.run(() => saveSettings(v), 'Settings saved.')) await queries.invalidateQueries({ queryKey: SETTINGS_KEY }); })}>
      <h2 className="serif">Shipping and payment</h2>
      <div className="form-grid">
        <Field label="Free shipping from (₹)" hint="Orders at or above this amount ship free." type="number" inputMode="decimal" error={errors.freeShippingThreshold?.message} {...register('freeShippingThreshold')} />
        <Field label="Shipping charge below that (₹)" type="number" inputMode="decimal" error={errors.shippingFee?.message} {...register('shippingFee')} />
      </div>
      <label className="check-row"><input type="checkbox" {...register('codEnabled')} /> Accept Cash on Delivery</label>
      <label className="check-row"><input type="checkbox" {...register('onlineEnabled')} /> Accept online payment (UPI, cards and netbanking)</label>
      <p className="muted small">Switch online payment on for customers only after the live Razorpay keys are in place. With test keys, orders look paid but no money arrives.</p>
      <Notice message={action.message} />
      <div className="form-actions"><button type="submit" className="btn btn-primary" disabled={action.busy}>Save settings</button></div>
    </form>
  );
}

export default function Settings() {
  const { isAdmin } = useAuth();
  const query = useQuery({ queryKey: SETTINGS_KEY, queryFn: fetchSettings });
  if (!isAdmin) return <p className="muted">Only administrators can change store settings.</p>;
  return (
    <>
      <h1 className="serif">Settings</h1>
      <Loading query={query}>{query.data && <SettingsForm current={query.data} />}</Loading>
    </>
  );
}
