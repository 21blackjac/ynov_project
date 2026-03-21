import { useMemo, useState } from 'react';
import type { SubmitEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { submitCheckout } from '../api/checkout';
import { createPaymentIntent } from '../api/payments';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';

const NAME_REGEX = /^[A-Za-zÀ-ÖØ-öø-ÿ' -]+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;
const DANGEROUS_CHARS_REGEX = /[<>"'`]/;

function normalizeText(value: string) {
  return value.replace(/\s+/g, ' ').trim();
}

function validateCheckoutInput(name: string, email: string, address: string): string | null {
  const safeName = normalizeText(name);
  const safeEmail = normalizeText(email);
  const safeAddress = normalizeText(address);

  if (safeName.length < 2) return 'Full name is required';
  if (safeName.length > 255) return 'Full name is too long';
  if (DANGEROUS_CHARS_REGEX.test(safeName)) return 'Full name contains forbidden characters';
  if (!NAME_REGEX.test(safeName)) return 'Full name must contain letters only';

  if (safeEmail.length < 5 || !EMAIL_REGEX.test(safeEmail)) return 'Valid email is required';
  if (safeEmail.length > 255) return 'Email is too long';
  if (DANGEROUS_CHARS_REGEX.test(safeEmail)) return 'Email contains forbidden characters';

  if (safeAddress.length < 5) return 'Shipping address is required';
  if (safeAddress.length > 1024) return 'Shipping address is too long';
  if (DANGEROUS_CHARS_REGEX.test(safeAddress)) return 'Shipping address contains forbidden characters';

  return null;
}

export function CheckoutPage() {
  const { items, totalAmount, clearCart } = useCart();
  const navigate = useNavigate();
  const stripe = useStripe();
  const elements = useElements();
  const { theme } = useTheme();

  /** Stripe CardElement renders in an iframe — CSS from the app does not apply; set colors per theme. */
  const cardElementOptions = useMemo(
    () => ({
      hidePostalCode: true,
      /** `default` = outline card icon — reads better on dark backgrounds than filled `solid`. */
      iconStyle: (theme === 'dark' ? 'default' : 'solid') as 'default' | 'solid',
      style: {
        base: {
          fontSize: '16px',
          color: theme === 'dark' ? '#f1f5f9' : '#0f172a',
          fontFamily:
            'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          fontSmoothing: 'antialiased' as const,
          '::placeholder': {
            color: theme === 'dark' ? '#a8b7d4' : '#64748b',
          },
          /** Card brand / generic icon at the left — must be light on dark UI or it “disappears”. */
          iconColor: theme === 'dark' ? '#e8edf7' : '#64748b',
        },
        invalid: {
          color: theme === 'dark' ? '#fca5a5' : '#b91c1c',
          iconColor: theme === 'dark' ? '#f87171' : '#b91c1c',
        },
        complete: {
          color: theme === 'dark' ? '#bbf7d0' : '#15803d',
          iconColor: theme === 'dark' ? '#86efac' : '#16a34a',
        },
      },
    }),
    [theme],
  );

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

    const inputError = validateCheckoutInput(name, email, address);
    if (inputError) {
      setError(inputError);
      return;
    }

    const safeName = normalizeText(name);
    const safeEmail = normalizeText(email).toLowerCase();
    const safeAddress = normalizeText(address);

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
              name: safeName,
              email: safeEmail,
            },
          },
        });

      if (stripeError || !paymentIntent || paymentIntent.status !== 'succeeded') {
        throw new Error(stripeError?.message || 'Payment failed');
      }

      const res = await submitCheckout({
        name: safeName,
        email: safeEmail,
        address: safeAddress,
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
                minLength={2}
                maxLength={255}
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
                maxLength={255}
                required
              />
            </label>
            <label className="form-label">
              Shipping address
              <textarea
                className="form-input"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                minLength={5}
                maxLength={1024}
                rows={3}
                required
              />
            </label>

            <div className="checkout-section-title">Payment</div>
            <label className="form-label">
              Card details
              <div className="form-input stripe-card-element-wrap">
                <CardElement options={cardElementOptions} />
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

