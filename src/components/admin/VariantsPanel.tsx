import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { addVariants, adjustStock, deleteVariant, listMovements, updateVariant, type Variant } from '../../features/admin/api';
import { ConfirmButton, Loading, Notice, useAction } from './common';
import { Field, SelectField } from '../../features/auth/ui';
import { useAuth } from '../../features/auth/AuthContext';
import { stockSchema, variantBatchSchema, variantEditSchema, type StockValues, type VariantBatchValues, type VariantEditValues } from '../../validations/catalog';
import { SIZE_ORDER, sortSizes } from '../../features/catalog/options';
import { formatINR } from '../../data/products.js';

type Action = ReturnType<typeof useAction>;

function AddForm({ productId, slug, action, onDone }: { productId: string; slug: string; action: Action; onDone: () => void }) {
  const { register, handleSubmit, formState: { errors } } = useForm<VariantBatchValues>({
    resolver: zodResolver(variantBatchSchema),
    defaultValues: { colorName: '', colorHex: '#d8c9aa', sizes: [], stock: 0, skuPrefix: slug.split('-')[0]?.toUpperCase() ?? '' },
  });
  return (
    <form className="sub-panel form" noValidate onSubmit={handleSubmit(async (v) => { if (await action.run(() => addVariants(productId, v), 'Variants added.')) onDone(); })}>
      <h3>Add a colour and its sizes</h3>
      <div className="form-grid">
        <Field label="Colour name" error={errors.colorName?.message} {...register('colorName')} />
        <Field label="Swatch colour" type="color" error={errors.colorHex?.message} {...register('colorHex')} />
      </div>
      <fieldset className="size-picks">
        <legend>Sizes</legend>
        {SIZE_ORDER.map((s) => <label key={s}><input type="checkbox" value={s} {...register('sizes')} /> {s}</label>)}
        {errors.sizes && <p className="field-error">{errors.sizes.message}</p>}
      </fieldset>
      <div className="form-grid">
        <Field label="Selling price (₹, with tax)" type="number" inputMode="decimal" step="0.01" error={errors.price?.message} {...register('price')} />
        <Field label="Original price (optional)" type="number" inputMode="decimal" step="0.01" error={errors.compareAtPrice?.message} {...register('compareAtPrice')} />
        <Field label="Opening stock per size" type="number" inputMode="numeric" error={errors.stock?.message} {...register('stock')} />
        <Field label="SKU prefix" hint="SKU = prefix, colour, size." error={errors.skuPrefix?.message} {...register('skuPrefix')} />
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={action.busy}>{action.busy ? 'Adding…' : 'Add variants'}</button>
        <button type="button" className="btn btn-outline" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

function EditForm({ variant, action, onDone }: { variant: Variant; action: Action; onDone: () => void }) {
  const { register, handleSubmit, formState: { errors } } = useForm<VariantEditValues>({
    resolver: zodResolver(variantEditSchema),
    defaultValues: {
      sku: variant.sku, price: Number(variant.price),
      compareAtPrice: variant.compare_at_price === null ? undefined : Number(variant.compare_at_price),
      lowStock: variant.low_stock_threshold, isActive: variant.is_active,
    },
  });
  return (
    <form className="sub-panel form" noValidate onSubmit={handleSubmit(async (v) => { if (await action.run(() => updateVariant(variant.id, v), 'Variant saved.')) onDone(); })}>
      <h3>Edit {variant.color_name} · {variant.size}</h3>
      <div className="form-grid">
        <Field label="SKU" error={errors.sku?.message} {...register('sku')} />
        <Field label="Low-stock alert at" type="number" inputMode="numeric" error={errors.lowStock?.message} {...register('lowStock')} />
        <Field label="Selling price (₹)" type="number" inputMode="decimal" step="0.01" error={errors.price?.message} {...register('price')} />
        <Field label="Original price (optional)" type="number" inputMode="decimal" step="0.01" error={errors.compareAtPrice?.message} {...register('compareAtPrice')} />
      </div>
      <label className="check-row"><input type="checkbox" {...register('isActive')} /> Available to buy</label>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={action.busy}>Save variant</button>
        <button type="button" className="btn btn-outline" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

function StockForm({ variant, action, onDone }: { variant: Variant; action: Action; onDone: () => void }) {
  const history = useQuery({ queryKey: ['admin', 'movements', variant.id], queryFn: () => listMovements(variant.id) });
  const { register, handleSubmit, reset, formState: { errors } } = useForm<StockValues>({
    resolver: zodResolver(stockSchema), defaultValues: { action: 'purchase', reason: '' },
  });
  return (
    <div className="sub-panel">
      <form className="form" noValidate onSubmit={handleSubmit(async (v) => { if (await action.run(() => adjustStock(variant.id, v), 'Stock updated.')) reset(); })}>
        <h3>Stock for {variant.color_name} · {variant.size}: {variant.stock_quantity}</h3>
        <div className="form-grid">
          <SelectField label="What happened" {...register('action')}>
            <option value="purchase">New stock received (+)</option>
            <option value="return">Customer return (+)</option>
            <option value="adjustment-add">Correction: add (+)</option>
            <option value="adjustment-remove">Correction: remove (−)</option>
            <option value="damage">Damaged (−)</option>
          </SelectField>
          <Field label="Quantity" type="number" inputMode="numeric" error={errors.quantity?.message} {...register('quantity')} />
        </div>
        <Field label="Reason" error={errors.reason?.message} {...register('reason')} />
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={action.busy}>Update stock</button>
          <button type="button" className="btn btn-outline" onClick={onDone}>Close</button>
        </div>
      </form>
      <h3>History</h3>
      <Loading query={history}>
        {history.data?.length === 0 ? <p className="muted">No stock changes yet.</p> : (
          <ul className="history">
            {history.data?.map((m) => (
              <li key={m.id}>
                <strong>{m.quantity_change > 0 ? '+' : ''}{m.quantity_change}</strong>
                <span>{m.reason} <small>{m.movement_type} · {new Date(m.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</small></span>
                <span>→ {m.stock_after}</span>
              </li>
            ))}
          </ul>
        )}
      </Loading>
    </div>
  );
}

export function VariantsPanel({ productId, slug, variants }: { productId: string; slug: string; variants: Variant[] }) {
  const { isAdmin } = useAuth();
  const action = useAction();
  const [open, setOpen] = useState<{ kind: 'add' } | { kind: 'edit' | 'stock'; id: string } | null>(null);
  const close = () => setOpen(null);
  const show = (next: NonNullable<typeof open>) => { action.clear(); setOpen(next); };
  const colors = [...new Set(variants.map((v) => v.color_name))].sort();
  const order = sortSizes(variants.map((v) => v.size));
  const rows = [...variants].sort((a, b) => colors.indexOf(a.color_name) - colors.indexOf(b.color_name) || order.indexOf(a.size) - order.indexOf(b.size));

  return (
    <section className="panel" aria-label="Variants and stock">
      <div className="admin-head">
        <h2 className="serif">Variants &amp; stock</h2>
        <button type="button" className="btn btn-outline" onClick={() => show({ kind: 'add' })}>Add variants</button>
      </div>
      <Notice message={action.message} />
      {open?.kind === 'add' && <AddForm productId={productId} slug={slug} action={action} onDone={close} />}
      {rows.length === 0 ? <p className="muted">No variants yet.</p> : (
        <ul className="rows">
          {rows.map((v) => {
            const left = v.stock_quantity - v.reserved_quantity;
            return (
              <li key={v.id}>
                <div className="row-item">
                  <span>
                    <strong><i className="dot" style={{ background: v.color_hex ?? '#ccc' }} />{v.color_name} · {v.size}</strong>
                    <small>{v.sku} · {formatINR(Number(v.price))}{v.reserved_quantity > 0 && ` · ${v.reserved_quantity} reserved`}</small>
                  </span>
                  <span className={`pill-status ${!v.is_active ? '' : left <= v.low_stock_threshold ? 'warn' : 'live'}`}>{v.is_active ? `${left} in stock` : 'Off'}</span>
                  <span className="row-actions">
                    <button type="button" className="link-btn" onClick={() => show({ kind: 'stock', id: v.id })}>Stock</button>
                    <button type="button" className="link-btn" onClick={() => show({ kind: 'edit', id: v.id })}>Edit</button>
                    {isAdmin && <ConfirmButton label="Delete" question="Delete?" disabled={action.busy} onConfirm={() => void action.run(() => deleteVariant(v.id), 'Variant deleted.')} />}
                  </span>
                </div>
                {open?.kind === 'edit' && open.id === v.id && <EditForm variant={v} action={action} onDone={close} />}
                {open?.kind === 'stock' && open.id === v.id && <StockForm variant={v} action={action} onDone={close} />}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
