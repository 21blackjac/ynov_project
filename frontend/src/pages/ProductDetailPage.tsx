import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getProduct } from '../api/products';
import type { Product } from '../api/products';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useToast } from '../context/ToastContext';

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { addToCart } = useCart();
  const { user } = useAuth();
  const { t } = useI18n();
  const { showToast } = useToast();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (!id) return;
      setLoading(true);
      setError(null);
      try {
        const res = await getProduct(Number(id));
        setProduct(res.product);
      } catch (err: any) {
        setError(err?.message || 'Failed to load product');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  if (loading) {
    return (
      <div className="centered">
        <div className="spinner" />
      </div>
    );
  }

  if (error) {
    return <div className="form-error">{error}</div>;
  }

  if (!product) {
    return <div className="empty-state">Product not found.</div>;
  }

  return (
    <div className="store-layout">
      <div className="product-detail">
        {product.image_url && (
          <div className="product-detail-image-wrapper">
            <img
              src={product.image_url}
              alt={product.name}
              className="product-detail-image"
            />
          </div>
        )}
        <div className="product-detail-body">
          <h1 className="page-title">{product.name}</h1>
          <p className="product-detail-description">{product.description}</p>
          <div className="product-detail-meta">
            <span className="product-price">
              {Number(product.price) % 1 === 0 ? Number(product.price) : Number(product.price).toFixed(2)}DH
            </span>
            {product.stock > 0 ? (
              <span className="product-stock">In stock</span>
            ) : (
              <span className="product-stock out">Out of stock</span>
            )}
          </div>
          <div className="product-actions">
            <button
              className="primary-button"
              disabled={product.stock <= 0 || !user}
              onClick={() => {
                addToCart(product, 1);
                if (user) {
                  showToast(t('cart.addedToast').replace('{name}', product.name));
                }
              }}
            >
              {user ? t('productList.addToCart') : t('productList.signInToAdd')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

