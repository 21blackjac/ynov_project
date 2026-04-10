import { useEffect, useState } from 'react';
import {
  createProduct,
  deleteProduct,
  listProducts,
  updateProduct,
} from '../api/products';
import type { Product, ProductPayload } from '../api/products';
import { ProductForm } from '../components/ProductForm';
import { useI18n } from '../context/I18nContext';
import { translateApiError } from '../utils/translateApiError';

export function AdminProductsPage() {
  const { t } = useI18n();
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
      } catch (err: unknown) {
        setError(translateApiError(err, t) || t('admin.products.loadFailed'));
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
    if (
      !window.confirm(
        t('admin.products.deleteConfirm').replace('{name}', p.name),
      )
    )
      return;
    try {
      await deleteProduct(p.id);
      setProducts((prev) => prev.filter((item) => item.id !== p.id));
    } catch (err: unknown) {
      alert(translateApiError(err, t) || t('admin.products.deleteFailed'));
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
          <h1 className="page-title">{t('admin.products.title')}</h1>
          <p className="page-subtitle">{t('admin.products.subtitle')}</p>
        </div>
      </div>

      <div className="admin-toolbar">
        <button className="primary-button" onClick={openCreate}>
          {t('admin.products.newProduct')}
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
                <th>{t('admin.products.thId')}</th>
                <th>{t('admin.products.thName')}</th>
                <th>{t('admin.products.thPrice')}</th>
                <th>{t('admin.products.thStock')}</th>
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
                      {t('admin.products.edit')}
                    </button>
                    <button
                      className="link-button danger"
                      onClick={() => handleDelete(p)}
                    >
                      {t('admin.products.delete')}
                    </button>
                  </td>
                </tr>
              ))}
              {products.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty-state">
                    {t('admin.products.empty')}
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
              {editing ? t('admin.products.modalEdit') : t('admin.products.modalNew')}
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

