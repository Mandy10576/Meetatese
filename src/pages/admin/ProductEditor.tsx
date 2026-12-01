import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { getProduct, listTaxonomy, saveProduct, type Brand, type Category, type Product } from '../../features/admin/api';
import { Loading, Notice, useAction } from '../../components/admin/common';
import { VariantsPanel } from '../../components/admin/VariantsPanel';
import { ImagesPanel } from '../../components/admin/ImagesPanel';
import { Field, SelectField, TextAreaField } from '../../features/auth/ui';
import { productSchema, type ProductValues } from '../../validations/catalog';
import { slugify } from '../../features/catalog/options';
import { Link } from '../../router.jsx';
import { redirect } from '../../routes/navigation';

interface FormProps {
  product?: Product;
  categories: Category[];
  brands: Brand[];
  sellableVariants: number;
}

function DetailsForm({ product, categories, brands, sellableVariants }: FormProps) {
  const attributes = (product?.attributes ?? {}) as Record<string, string>;
  const action = useAction();
  const { register, handleSubmit, setValue, setError, formState: { errors, dirtyFields } } = useForm<ProductValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: product?.name ?? '', slug: product?.slug ?? '', subtitle: product?.subtitle ?? '', description: product?.description ?? '',
      categoryId: product?.category_id ?? '', brandId: product?.brand_id ?? '', status: product?.status ?? 'draft', featured: product?.is_featured ?? false,
      fabric: attributes.fabric ?? '', collar: attributes.collar ?? '', fit: attributes.fit ?? '', lea: attributes.lea ?? '',
      gsm: attributes.gsm ?? '', buttons: attributes.buttons ?? '', finish: attributes.finish ?? '', care: attributes.care ?? '',
    },
  });

  const submit = handleSubmit(async (values) => {
    if (values.status === 'active' && sellableVariants === 0) {
      setError('status', { message: 'Add at least one active variant before making this live.' });
      return;
    }
    let id = '';
    const saved = await action.run(async () => { id = await saveProduct(values, product); }, 'Product saved.');
    if (saved && !product) redirect(`/admin/products/${id}`);
  });

  return (
    <form className="panel form" onSubmit={submit} noValidate>
      <h2 className="serif">Details</h2>
      <Field label="Product name" error={errors.name?.message}
        {...register('name', { onChange: (e) => { if (!product && !dirtyFields.slug) setValue('slug', slugify(e.target.value)); } })} />
      <Field label="Web address name" hint="The product page link, for example kora-linen-shirt." error={errors.slug?.message} {...register('slug')} />
      <Field label="Short subtitle (optional)" error={errors.subtitle?.message} {...register('subtitle')} />
      <TextAreaField label="Description (optional)" rows={5} error={errors.description?.message} {...register('description')} />
      <div className="form-grid">
        <SelectField label="Category" error={errors.categoryId?.message} {...register('categoryId')}>
          <option value="">Choose a category</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}{c.is_active ? '' : ' (hidden)'}</option>)}
        </SelectField>
        <SelectField label="Brand (optional)" {...register('brandId')}>
          <option value="">No brand</option>
          {brands.map((b) => <option key={b.id} value={b.id}>{b.name}{b.is_active ? '' : ' (hidden)'}</option>)}
        </SelectField>
        <SelectField label="Collar" {...register('collar')}>
          <option value="">Not set</option>
          <option>Mandarin</option>
          <option>Classic Spread</option>
        </SelectField>
        <SelectField label="Fit" {...register('fit')}>
          <option value="">Not set</option>
          <option>Relaxed</option>
          <option>Regular</option>
        </SelectField>
        <Field label="Fabric" {...register('fabric')} />
        <Field label="Lea count" {...register('lea')} />
        <Field label="Weight (GSM)" inputMode="numeric" error={errors.gsm?.message} {...register('gsm')} />
        <Field label="Buttons" {...register('buttons')} />
        <Field label="Finish" {...register('finish')} />
      </div>
      <TextAreaField label="Wash and care (one instruction per line)" rows={4} error={errors.care?.message} {...register('care')} />
      <SelectField label="Status" error={errors.status?.message} {...register('status')}>
        <option value="draft">Draft — hidden from the shop</option>
        <option value="active">Active — live in the shop</option>
        <option value="archived">Archived — retired</option>
      </SelectField>
      <label className="check-row"><input type="checkbox" {...register('featured')} /> Feature on the home page</label>
      <Notice message={action.message} />
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={action.busy}>{action.busy ? 'Saving…' : product ? 'Save changes' : 'Create product'}</button>
      </div>
    </form>
  );
}

export default function ProductEditor({ id }: { id: string | null }) {
  const product = useQuery({ queryKey: ['admin', 'product', id], queryFn: () => getProduct(id as string), enabled: id !== null });
  const categories = useQuery({ queryKey: ['admin', 'categories'], queryFn: () => listTaxonomy('categories') });
  const brands = useQuery({ queryKey: ['admin', 'brands'], queryFn: () => listTaxonomy('brands') });
  const waiting = [categories, brands, ...(id ? [product] : [])];
  const data = id ? product.data : null;

  return (
    <>
      <p><Link to="/admin/products" className="link-btn">← All products</Link></p>
      <div className="admin-head">
        <h1 className="serif">{id ? data?.name ?? 'Product' : 'New product'}</h1>
        {data?.status === 'active' && <Link to={`/product/${data.slug}`} className="btn btn-outline">View in shop</Link>}
      </div>
      <Loading query={waiting.find((q) => q.isError) ?? waiting.find((q) => q.isPending) ?? categories}>
        {id && !data ? <p className="muted">This product was not found.</p> : (
          <>
            <DetailsForm
              key={data?.id ?? 'new'}
              product={data ?? undefined}
              categories={(categories.data ?? []) as Category[]}
              brands={(brands.data ?? []) as Brand[]}
              sellableVariants={data?.product_variants.filter((v) => v.is_active).length ?? 0}
            />
            {data ? (
              <>
                <VariantsPanel productId={data.id} slug={data.slug} variants={data.product_variants} />
                <ImagesPanel productId={data.id} productName={data.name} images={data.product_images} variants={data.product_variants} />
              </>
            ) : <p className="muted">Create the product first, then add its sizes, colours, stock and photos.</p>}
          </>
        )}
      </Loading>
    </>
  );
}
