import {
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import {
  fetchMe,
  login as apiLogin,
  adminLogin as apiAdminLogin,
  verifyLoginMfa as apiVerifyLoginMfa,
  verifyAdminLoginMfa as apiVerifyAdminLoginMfa,
  register as apiRegister,
  updateProfile as apiUpdateProfile,
  deleteMyAccount as apiDeleteMyAccount,
} from '../api/auth';
import type {
  User,
  UpdateProfilePayload,
  MfaChallengeResponse,
  LoginResponse,
} from '../api/auth';
import {
  setAuthToken,
  refreshAccessToken,
  logoutApi,
} from '../api/client';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<MfaChallengeResponse | null>;
  adminLogin: (email: string, password: string) => Promise<MfaChallengeResponse | null>;
  verifyLoginMfa: (mfaToken: string, code: string) => Promise<void>;
  verifyAdminLoginMfa: (mfaToken: string, code: string) => Promise<void>;
  register: (
    name: string,
    email: string,
    password: string,
    acceptPrivacyPolicy: boolean,
  ) => Promise<void>;
  logout: () => void;
  updateProfile: (payload: UpdateProfilePayload) => Promise<void>;
  deleteAccount: (confirmEmail: string) => Promise<void>;
  /** Set access token from Clerk exchange (refresh cookie is set by the same response). */
  setSessionFromToken: (accessToken: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function isMfaChallenge(res: LoginResponse): res is MfaChallengeResponse {
  return 'mfaRequired' in res && res.mfaRequired;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function init() {
      try {
        const ok = await refreshAccessToken();
        if (!ok) {
          if (isMounted) setLoading(false);
          return;
        }
        const me = await fetchMe();
        if (isMounted) {
          setUser(me.user);
        }
      } catch {
        // ignore — unauthenticated or session invalid
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }
    void init();
    return () => {
      isMounted = false;
    };
  }, []);

  async function handleLogin(email: string, password: string) {
    setError(null);
    try {
      const res = await apiLogin(email, password);
      if (isMfaChallenge(res)) {
        return res;
      }
      setAuthToken(res.accessToken);
      setUser(res.user);
      return null;
    } catch (err: unknown) {
      void logoutApi();
      setUser(null);
      setError(err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : 'Login failed');
      throw err;
    }
  }

  async function handleRegister(
    name: string,
    email: string,
    password: string,
    acceptPrivacyPolicy: boolean,
  ) {
    setError(null);
    try {
      await apiRegister(name, email, password, acceptPrivacyPolicy);
    } catch (err: unknown) {
      setUser(null);
      setError(err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : 'Registration failed');
      throw err;
    }
  }

  async function handleAdminLogin(email: string, password: string) {
    setError(null);
    try {
      const res = await apiAdminLogin(email, password);
      if (isMfaChallenge(res)) {
        return res;
      }
      setAuthToken(res.accessToken);
      setUser(res.user);
      return null;
    } catch (err: unknown) {
      void logoutApi();
      setUser(null);
      setError(err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : 'Admin login failed');
      throw err;
    }
  }

  async function handleVerifyLoginMfa(mfaToken: string, code: string) {
    setError(null);
    try {
      const res = await apiVerifyLoginMfa(mfaToken, code);
      setAuthToken(res.accessToken);
      setUser(res.user);
    } catch (err: unknown) {
      void logoutApi();
      setUser(null);
      setError(err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : 'Login failed');
      throw err;
    }
  }

  async function handleVerifyAdminLoginMfa(mfaToken: string, code: string) {
    setError(null);
    try {
      const res = await apiVerifyAdminLoginMfa(mfaToken, code);
      setAuthToken(res.accessToken);
      setUser(res.user);
    } catch (err: unknown) {
      void logoutApi();
      setUser(null);
      setError(err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : 'Admin login failed');
      throw err;
    }
  }

  async function handleUpdateProfile(payload: UpdateProfilePayload) {
    setError(null);
    try {
      const res = await apiUpdateProfile(payload);
      setUser(res.user);
    } catch (err: unknown) {
      setError(err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : 'Profile update failed');
      throw err;
    }
  }

  async function handleDeleteAccount(confirmEmail: string) {
    setError(null);
    try {
      await apiDeleteMyAccount(confirmEmail);
      await logoutApi();
      setUser(null);
    } catch (err: unknown) {
      setError(
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Delete account failed',
      );
      throw err;
    }
  }

  function logout() {
    void logoutApi();
    setUser(null);
    setError(null);
  }

  const value: AuthContextValue = {
    user,
    loading,
    error,
    login: handleLogin,
    adminLogin: handleAdminLogin,
    verifyLoginMfa: handleVerifyLoginMfa,
    verifyAdminLoginMfa: handleVerifyAdminLoginMfa,
    register: handleRegister,
    logout,
    updateProfile: handleUpdateProfile,
    deleteAccount: handleDeleteAccount,
    setSessionFromToken: async (accessToken: string) => {
      setError(null);
      try {
        setAuthToken(accessToken);
        const me = await fetchMe();
        setUser(me.user);
      } catch {
        setAuthToken(null);
        setUser(null);
      }
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
