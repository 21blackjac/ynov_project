import { evaluatePasswordStrength } from '../utils/passwordStrength';
import type { MessageKey } from '../locales/messages';
import { useI18n } from '../context/I18nContext';

type Props = {
  password: string;
};

export function PasswordStrengthMeter({ password }: Props) {
  const { t } = useI18n();
  const result = evaluatePasswordStrength(password);

  if (!password) {
    return null;
  }

  const active = result.score;
  const barClass =
    active <= 1
      ? 'password-strength-meter__fill--weak'
      : active === 2
        ? 'password-strength-meter__fill--fair'
        : active === 3
          ? 'password-strength-meter__fill--good'
          : 'password-strength-meter__fill--strong';

  const label = result.labelKey ? t(result.labelKey as MessageKey) : '';
  const suggestionText = result.suggestionKeys
    .map((k) => t(k as MessageKey))
    .join(', ');

  return (
    <div
      className="password-strength-meter"
      role="status"
      aria-live="polite"
      aria-label={`${t('pwd.ariaPrefix')} ${label}`}
    >
      <div className="password-strength-meter__track" aria-hidden>
        <div
          className={`password-strength-meter__fill ${barClass}`}
          style={{ width: `${result.percent}%` }}
        />
      </div>
      <div className="password-strength-meter__row">
        <span className={`password-strength-meter__label password-strength-meter__label--${active}`}>
          {label}
        </span>
        {result.suggestionKeys.length > 0 && (
          <span className="password-strength-meter__hint">
            {t('pwd.tipPrefix')}
            {suggestionText}
          </span>
        )}
      </div>
    </div>
  );
}
