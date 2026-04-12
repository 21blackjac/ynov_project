import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';

export function CartPage() {
  const { items, totalAmount, totalQuantity, removeFromCart, updateQuantity } =
    useCart();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useI18n();

  if (!items.length) {
    return (
      <div className="store-layout">
        <div className="empty-state">
          <p>{t('cart.empty')}</p>
          <Link to="/" className="secondary-link">
            {t('cart.startShopping')}
          </Link>
        </div>
      </div>
    );
  }

  const subtitleKey =
    totalQuantity === 1 ? 'cart.subtitleOne' : 'cart.subtitleMany';

  return (
    <div className="store-layout">
      <div className="cart-layout">
        <div className="cart-main">
          <h1 className="page-title">{t('cart.title')}</h1>
          <p className="page-subtitle">
            {t(subtitleKey).replace('{count}', String(totalQuantity))}
          </p>
          <div className="cart-list">
            {items.map((item) => (
              <div key={item.product.id} className="cart-item">
                <div className="cart-item-info">
                  <div className="cart-item-main">
                    <div className="cart-item-title">{item.product.name}</div>
                    <div className="cart-item-price">
                      {Number(Number(item.product.price) % 1 === 0 ? Number(item.product.price) : Number(item.product.price).toFixed(2))}DH
                    </div>
                  </div>
                  <div className="cart-item-sub">
                    <label className="cart-qty-label">
                      {t('checkout.qty')}
                      <input
                        type="number"
                        min={1}
                        max={item.product.stock || 99}
                        className="cart-qty-input"
                        value={item.quantity}
                        onChange={(e) =>
                          updateQuantity(
                            item.product.id,
                            Number(e.target.value) || 1,
                          )
                        }
                      />
                    </label>
                    <button
                      className="link-button danger"
                      onClick={() => removeFromCart(item.product.id)}
                    >
                      {t('cart.remove')}
                    </button>
                  </div>
                </div>
                <div className="cart-item-line-total">
                  {Number(Number(item.product.price) % 1 === 0 ? Number(item.product.price) : Number(item.product.price).toFixed(2)) * item.quantity}DH
                </div>
              </div>
            ))}
          </div>
        </div>
        <aside className="cart-summary">
          <h2 className="cart-summary-title">{t('checkout.orderSummary')}</h2>
          <div className="cart-summary-row">
            <span>{t('cart.subtotal')}</span>
            <span>{Number(Number(totalAmount) % 1 === 0 ? Number(totalAmount) : Number(totalAmount).toFixed(2))}DH</span>
          </div>
          <div className="cart-summary-row">
            <span>{t('cart.shipping')}</span>
            <span>{t('cart.free')}</span>
          </div>
          <div className="cart-summary-total">
            <span>{t('checkout.total')}</span>
            <span>{Number(Number(totalAmount) % 1 === 0 ? Number(totalAmount) : Number(totalAmount).toFixed(2))}DH</span>
          </div>
          {user ? (
            <button
              className="primary-button cart-checkout-button"
              onClick={() => navigate('/checkout')}
            >
              {t('cart.checkout')}
            </button>
          ) : (
            <button
              className="primary-button cart-checkout-button"
              onClick={() => navigate('/login')}
            >
              {t('cart.signInToCheckout')}
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}

