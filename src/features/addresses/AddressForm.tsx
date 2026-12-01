import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { addressSchema, INDIAN_STATES, type AddressValues } from '../../validations/address';
import { Alert, Field, SelectField, SubmitButton } from '../auth/ui';
import type { Address } from './api';

interface Props {
  address?: Address;
  /** The first address, or the current default, must stay the default. */
  mustBeDefault: boolean;
  defaultName: string;
  defaultPhone: string;
  onSave: (values: AddressValues) => Promise<void>;
  onCancel: () => void;
}

export function AddressForm({ address, mustBeDefault, defaultName, defaultPhone, onSave, onCancel }: Props) {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<AddressValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      fullName: address?.full_name ?? defaultName,
      phone: address?.phone ?? defaultPhone,
      line1: address?.line1 ?? '',
      line2: address?.line2 ?? '',
      landmark: address?.landmark ?? '',
      city: address?.city ?? '',
      state: address?.state ?? '',
      pincode: address?.pincode ?? '',
      isDefault: mustBeDefault || (address?.is_default ?? false),
    },
  });
  const [error, setError] = useState<string | null>(null);

  const submit = handleSubmit(async (values) => {
    setError(null);
    try {
      await onSave({ ...values, isDefault: mustBeDefault || values.isDefault });
    } catch {
      setError('The address could not be saved. Please try again.');
    }
  });

  return (
    <form onSubmit={submit} noValidate>
      <h2 className="serif">{address ? 'Edit address' : 'New address'}</h2>
      {error && <Alert kind="err">{error}</Alert>}
      <Field label="Full name" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
      <Field label="Mobile number" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} error={errors.phone?.message} {...register('phone')} />
      <Field label="House number and street" autoComplete="address-line1" error={errors.line1?.message} {...register('line1')} />
      <Field label="Area (optional)" autoComplete="address-line2" error={errors.line2?.message} {...register('line2')} />
      <Field label="Landmark (optional)" error={errors.landmark?.message} {...register('landmark')} />
      <div className="field-pair">
        <Field label="Pincode" inputMode="numeric" autoComplete="postal-code" maxLength={6} error={errors.pincode?.message} {...register('pincode')} />
        <Field label="City" autoComplete="address-level2" error={errors.city?.message} {...register('city')} />
      </div>
      <SelectField label="State" autoComplete="address-level1" error={errors.state?.message} {...register('state')}>
        <option value="">Choose a state</option>
        {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
      </SelectField>
      <label className="check-row">
        <input type="checkbox" disabled={mustBeDefault} {...(mustBeDefault ? { checked: true, readOnly: true } : register('isDefault'))} />
        Use as my default delivery address
      </label>
      <SubmitButton busy={isSubmitting}>Save address</SubmitButton>
      <button type="button" className="btn btn-outline btn-block" onClick={onCancel} disabled={isSubmitting}>Cancel</button>
    </form>
  );
}
