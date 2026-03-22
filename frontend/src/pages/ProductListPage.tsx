import { useEffect, useState } from 'react';
import type { SubmitEvent } from 'react';
import { Link } from 'react-router-dom';
import { listProducts } from '../api/products';
import type { Product } from '../api/products';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useToast } from '../context/ToastContext';

export function ProductListPage() {
  const { addToCart } = useCart();
  const { user } = useAuth();
  const { t } = useI18n();
  const { showToast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load(currentSearch: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await listProducts({
        page: 1,
        pageSize: 24,
        search: currentSearch,
      });
      setProducts(res.items);
    } catch (err: any) {
      setError(err?.message || t('productList.loadError'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load('');
  }, []);

  function handleSearchSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    load(search.trim());
  }

  return (
    <div className="store-layout">
      <header className="store-hero" aria-labelledby="store-heading">
        <div className="store-hero-text">
          <p className="store-hero-kicker">{t('productList.heroKicker')}</p>
          <h1 id="store-heading" className="store-hero-title">
            {t('productList.title')}
          </h1>
          <p className="store-hero-subtitle">{t('productList.subtitle')}</p>
        </div>
        <form className="store-search" onSubmit={handleSearchSubmit} role="search">
          <label className="sr-only" htmlFor="store-search-input">
            {t('productList.searchPlaceholder')}
          </label>
          <div className="store-search-field">
            <span className="store-search-icon" aria-hidden>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="7" />
                <path d="M21 21l-4.35-4.35" />
              </svg>
            </span>
            <input
              id="store-search-input"
              className="store-search-input"
              placeholder={t('productList.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoComplete="off"
            />
          </div>
          <button className="store-search-submit primary-button" type="submit">
            {t('productList.search')}
          </button>
        </form>
      </header>

      {loading && (
        <div className="centered">
          <div className="spinner" />
        </div>
      )}

      {error && <div className="form-error">{error}</div>}

      {!loading && !error && (
        <div className="product-grid">
          {products.map((p) => (
            <article key={p.id} className="product-card">
              <Link to={`/product/${p.id}`} className="product-card-media" tabIndex={-1}>
                {p.image_url ? (
                  <div className="product-image-wrapper">
                    <img
                      src={p.image_url}
                      alt=""
                      className="product-image"
                      loading="lazy"
                    />
                  </div>
                ) : (
                  <div className="product-image-placeholder" aria-hidden />
                )}
              </Link>
              <div className="product-body">
                <h2 className="product-title">
                  <Link to={`/product/${p.id}`}>{p.name}</Link>
                </h2>
                <p className="product-description">{p.description}</p>
                <div className="product-meta">
                  <span className="product-price">
                    {Number(p.price) % 1 === 0 ? Number(p.price) : Number(p.price).toFixed(2)}{' '}
                    <span className="product-price-currency">DH</span>
                  </span>
                  {p.stock > 0 ? (
                    <span className="product-stock-badge product-stock-badge--in">
                      {t('productList.inStock')}
                    </span>
                  ) : (
                    <span className="product-stock-badge product-stock-badge--out">
                      {t('productList.outOfStock')}
                    </span>
                  )}
                </div>
              </div>
              <div className="product-actions">
                <button
                  type="button"
                  className="product-add-btn primary-button"
                  disabled={p.stock <= 0 || !user}
                  onClick={() => {
                    addToCart(p, 1);
                    if (user) {
                      showToast(t('cart.addedToast').replace('{name}', p.name));
                    }
                  }}
                >
                  {user ? t('productList.addToCart') : t('productList.signInToAdd')}
                </button>
              </div>
            </article>
          ))}
          {products.length === 0 && (
            <div className="empty-state">
              {t('productList.empty')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

