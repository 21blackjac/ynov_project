import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { submitCheckout } from '../api/checkout';
import { createPaymentIntent } from '../api/payments';
import { useCart } from '../context/CartContext';

export function CheckoutPage() {
  const { items, totalAmount, clearCart } = useCart();
  const navigate = useNavigate();
  const stripe = useStripe();
  const elements = useElements();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<number | null>(null);

  if (!items.length && !orderId) {
    return (
      <div className="store-layout">
        <div className="empty-state">
          Your cart is empty. Add items before checking out.
        </div>
      </div>
    );
  }

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!items.length || !stripe || !elements) return;

    setSubmitting(true);
    setError(null);
    try {
      const intent = await createPaymentIntent({
        items: items.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
        })),
      });

      const cardElement = elements.getElement(CardElement);
      if (!cardElement) {
        throw new Error('Payment element not found');
      }

      const { error: stripeError, paymentIntent } =
        await stripe.confirmCardPayment(intent.clientSecret, {
          payment_method: {
            card: cardElement,
            billing_details: {
              name,
              email,
            },
          },
        });

      if (stripeError || !paymentIntent || paymentIntent.status !== 'succeeded') {
        throw new Error(stripeError?.message || 'Payment failed');
      }

      const res = await submitCheckout({
        name,
        email,
        address,
        items: items.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
        })),
      });
      clearCart();
      setOrderId(res.order.id);
    } catch (err: any) {
      setError(
        err?.errors?.[0] ||
          err?.message ||
          'Checkout failed. Please check your details and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (orderId) {
    return (
      <div className="store-layout">
        <div className="checkout-confirmation">
          <h1 className="page-title">Thank you for your order</h1>
          <p className="page-subtitle">
            Your order <strong>#{orderId}</strong> has been placed
            successfully.
          </p>
          <button className="primary-button" onClick={() => navigate('/')}>
            Back to store
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="store-layout">
      <div className="checkout-layout">
        <form className="checkout-form" onSubmit={handleSubmit}>
          <h1 className="page-title">Checkout</h1>
          <p className="page-subtitle">
            Enter your details to complete your purchase.
          </p>

          <div className="form">
            <label className="form-label">
              Full name
              <input
                type="text"
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </label>
            <label className="form-label">
              Email
              <input
                type="email"
                className="form-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label className="form-label">
              Shipping address
              <textarea
                className="form-input"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                rows={3}
                required
              />
            </label>

            <div className="checkout-section-title">Payment</div>
            <label className="form-label">
              Card details
              <div className="form-input">
                <CardElement options={{ hidePostalCode: true }} />
              </div>
            </label>
          </div>

          {error && <div className="form-error">{error}</div>}

          <div className="form-actions">
            <button
              type="submit"
              className="primary-button"
              disabled={submitting}
            >
              {submitting
                ? 'Processing...'
                : `Pay $${totalAmount}`}
            </button>
          </div>
        </form>

        <aside className="checkout-summary">
          <h2 className="cart-summary-title">Order summary</h2>
          <div className="cart-list small">
            {items.map((item) => (
              <div key={item.product.id} className="cart-item small">
                <div className="cart-item-info">
                  <div className="cart-item-main">
                    <div className="cart-item-title">{item.product.name}</div>
                    <div className="cart-item-price">
                      {Number(Number(item.product.price) % 1 === 0 ? Number(item.product.price) : Number(item.product.price).toFixed(2))}DH
                    </div>
                  </div>
                  <div className="cart-item-sub">
                    <span className="cart-qty-pill">
                      Qty {item.quantity}
                    </span>
                  </div>
                </div>
                <div className="cart-item-line-total">
                  {Number(Number(item.product.price) % 1 === 0 ? Number(item.product.price) : Number(item.product.price).toFixed(2)) * item.quantity}DH
                </div>
              </div>
            ))}
          </div>
          <div className="cart-summary-total">
            <span>Total</span>
            <span>{Number(Number(totalAmount) % 1 === 0 ? Number(totalAmount) : Number(totalAmount).toFixed(2))}DH</span>
          </div>
        </aside>
      </div>
    </div>
  );
}

