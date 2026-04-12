import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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
      } catch (err: unknown) {
        const msg =
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message: unknown }).message)
            : t('productDetail.loadError');
        setError(msg);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, t]);

  if (loading) {
    return (
      <div className="store-layout product-detail-page">
        <div className="centered product-detail-loading">
          <p className="sr-only">{t('productDetail.loading')}</p>
          <div className="spinner" aria-hidden />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="store-layout product-detail-page">
        <Link to="/" className="product-detail-back">
          {t('productDetail.backToStore')}
        </Link>
        <div className="form-error product-detail-error">{error}</div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="store-layout product-detail-page">
        <Link to="/" className="product-detail-back">
          {t('productDetail.backToStore')}
        </Link>
        <div className="empty-state">{t('productDetail.notFound')}</div>
      </div>
    );
  }

  const priceStr =
    Number(product.price) % 1 === 0
      ? String(Number(product.price))
      : Number(product.price).toFixed(2);

  return (
    <div className="store-layout product-detail-page">
      <Link to="/" className="product-detail-back">
        <span className="product-detail-back__arrow" aria-hidden>
          ←
        </span>
        {t('productDetail.backToStore')}
      </Link>

      <article className="product-detail-card">
        <div className="product-detail-card__grid">
          <div className="product-detail-media">
            {product.image_url ? (
              <div className="product-detail-image-frame">
                <img
                  src={product.image_url}
                  alt={product.name}
                  className="product-detail-image"
                />
              </div>
            ) : (
              <div className="product-detail-image-frame product-detail-image-frame--empty" aria-hidden />
            )}
          </div>

          <div className="product-detail-panel">
            <p className="product-detail-kicker">{t('productDetail.kicker')}</p>
            <h1 className="product-detail-heading">{product.name}</h1>
            <p className="product-detail-lede">{product.description}</p>

            <div className="product-detail-buy-card">
              <div className="product-detail-buy-row">
                <div className="product-detail-price-block">
                  <span className="product-detail-price-value">{priceStr}</span>
                  <span className="product-detail-price-currency">DH</span>
                </div>
                {product.stock > 0 ? (
                  <span className="product-stock-badge product-stock-badge--in">
                    {t('productList.inStock')}
                  </span>
                ) : (
                  <span className="product-stock-badge product-stock-badge--out">
                    {t('productList.outOfStock')}
                  </span>
                )}
              </div>
              <button
                type="button"
                className="product-detail-cta primary-button"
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
      </article>
    </div>
  );
}
