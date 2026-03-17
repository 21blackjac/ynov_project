import { useEffect, useState } from 'react';
import {
  createProduct,
  deleteProduct,
  listProducts,
  updateProduct,
} from '../api/products';
import type { Product, ProductPayload } from '../api/products';
import { ProductForm } from '../components/ProductForm';

export function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Product | null>(null);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await listProducts({ page: 1, pageSize: 100 });
        setProducts(res.items);
      } catch (err: any) {
        setError(err?.message || 'Failed to load products');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleCreateOrUpdate(payload: ProductPayload) {
    if (editing) {
      const res = await updateProduct(editing.id, payload);
      setProducts((prev) =>
        prev.map((p) => (p.id === res.product.id ? res.product : p)),
      );
    } else {
      const res = await createProduct(payload);
      setProducts((prev) => [res.product, ...prev]);
    }
    setShowForm(false);
    setEditing(null);
  }

  async function handleDelete(p: Product) {
    if (!window.confirm(`Delete product "${p.name}"?`)) return;
    try {
      await deleteProduct(p.id);
      setProducts((prev) => prev.filter((item) => item.id !== p.id));
    } catch (err: any) {
      alert(err?.message || 'Failed to delete product');
    }
  }

  function openCreate() {
    setEditing(null);
    setShowForm(true);
  }

  function openEdit(p: Product) {
    setEditing(p);
    setShowForm(true);
  }

  return (
    <div className="admin-layout">
      <div className="admin-header">
        <div>
          <h1 className="page-title">Products</h1>
          <p className="page-subtitle">Manage your store catalog.</p>
        </div>
      </div>

      <div className="admin-toolbar">
        <button className="primary-button" onClick={openCreate}>
          + New product
        </button>
      </div>

      {loading && (
        <div className="centered">
          <div className="spinner" />
        </div>
      )}

      {error && <div className="form-error">{error}</div>}

      {!loading && !error && (
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Price</th>
                <th>Stock</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td>{p.id}</td>
                  <td>{p.name}</td>
                  <td>{Number(Number(p.price) % 1 === 0 ? Number(p.price) : Number(p.price).toFixed(2))}DH</td>
                  <td>{p.stock}</td>
                  <td className="table-actions">
                    <button
                      className="link-button"
                      onClick={() => openEdit(p)}
                    >
                      Edit
                    </button>
                    <button
                      className="link-button danger"
                      onClick={() => handleDelete(p)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {products.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty-state">
                    No products yet. Create your first product.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <div
            className="modal"
            onClick={(e) => {
              e.stopPropagation();
            }}
          >
            <h2 className="modal-title">
              {editing ? 'Edit product' : 'New product'}
            </h2>
            <ProductForm
              initial={editing}
              onSubmit={handleCreateOrUpdate}
              onCancel={() => {
                setShowForm(false);
                setEditing(null);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

