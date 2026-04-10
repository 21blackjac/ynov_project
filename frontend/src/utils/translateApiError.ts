import type { ApiError } from '../api/client';
import type { MessageKey } from '../locales/messages';

const EXACT: Partial<Record<string, MessageKey>> = {
  'Request failed': 'errors.requestFailed',
  'Validation failed': 'errors.validationFailed',
  'Checkout failed. Please check your details and try again.': 'errors.checkoutFailed',
  'Payment failed': 'errors.paymentFailed',
  'Payment element not found': 'errors.paymentElementMissing',

  'Name is required': 'errors.api.nameRequired',
  'Name is too long': 'errors.api.nameTooLong',
  'Name contains forbidden characters': 'errors.api.nameForbiddenChars',
  'Name must contain letters only': 'errors.api.nameLettersOnly',
  'Valid email is required': 'errors.api.emailInvalid',
  'Email is too long': 'errors.api.emailTooLong',
  'Email contains forbidden characters': 'errors.api.emailForbiddenChars',
  'Shipping address is required': 'errors.api.addressRequired',
  'Shipping address is too long': 'errors.api.addressTooLong',
  'Shipping address contains forbidden characters': 'errors.api.addressForbiddenChars',
  'At least one item is required': 'errors.api.itemsRequired',
  'Some products are no longer available': 'errors.api.productsUnavailable',
  'Payments service is not configured': 'errors.api.paymentsNotConfigured',
  'Invalid items': 'errors.api.invalidItems',
  'Invalid product ids': 'errors.api.invalidProductIds',
  'Invalid item or insufficient stock': 'errors.api.invalidItemOrStock',
  'Amount must be greater than zero': 'errors.api.amountZero',

  'Login failed': 'errors.auth.loginFailed',
  'Registration failed': 'errors.auth.registerFailed',
  'Admin login failed': 'errors.auth.adminLoginFailed',
  'Profile update failed': 'errors.auth.profileUpdateFailed',
  'Invalid credentials': 'errors.auth.invalidCredentials',
  'Invalid email or password': 'errors.auth.invalidEmailOrPassword',
  'Email is already registered': 'errors.auth.emailTaken',
  'Password must be at least 6 characters': 'errors.auth.passwordMinRegister',
  'Password is too weak. Use at least a medium strength password':
    'errors.auth.passwordTooWeak',
  'Invalid email': 'errors.auth.invalidEmail',
  'Name must be at least 2 characters': 'errors.auth.nameMinRegister',
  'Too many login attempts, please try again later': 'errors.auth.rateLimitLogin',
  'Too many admin login attempts, please try again later': 'errors.auth.rateLimitAdmin',
  'Admin access only': 'errors.auth.adminOnly',
  'User not found': 'errors.auth.userNotFound',
  'Current password is incorrect': 'errors.auth.currentPasswordWrong',
  'Current password is required to change password': 'errors.auth.currentPasswordRequired',
  'No valid fields to update': 'errors.auth.noFieldsToUpdate',
  'New password must be at least 6 characters': 'errors.auth.newPasswordMin',

  'Privacy policy acceptance is required': 'errors.api.privacyRequired',
  'Order processing consent is required': 'errors.api.orderConsentRequired',
  'Contact form consent is required': 'errors.api.contactConsentRequired',
  'Confirmation email does not match account email': 'errors.auth.emailConfirmMismatch',
  'Admin accounts cannot be deleted through this interface':
    'errors.auth.adminDeleteBlocked',
  'Too many data requests, please try again later': 'errors.auth.dataRequestsRateLimit',

  'Missing Clerk session token': 'errors.auth.clerkMissingToken',
  'Invalid Clerk session token': 'errors.auth.clerkInvalidToken',
  'Clerk secret key is not configured': 'errors.auth.clerkServerNotConfigured',
  'Email must be verified with provider': 'errors.auth.clerkEmailNotVerified',
  'Clerk token does not contain an email': 'errors.auth.clerkNoEmailInToken',
  'Account already linked to another identity provider':
    'errors.auth.clerkAccountLinkedElsewhere',
  'Invalid MFA request': 'errors.auth.mfaInvalidRequest',
  'Invalid or expired MFA session': 'errors.auth.mfaInvalidSession',
  'MFA is not enabled for this account': 'errors.auth.mfaNotEnabled',
  'Invalid authentication code': 'errors.auth.mfaInvalidCode',
  'Invalid authentication or backup code': 'errors.auth.mfaInvalidOrBackupCode',
  'Authentication code is required': 'errors.auth.mfaCodeRequired',
  'Authentication code is required for this action': 'errors.auth.mfaStepUpRequired',
  'MFA setup has not been started': 'errors.auth.mfaSetupNotStarted',
  'MFA is not available yet on this server': 'errors.auth.mfaNotAvailable',
  'Invalid or missing CSRF token': 'errors.auth.csrfInvalid',
  'Administrators must enable multi-factor authentication before using the admin console. Open Profile to set up MFA.':
    'errors.auth.adminMfaRequired',
  'Current password is required to disable MFA': 'errors.auth.mfaDisablePasswordRequired',
};

/**
 * Maps known API / Stripe English messages to translated strings.
 */
export function translateApiError(
  err: unknown,
  t: (key: MessageKey) => string,
): string {
  const e = err as Partial<ApiError> & { message?: string };
  const raw = String(e?.errors?.[0] ?? e?.message ?? '').trim();
  if (!raw) return t('errors.requestFailed');

  const exact = EXACT[raw];
  if (exact) return t(exact);

  let m = raw.match(/^Maximum (\d+) items per order$/);
  if (m) return t('errors.api.maxItemsPerOrder').replace('{max}', m[1]);

  m = raw.match(/^Quantity per item cannot exceed (\d+)$/);
  if (m) return t('errors.api.maxQuantity').replace('{max}', m[1]);

  m = raw.match(/^Product (\d+) not found$/);
  if (m) return t('errors.api.productNotFound').replace('{id}', m[1]);

  m = raw.match(/^Insufficient stock for product (.+)$/);
  if (m) return t('errors.api.insufficientStock').replace('{name}', m[1]);

  m = raw.match(/^Product (.+) has invalid price configuration$/);
  if (m) return t('errors.api.invalidPrice').replace('{name}', m[1]);

  return raw;
}
