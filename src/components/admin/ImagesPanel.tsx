import { useState } from 'react';
import { deleteImage, setPrimaryImage, updateImage, uploadImage, type ImageRow, type Variant } from '../../features/admin/api';
import { imageUrl } from '../../features/catalog/api';
import { ConfirmButton, Notice, useAction } from './common';
import { IMAGE_TYPES } from '../../validations/catalog';

interface Props {
  productId: string;
  productName: string;
  /** The product's photo description, used by photos without their own. */
  imageAlt: string | null;
  images: ImageRow[];
  variants: Variant[];
}

export function ImagesPanel({ productId, productName, imageAlt, images, variants }: Props) {
  const action = useAction();
  const [color, setColor] = useState('');
  const colors = [...new Set(variants.map((v) => v.color_name))].sort();
  const sorted = [...images].sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
  const nextOrder = sorted.length ? Math.max(...sorted.map((i) => i.sort_order)) + 1 : 0;

  const upload = (files: File[]) =>
    action.run(async () => {
      const hasPrimary = images.some((i) => i.is_primary);
      for (const [index, file] of files.entries()) {
        await uploadImage(productId, file, {
          color: color || null,
          sortOrder: nextOrder + index,
          primary: !hasPrimary && index === 0,
          // Empty: the product's photo description is used, so editing it later updates every photo.
          alt: imageAlt ? '' : color ? `${productName} in ${color}` : productName,
        });
      }
    }, files.length === 1 ? 'Photo uploaded.' : `${files.length} photos uploaded.`);

  /** Swaps with the neighbour, then renumbers so the order stays tidy. */
  const move = (index: number, step: -1 | 1) =>
    action.run(async () => {
      const next = [...sorted];
      const [item] = next.splice(index, 1);
      if (!item) return;
      next.splice(index + step, 0, item);
      for (const [order, image] of next.entries()) {
        if (image.sort_order !== order) await updateImage(image.id, { sort_order: order });
      }
    }, 'Order updated.');

  return (
    <section className="panel" aria-label="Photos">
      <h2 className="serif">Photos</h2>
      <p className="muted">JPG, PNG, WebP or AVIF, up to 5 MB each. Portrait photos (4:5) look best.</p>
      <div className="upload">
        <label>
          <span>These photos show</span>
          <select value={color} onChange={(e) => setColor(e.target.value)} aria-label="Colour for new photos">
            <option value="">All colours</option>
            {colors.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className={`btn btn-primary file-btn ${action.busy ? 'disabled' : ''}`}>
          {action.busy ? 'Working…' : 'Upload photos'}
          <input type="file" accept={Object.keys(IMAGE_TYPES).join(',')} multiple disabled={action.busy} aria-label="Upload photos"
            onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; if (files.length) void upload(files); }} />
        </label>
      </div>
      <Notice message={action.message} />
      {sorted.length === 0 ? <p className="muted">No photos yet. The shop shows a drawn placeholder.</p> : (
        <ul className="photo-grid">
          {sorted.map((image, index) => (
            <li key={image.id}>
              <img src={imageUrl(image.storage_path)} alt={image.alt_text || imageAlt || productName} loading="lazy" />
              {image.is_primary && <span className="pill-status live">Main photo</span>}
              <select value={image.color_name ?? ''} disabled={action.busy} aria-label="Colour shown in this photo"
                onChange={(e) => void action.run(() => updateImage(image.id, { color_name: e.target.value || null }), 'Photo updated.')}>
                <option value="">All colours</option>
                {colors.map((c) => <option key={c}>{c}</option>)}
              </select>
              <div className="row-actions">
                <button type="button" className="link-btn" disabled={action.busy || index === 0} onClick={() => void move(index, -1)} aria-label="Move earlier">←</button>
                <button type="button" className="link-btn" disabled={action.busy || index === sorted.length - 1} onClick={() => void move(index, 1)} aria-label="Move later">→</button>
                {!image.is_primary && <button type="button" className="link-btn" disabled={action.busy} onClick={() => void action.run(() => setPrimaryImage(productId, image.id), 'Main photo updated.')}>Make main</button>}
                <ConfirmButton label="Delete" question="Delete?" disabled={action.busy} onConfirm={() => void action.run(() => deleteImage(image), 'Photo deleted.')} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
