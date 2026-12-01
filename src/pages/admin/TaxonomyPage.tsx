import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { deleteTaxonomy, listTaxonomy, saveTaxonomy, type Brand, type Category, type Taxonomy } from '../../features/admin/api';
import { ConfirmButton, Loading, Notice, useAction } from '../../components/admin/common';
import { Field, TextAreaField } from '../../features/auth/ui';
import { useAuth } from '../../features/auth/AuthContext';
import { taxonomySchema, type TaxonomyValues } from '../../validations/catalog';
import { slugify } from '../../features/catalog/options';

type Item = Category | Brand;

function TaxonomyForm({ item, busy, onSave, onCancel }: { item?: Item; busy: boolean; onSave: (v: TaxonomyValues) => Promise<boolean>; onCancel: () => void }) {
  const { register, handleSubmit, setValue, formState: { errors, dirtyFields } } = useForm<TaxonomyValues>({
    resolver: zodResolver(taxonomySchema),
    defaultValues: { name: item?.name ?? '', slug: item?.slug ?? '', description: item?.description ?? '', isActive: item?.is_active ?? true },
  });
  return (
    <form className="panel form" onSubmit={handleSubmit(async (v) => { if (await onSave(v)) onCancel(); })} noValidate>
      <h2 className="serif">{item ? `Edit ${item.name}` : 'Add new'}</h2>
      <Field label="Name" error={errors.name?.message}
        {...register('name', { onChange: (e) => { if (!item && !dirtyFields.slug) setValue('slug', slugify(e.target.value)); } })} />
      <Field label="Web address name" hint="Used in links, for example solid-linen." error={errors.slug?.message} {...register('slug')} />
      <TextAreaField label="Description (optional)" rows={3} error={errors.description?.message} {...register('description')} />
      <label className="check-row"><input type="checkbox" {...register('isActive')} /> Visible in the shop</label>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>Save</button>
        <button type="button" className="btn btn-outline" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

export default function TaxonomyPage({ table }: { table: Taxonomy }) {
  const title = table === 'categories' ? 'Categories' : 'Brands';
  const { isAdmin } = useAuth();
  const query = useQuery({ queryKey: ['admin', table], queryFn: () => listTaxonomy(table) });
  const action = useAction();
  const [editing, setEditing] = useState<Item | 'new' | null>(null);
  const open = (next: Item | 'new') => { action.clear(); setEditing(next); };

  return (
    <>
      <div className="admin-head">
        <h1 className="serif">{title}</h1>
        <button type="button" className="btn btn-primary" onClick={() => open('new')}>Add new</button>
      </div>
      <Notice message={action.message} />
      {editing && (
        <TaxonomyForm
          key={editing === 'new' ? 'new' : editing.id}
          item={editing === 'new' ? undefined : editing}
          busy={action.busy}
          onSave={(v) => action.run(() => saveTaxonomy(table, v, editing === 'new' ? undefined : editing.id), 'Saved.')}
          onCancel={() => setEditing(null)}
        />
      )}
      <Loading query={query}>
        {query.data?.length === 0 ? <p className="muted">Nothing here yet.</p> : (
          <ul className="rows">
            {query.data?.map((item) => (
              <li key={item.id} className="row-item">
                <span><strong>{item.name}</strong><small>{item.slug}</small></span>
                <span className={`pill-status ${item.is_active ? 'live' : ''}`}>{item.is_active ? 'Visible' : 'Hidden'}</span>
                <span className="row-actions">
                  <button type="button" className="link-btn" onClick={() => open(item)}>Edit</button>
                  {isAdmin && <ConfirmButton label="Delete" question="Delete?" disabled={action.busy} onConfirm={() => void action.run(() => deleteTaxonomy(table, item.id), 'Deleted.')} />}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Loading>
    </>
  );
}
