import { useEffect, useMemo, useState } from 'react';
import type { SubmitEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { getMfaStatus } from '../api/auth';
import { submitCheckout } from '../api/checkout';
import { createPaymentIntent } from '../api/payments';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import type { MessageKey } from '../locales/messages';
import { translateApiError } from '../utils/translateApiError';

const NAME_REGEX = /^[A-Za-zÀ-ÖØ-öø-ÿ' -]+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;
const DANGEROUS_CHARS_REGEX = /[<>"'`]/;

function normalizeText(value: string) {
  return value.replace(/\s+/g, ' ').trim();
}

function validateCheckoutInput(
  name: string,
  email: string,
  address: string,
): MessageKey | null {
  const safeName = normalizeText(name);
  const safeEmail = normalizeText(email);
  const safeAddress = normalizeText(address);

  if (safeName.length < 2) return 'checkout.val.nameRequired';
  if (safeName.length > 255) return 'checkout.val.nameTooLong';
  if (DANGEROUS_CHARS_REGEX.test(safeName)) return 'checkout.val.nameForbidden';
  if (!NAME_REGEX.test(safeName)) return 'checkout.val.nameLetters';

  if (safeEmail.length < 5 || !EMAIL_REGEX.test(safeEmail)) return 'checkout.val.emailInvalid';
  if (safeEmail.length > 255) return 'checkout.val.emailTooLong';
  if (DANGEROUS_CHARS_REGEX.test(safeEmail)) return 'checkout.val.emailForbidden';

  if (safeAddress.length < 5) return 'checkout.val.addressRequired';
  if (safeAddress.length > 1024) return 'checkout.val.addressTooLong';
  if (DANGEROUS_CHARS_REGEX.test(safeAddress)) return 'checkout.val.addressForbidden';

  return null;
}

export function CheckoutPage() {
  const { user } = useAuth();
  const { items, totalAmount, clearCart } = useCart();
  const navigate = useNavigate();
  const stripe = useStripe();
  const elements = useElements();
  const { theme } = useTheme();
  const { t } = useI18n();

  /** Stripe CardElement renders in an iframe — CSS from the app does not apply; set colors per theme. */
  const cardElementOptions = useMemo(
    () => ({
      hidePostalCode: true,
      style: {
        base: {
          fontSize: '16px',
          color: theme === 'dark' ? '#f1f5f9' : '#0f172a',
          fontFamily:
            'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          fontSmoothing: 'antialiased' as const,
          '::placeholder': {
            color: theme === 'dark' ? '#94a3b8' : '#64748b',
          },
          iconColor: theme === 'dark' ? '#cbd5e1' : '#64748b',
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
  const [orderConsent, setOrderConsent] = useState(false);
  const [checkoutMfaEnabled, setCheckoutMfaEnabled] = useState(false);
  const [checkoutMfa, setCheckoutMfa] = useState('');

  useEffect(() => {
    if (!user) {
      setCheckoutMfaEnabled(false);
      return;
    }
    let mounted = true;
    void (async () => {
      try {
        const res = await getMfaStatus();
        if (mounted) setCheckoutMfaEnabled(!!res.enabled);
      } catch {
        if (mounted) setCheckoutMfaEnabled(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [user]);

  const payLabel = useMemo(() => {
    const n = Number(totalAmount);
    const amountStr = n % 1 === 0 ? String(n) : n.toFixed(2);
    return t('checkout.payAmount').replace('{amount}', amountStr);
  }, [totalAmount, t]);

  if (!items.length) {
    return (
      <div className="store-layout">
        <div className="empty-state">{t('checkout.cartEmpty')}</div>
      </div>
    );
  }

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!items.length || !stripe || !elements) return;

    const inputKey = validateCheckoutInput(name, email, address);
    if (inputKey) {
      setError(t(inputKey));
      return;
    }
    if (!orderConsent) {
      setError(t('legal.checkoutConsentError'));
      return;
    }
    if (checkoutMfaEnabled && !checkoutMfa.trim()) {
      setError(t('checkout.mfaRequired'));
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

      const checkoutRes = await submitCheckout({
        name: safeName,
        email: safeEmail,
        address: safeAddress,
        processingConsent: true,
        mfaCode: checkoutMfaEnabled ? checkoutMfa.trim() : undefined,
        items: items.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
        })),
      });
      clearCart();
      const oid = checkoutRes.order?.id;
      navigate(
        oid != null
          ? `/?checkout=success&order=${encodeURIComponent(String(oid))}`
          : '/?checkout=success',
        { replace: true },
      );
    } catch (err: unknown) {
      setError(translateApiError(err, t));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="store-layout">
      <div className="checkout-layout">
        <form className="checkout-form" onSubmit={handleSubmit}>
          <h1 className="page-title">{t('checkout.title')}</h1>
          <p className="page-subtitle">{t('checkout.subtitle')}</p>

          <div className="form">
            <label className="form-label">
              {t('checkout.fullName')}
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
              {t('auth.email')}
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
              {t('checkout.shippingAddress')}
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

            <label className="form-label form-label-checkbox">
              <input
                type="checkbox"
                checked={orderConsent}
                onChange={(e) => setOrderConsent(e.target.checked)}
                required
              />
              <span>{t('legal.checkoutConsent')}</span>
            </label>

            {checkoutMfaEnabled ? (
              <label className="form-label">
                {t('checkout.mfaLabel')}
                <input
                  type="text"
                  className="form-input"
                  value={checkoutMfa}
                  onChange={(e) => setCheckoutMfa(e.target.value)}
                  autoComplete="one-time-code"
                  placeholder="123456 or backup code"
                />
              </label>
            ) : null}

            <div className="checkout-section-title">{t('checkout.paymentSection')}</div>
            <label className="form-label">
              {t('checkout.cardDetails')}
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
              {submitting ? t('checkout.processing') : payLabel}
            </button>
          </div>
        </form>

        <aside className="checkout-summary">
          <h2 className="cart-summary-title">{t('checkout.orderSummary')}</h2>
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
                      {t('checkout.qty')} {item.quantity}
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
            <span>{t('checkout.total')}</span>
            <span>{Number(Number(totalAmount) % 1 === 0 ? Number(totalAmount) : Number(totalAmount).toFixed(2))}DH</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
