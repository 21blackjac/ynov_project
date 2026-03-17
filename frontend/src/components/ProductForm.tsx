import { useEffect, useState } from 'react';
import type { SubmitEvent } from 'react';
import type { Product, ProductPayload } from '../api/products';

interface ProductFormProps {
  initial?: Product | null;
  onSubmit: (payload: ProductPayload) => Promise<void>;
  onCancel: () => void;
}

export function ProductForm({ initial, onSubmit, onCancel }: ProductFormProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [stock, setStock] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initial) {
      setName(initial.name);
      setDescription(initial.description);
      setPrice(String(Number(Number(initial.price) % 1 === 0 ? Number(initial.price) : Number(initial.price).toFixed(2))));
      setImageUrl(initial.image_url || '');
      setStock(String(initial.stock));
    } else {
      setName('');
      setDescription('');
      setPrice('');
      setImageUrl('');
      setStock('');
    }
  }, [initial]);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        name,
        description,
        price: Number(Number(price) % 1 === 0 ? Number(price) : Number(price).toFixed(2)),
        image_url: imageUrl || undefined,
        stock,
      });
    } catch (err: any) {
      setError(err?.message || 'Failed to save product');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      <label className="form-label">
        Name
        <input
          className="form-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </label>
      <label className="form-label">
        Description
        <textarea
          className="form-input"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          rows={3}
        />
      </label>
      <label className="form-label">
        Price
        <input
          type="number"
          step="0.01"
          min="0"
          className="form-input"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          required
        />
      </label>
      <label className="form-label">
        Image URL
        <input
          className="form-input"
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
        />
      </label>
      <label className="form-label">
        Stock
        <input
          type="number"
          min="0"
          className="form-input"
          value={stock}
          onChange={(e) => setStock(e.target.value)}
          required
        />
      </label>
      {error && <div className="form-error">{error}</div>}
      <div className="form-actions">
        <button
          type="button"
          className="secondary-button"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="primary-button"
          disabled={submitting}
        >
          {submitting ? 'Saving...' : initial ? 'Update product' : 'Create product'}
        </button>
      </div>
    </form>
  );
}

