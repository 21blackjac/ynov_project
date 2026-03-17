import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export function CartPage() {
  const { items, totalAmount, totalQuantity, removeFromCart, updateQuantity } =
    useCart();
  const navigate = useNavigate();
  const { user } = useAuth();

  if (!items.length) {
    return (
      <div className="store-layout">
        <div className="empty-state">
          <p>Your cart is empty.</p>
          <Link to="/" className="secondary-link">
            Start shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="store-layout">
      <div className="cart-layout">
        <div className="cart-main">
          <h1 className="page-title">Your cart</h1>
          <p className="page-subtitle">
            {totalQuantity} item{totalQuantity !== 1 ? 's' : ''} in your cart.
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
                      Qty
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
                      Remove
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
          <h2 className="cart-summary-title">Order summary</h2>
          <div className="cart-summary-row">
            <span>Subtotal</span>
            <span>{Number(Number(totalAmount) % 1 === 0 ? Number(totalAmount) : Number(totalAmount).toFixed(2))}DH</span>
          </div>
          <div className="cart-summary-row">
            <span>Shipping</span>
            <span>Free</span>
          </div>
          <div className="cart-summary-total">
            <span>Total</span>
            <span>{Number(Number(totalAmount) % 1 === 0 ? Number(totalAmount) : Number(totalAmount).toFixed(2))}DH</span>
          </div>
          {user ? (
            <button
              className="primary-button cart-checkout-button"
              onClick={() => navigate('/checkout')}
            >
              Checkout
            </button>
          ) : (
            <button
              className="primary-button cart-checkout-button"
              onClick={() => navigate('/login')}
            >
              Sign in to checkout
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}

