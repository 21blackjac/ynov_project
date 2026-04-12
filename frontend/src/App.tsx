import './App.css';
import brandLogoUrl from './assets/brand-logo.svg?url';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { AuthenticateWithRedirectCallback } from '@clerk/clerk-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { I18nProvider, useI18n } from './context/I18nContext';
import { ToastProvider } from './context/ToastContext';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { AdminProductsPage } from './pages/AdminProductsPage';
import { CartProvider, useCart } from './context/CartContext';
import { ProductListPage } from './pages/ProductListPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { ProfilePage } from './pages/ProfilePage';
import { ServicesPage } from './pages/ServicesPage';
import { ContactPage } from './pages/ContactPage';
import { AdminOrdersPage } from './pages/AdminOrdersPage';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { CheckoutSuccessToast } from './components/CheckoutSuccessToast';
import { SessionExpiryWatcher } from './components/SessionExpiryWatcher';
import { AppFooter } from './components/AppFooter';
import { CookieBanner } from './components/CookieBanner';
import { PrivacyPolicyPage } from './pages/PrivacyPolicyPage';
import { LegalNoticePage } from './pages/LegalNoticePage';
import { getMfaStatus } from './api/auth';

function AdminMfaGate({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [ready, setReady] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user?.is_admin) {
      setReady(true);
      return;
    }
    let cancelled = false;
    void getMfaStatus()
      .then((s) => {
        if (cancelled) return;
        if (!s.enabled) {
          navigate('/profile', { replace: true, state: { highlightMfa: true } });
          return;
        }
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [user, navigate]);

  if (!ready) {
    return (
      <div className="centered">
        <div className="spinner" />
      </div>
    );
  }
  return <>{children}</>;
}

function ProtectedAdminShell({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="centered">
        <div className="spinner" />
      </div>
    );
  }

  if (!user || !user.is_admin) {
    return <Navigate to="/admin/login" replace />;
  }

  return <AdminMfaGate>{children}</AdminMfaGate>;
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="centered">
        <div className="spinner" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

/**
 * Admins are logged out if they leave the admin area for the public site — except `/profile`,
 * where MFA and account settings live (same API as normal users).
 */
function isAdminSessionAllowedPath(pathname: string): boolean {
  return pathname.startsWith('/admin') || pathname === '/profile';
}

function AdminAreaSessionGuard() {
  const { user, logout, loading } = useAuth();
  const location = useLocation();
  const isAdminUser = !!user?.is_admin;

  const expireAdminSessionIfLeavingAllowedZone = useCallback(() => {
    if (loading || !isAdminUser) {
      return;
    }
    const path = window.location.pathname;
    if (!isAdminSessionAllowedPath(path)) {
      logout();
    }
  }, [loading, isAdminUser, logout]);

  useEffect(() => {
    expireAdminSessionIfLeavingAllowedZone();
  }, [location.pathname, expireAdminSessionIfLeavingAllowedZone]);

  useEffect(() => {
    const handleHistoryOrRestore = () => {
      expireAdminSessionIfLeavingAllowedZone();
    };

    window.addEventListener('popstate', handleHistoryOrRestore);
    window.addEventListener('pageshow', handleHistoryOrRestore);
    return () => {
      window.removeEventListener('popstate', handleHistoryOrRestore);
      window.removeEventListener('pageshow', handleHistoryOrRestore);
    };
  }, [expireAdminSessionIfLeavingAllowedZone]);

  return null;
}

const LIGHT_MODE_HINT_KEY = 'light_mode_hint_seen';

function AppHeader() {
  const { user, logout } = useAuth();
  const { totalQuantity } = useCart();
  const { theme, setTheme } = useTheme();
  const { locale, setLocale, t } = useI18n();
  const [showLightHint, setShowLightHint] = useState(false);

  useEffect(() => {
    try {
      if (theme !== 'dark') {
        setShowLightHint(false);
        return;
      }
      setShowLightHint(localStorage.getItem(LIGHT_MODE_HINT_KEY) !== '1');
    } catch {
      setShowLightHint(false);
    }
  }, [theme]);

  function dismissLightHint() {
    try {
      localStorage.setItem(LIGHT_MODE_HINT_KEY, '1');
    } catch {
      /* ignore */
    }
    setShowLightHint(false);
  }

  function handleSetLight() {
    setTheme('light');
    dismissLightHint();
  }

  function handleLogout() {
    const ok = window.confirm(t('auth.logoutConfirm'));
    if (!ok) return;
    logout();
  }

  const cartQty = Math.max(0, Math.floor(Number(totalQuantity) || 0));
  const showCartBadge = cartQty >= 1;

  return (
    <header className="app-header">
      <div className="brand">
        <Link to="/" className="brand-link">
          <img src={brandLogoUrl} alt="" className="brand-logo" aria-hidden="true" />
          <span>Ytech Space</span>
        </Link>
      </div>
      <nav className="app-nav">
        {!user?.is_admin && (
          <>
            <Link to="/" className="app-nav-link">
              {t('nav.store')}
            </Link>
            <Link to="/services" className="app-nav-link">
              {t('nav.services')}
            </Link>
            <Link to="/contact" className="app-nav-link">
              {t('nav.contact')}
            </Link>
            <Link
              to="/cart"
              className={`app-nav-link app-nav-link--cart${showCartBadge ? ' app-nav-link--has-cart-items' : ''}`}
              data-cart-qty={cartQty}
            >
              <span className="app-nav-link__text">{t('nav.cart')}</span>
              {/* Never use `cartQty && <Badge/>` — when qty is 0, React prints "0". */}
              {showCartBadge ? (
                <span
                  className="cart-badge"
                  aria-label={t('nav.cartBadgeLabel').replace(
                    '{count}',
                    String(cartQty),
                  )}
                >
                  {cartQty}
                </span>
              ) : null}
            </Link>
          </>
        )}

        {user?.is_admin && (
          <>
            <Link to="/admin/dashboard" className="app-nav-link">
              {t('nav.dashboard')}
            </Link>
            <Link to="/admin/products" className="app-nav-link">
              {t('nav.products')}
            </Link>
            <Link to="/admin/orders" className="app-nav-link">
              {t('nav.orders')}
            </Link>
            <Link to="/admin/users" className="app-nav-link">
              {t('nav.users')}
            </Link>
          </>
        )}
      </nav>
      <div className="app-header-right">
        <div
          className={`theme-toggle-wrap${showLightHint ? ' theme-toggle-wrap--hint' : ''}`}
        >
          {showLightHint && (
            <div className="theme-light-hint" role="dialog" aria-labelledby="theme-hint-title">
              <p id="theme-hint-title" className="theme-light-hint__text">
                {t('theme.lightModeHint')}
              </p>
              <button
                type="button"
                className="theme-light-hint__dismiss"
                onClick={dismissLightHint}
              >
                {t('theme.dismissHint')}
              </button>
            </div>
          )}
          <div
            className={`theme-toggle${showLightHint ? ' theme-toggle--accent' : ''}`}
            role="group"
            aria-label={t('theme.label')}
          >
            {/* Light mode first: default entry & first focus in this group */}
            <button
              type="button"
              id="theme-light-button"
              className={`theme-btn theme-btn--light${theme === 'light' ? ' active' : ''}${showLightHint ? ' theme-btn--spotlight' : ''}`}
              onClick={handleSetLight}
              title={t('theme.light')}
              aria-pressed={theme === 'light'}
              aria-label={t('theme.light')}
            >
              <svg
                className="theme-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
            </button>
            <button
              type="button"
              className={`theme-btn theme-btn--dark${theme === 'dark' ? ' active' : ''}`}
              onClick={() => setTheme('dark')}
              title={t('theme.dark')}
              aria-pressed={theme === 'dark'}
              aria-label={t('theme.dark')}
            >
              <svg
                className="theme-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            </button>
          </div>
        </div>
        <div className="lang-toggle" role="group" aria-label={t('lang.label')}>
          <button
            type="button"
            className={`lang-btn ${locale === 'en' ? 'active' : ''}`}
            onClick={() => setLocale('en')}
            title="English"
            aria-pressed={locale === 'en'}
            aria-label="English"
          >
            {t('lang.en')}
          </button>
          <button
            type="button"
            className={`lang-btn ${locale === 'fr' ? 'active' : ''}`}
            onClick={() => setLocale('fr')}
            title="Français"
            aria-pressed={locale === 'fr'}
            aria-label="Français"
          >
            {t('lang.fr')}
          </button>
        </div>
        {user ? (
          <>
            <Link to="/profile" className="user-chip">
              {user.name} {user.is_admin ? t('nav.adminSuffix') : ''}
            </Link>
            <button className="secondary-button" onClick={handleLogout}>
              {t('nav.logout')}
            </button>
          </>
        ) : (
          <div className="app-auth-links">
            <Link to="/login" className="app-nav-link">
              {t('nav.signIn')}
            </Link>
            <Link to="/register" className="app-nav-link" style={{ marginLeft: '10px' }}>
              {t('nav.register')}
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}

function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <ToastProvider>
          <AuthProvider>
            <CartProvider>
              <BrowserRouter>
                <div className="app-shell">
                  <AdminAreaSessionGuard />
                  <AppHeader />
                  <SessionExpiryWatcher />
                  <CheckoutSuccessToast />
                  <main className="app-main">
                    <Routes>
                      <Route path="/" element={<ProductListPage />} />
                      <Route path="/services" element={<ServicesPage />} />
                      <Route path="/contact" element={<ContactPage />} />
                      <Route path="/privacy" element={<PrivacyPolicyPage />} />
                      <Route path="/legal" element={<LegalNoticePage />} />
                      <Route path="/product/:id" element={<ProductDetailPage />} />
                      <Route path="/cart" element={<CartPage />} />
                      <Route path="/checkout" element={<CheckoutPage />} />
                      <Route
                        path="/profile"
                        element={
                          <ProtectedRoute>
                            <ProfilePage />
                          </ProtectedRoute>
                        }
                      />
                      <Route path="/login" element={<LoginPage />} />
                      <Route path="/register" element={<RegisterPage />} />
                      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                      <Route path="/reset-password" element={<ResetPasswordPage />} />
                      <Route path="/sso-callback" element={<AuthenticateWithRedirectCallback />} />
                      <Route path="/admin/login" element={<AdminLoginPage />} />
                      <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
                      <Route
                        path="/admin/dashboard"
                        element={
                          <ProtectedAdminShell>
                            <AdminDashboardPage />
                          </ProtectedAdminShell>
                        }
                      />
                      <Route
                        path="/admin/products"
                        element={
                          <ProtectedAdminShell>
                            <AdminProductsPage />
                          </ProtectedAdminShell>
                        }
                      />
                      <Route
                        path="/admin/orders"
                        element={
                          <ProtectedAdminShell>
                            <AdminOrdersPage />
                          </ProtectedAdminShell>
                        }
                      />
                      <Route
                        path="/admin/users"
                        element={
                          <ProtectedAdminShell>
                            <AdminUsersPage />
                          </ProtectedAdminShell>
                        }
                      />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </main>
                  <AppFooter />
                  <CookieBanner />
                </div>
              </BrowserRouter>
            </CartProvider>
          </AuthProvider>
        </ToastProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

export default App;
