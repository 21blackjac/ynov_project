import { useCallback, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useI18n } from '../context/I18nContext';

const AUTO_DISMISS_MS = 12_000;

export function CheckoutSuccessToast() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { t } = useI18n();
  const show = searchParams.get('checkout') === 'success';

  const dismiss = useCallback(() => {
    const next = new URLSearchParams(searchParams);
    next.delete('checkout');
    next.delete('order');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!show) return;
    const id = window.setTimeout(dismiss, AUTO_DISMISS_MS);
    return () => window.clearTimeout(id);
  }, [show, dismiss]);

  if (!show) return null;

  const orderId = searchParams.get('order');
  const successText = orderId
    ? t('checkout.successToastWithOrder').replace('{order}', orderId)
    : t('checkout.successToast');

  return (
    <div className="checkout-success-toast" role="status">
      <div className="checkout-success-toast__inner">
        <div className="checkout-success-toast__icon" aria-hidden>
          <svg viewBox="0 0 24 24" fill="none" width="1.35em" height="1.35em">
            <path
              d="M9 12.5l2.5 2.5L15 10"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.8" opacity="0.35" />
          </svg>
        </div>
        <p className="checkout-success-toast__text">{successText}</p>
        <button
          type="button"
          className="checkout-success-toast__close"
          onClick={dismiss}
          aria-label={t('checkout.successDismiss')}
        >
          ×
        </button>
      </div>
    </div>
  );
}
