import { useEffect, useState } from 'react';
import type { SubmitEvent } from 'react';
import { Link } from 'react-router-dom';
import { listProducts } from '../api/products';
import type { Product } from '../api/products';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export function ProductListPage() {
  const { addToCart } = useCart();
  const { user } = useAuth();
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
      setError(err?.message || 'Failed to load products');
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
      <div className="store-header-row">
        <div>
          <h1 className="page-title">Discover products</h1>
          <p className="page-subtitle">
            Browse the catalog and add items to your cart.
          </p>
        </div>
        <form className="store-search" onSubmit={handleSearchSubmit}>
          <input
            className="form-input"
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button className="secondary-button" type="submit">
            Search
          </button>
        </form>
      </div>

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
              {p.image_url && (
                <div className="product-image-wrapper">
                  <img
                    src={p.image_url}
                    alt={p.name}
                    className="product-image"
                  />
                </div>
              )}
              <div className="product-body">
                <h2 className="product-title">
                  <Link to={`/product/${p.id}`}>{p.name}</Link>
                </h2>
                <p className="product-description">
                  {p.description.length > 120
                    ? `${p.description.slice(0, 120)}…`
                    : p.description}
                </p>
                <div className="product-meta">
                  <span className="product-price">
                  {Number(p.price) % 1 === 0 ? Number(p.price) : Number(p.price).toFixed(2)}DH
                  </span>
                  {p.stock > 0 ? (
                    <span className="product-stock">In stock</span>
                  ) : (
                    <span className="product-stock out">Out of stock</span>
                  )}
                </div>
              </div>
              <div className="product-actions">
                <button
                  className="primary-button"
                  disabled={p.stock <= 0 || !user}
                  onClick={() => addToCart(p, 1)}
                >
                  {user ? 'Add to cart' : 'Sign in to add'}
                </button>
              </div>
            </article>
          ))}
          {products.length === 0 && (
            <div className="empty-state">
              No products found. Try a different search.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

