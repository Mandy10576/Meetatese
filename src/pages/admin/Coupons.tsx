import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { deleteCoupon, listCoupons, saveCoupon, type Coupon } from '../../features/admin/api';
import { ConfirmButton, Loading, Notice, useAction } from '../../components/admin/common';
import { Field, SelectField } from '../../features/auth/ui';
import { useAuth } from '../../features/auth/AuthContext';
import { couponSchema, type CouponValues } from '../../validations/shop';
import { formatINR } from '../../data/products.js';

const toInput = (iso: string | null) => (iso ? iso.slice(0, 10) : '');

function CouponForm({ coupon, busy, onSave, onCancel }: { coupon?: Coupon; busy: boolean; onSave: (v: CouponValues) => Promise<boolean>; onCancel: () => void }) {
  const { register, handleSubmit, watch, formState: { errors } } = useForm<CouponValues>({
    resolver: zodResolver(couponSchema),
    defaultValues: {
      code: coupon?.code ?? '', description: coupon?.description ?? '', discountType: coupon?.discount_type ?? 'percentage',
      discountValue: coupon ? Number(coupon.discount_value) : undefined,
      minOrderAmount: coupon ? Number(coupon.min_order_amount) : 0,
      maxDiscount: coupon?.max_discount ? Number(coupon.max_discount) : undefined,
      endsAt: toInput(coupon?.ends_at ?? null), usageLimit: coupon?.usage_limit ?? undefined,
      perUserLimit: coupon?.per_user_limit ?? 1, isActive: coupon?.is_active ?? true,
    },
  });
  const percentage = watch('discountType') === 'percentage';
  return (
    <form className="panel form" noValidate onSubmit={handleSubmit(async (v) => { if (await onSave(v)) onCancel(); })}>
      <h2 className="serif">{coupon ? `Edit ${coupon.code}` : 'New discount code'}</h2>
      <div className="form-grid">
        <Field label="Code" hint="Customers type this at checkout." error={errors.code?.message} {...register('code')} />
        <Field label="Note (optional)" error={errors.description?.message} {...register('description')} />
        <SelectField label="Type" {...register('discountType')}>
          <option value="percentage">Percentage off</option>
          <option value="fixed">Fixed amount off (₹)</option>
        </SelectField>
        <Field label={percentage ? 'Percent off' : 'Amount off (₹)'} type="number" inputMode="decimal" step="0.01" error={errors.discountValue?.message} {...register('discountValue')} />
        <Field label="Minimum order (₹)" type="number" inputMode="decimal" error={errors.minOrderAmount?.message} {...register('minOrderAmount')} />
        {percentage && <Field label="Largest discount (₹, optional)" type="number" inputMode="decimal" error={errors.maxDiscount?.message} {...register('maxDiscount')} />}
        <Field label="Last day (optional)" type="date" error={errors.endsAt?.message} {...register('endsAt')} />
        <Field label="Total uses allowed (optional)" type="number" inputMode="numeric" error={errors.usageLimit?.message} {...register('usageLimit')} />
        <Field label="Uses per customer" type="number" inputMode="numeric" error={errors.perUserLimit?.message} {...register('perUserLimit')} />
      </div>
      <label className="check-row"><input type="checkbox" {...register('isActive')} /> Code is active</label>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>Save</button>
        <button type="button" className="btn btn-outline" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

export default function Coupons() {
  const { isAdmin } = useAuth();
  const query = useQuery({ queryKey: ['admin', 'coupons'], queryFn: listCoupons });
  const action = useAction();
  const [editing, setEditing] = useState<Coupon | 'new' | null>(null);
  const open = (next: Coupon | 'new') => { action.clear(); setEditing(next); };

  if (!isAdmin) return <p className="muted">Only administrators can manage discount codes.</p>;
  return (
    <>
      <div className="admin-head">
        <h1 className="serif">Discount codes</h1>
        <button type="button" className="btn btn-primary" onClick={() => open('new')}>New code</button>
      </div>
      <Notice message={action.message} />
      {editing && (
        <CouponForm
          key={editing === 'new' ? 'new' : editing.id}
          coupon={editing === 'new' ? undefined : editing} busy={action.busy}
          onSave={(v) => action.run(() => saveCoupon(v, editing === 'new' ? undefined : editing.id), 'Saved.')}
          onCancel={() => setEditing(null)}
        />
      )}
      <Loading query={query}>
        {query.data?.length === 0 ? <p className="muted">No discount codes yet.</p> : (
          <ul className="rows">
            {query.data?.map((c) => (
              <li key={c.id} className="row-item">
                <span>
                  <strong>{c.code}</strong>
                  <small>
                    {c.discount_type === 'percentage' ? `${Number(c.discount_value)}% off` : `${formatINR(Number(c.discount_value))} off`}
                    {Number(c.min_order_amount) > 0 && ` · min ${formatINR(Number(c.min_order_amount))}`} · used {c.used_count}{c.usage_limit ? ` of ${c.usage_limit}` : ''}
                    {c.ends_at && ` · ends ${new Date(c.ends_at).toLocaleDateString('en-IN')}`}
                  </small>
                </span>
                <span className={`pill-status ${c.is_active ? 'live' : ''}`}>{c.is_active ? 'Active' : 'Off'}</span>
                <span className="row-actions">
                  <button type="button" className="link-btn" onClick={() => open(c)}>Edit</button>
                  <ConfirmButton label="Delete" question="Delete?" disabled={action.busy} onConfirm={() => void action.run(() => deleteCoupon(c.id), 'Deleted.')} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </Loading>
    </>
  );
}
