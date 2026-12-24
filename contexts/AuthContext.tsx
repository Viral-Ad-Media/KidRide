import React, { createContext, useContext, useEffect, useState } from 'react';
import { Child, User, UserRole } from '../types';
import {
  ApiError,
  SESSION_ENDED_EVENT,
  apiRequest,
  clearStoredToken,
  getStoredToken,
  mapChild,
  revokeSession,
  mapUser,
  setStoredToken
} from '../services/api';
import { clearSavedPlaces } from '../services/savedPlaces';

const USER_STORAGE_KEY = 'kidride_user';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload extends LoginPayload {
  name: string;
  role?: UserRole;
  acceptTerms: boolean;
}

interface DriverApplicationPayload {
  documents?: Record<string, string>;
  phone?: string;
  licenseExpiresOn?: string;
  insuranceExpiresOn?: string;
  vehicle?: {
    make?: string;
    model?: string;
    year?: string;
    color?: string;
    plate?: string;
    plateState?: string;
    vin?: string;
  };
  make?: string;
  model?: string;
  year?: string;
  color?: string;
  plate?: string;
}

interface AuthContextType {
  user: User | null;
  isHydrating: boolean;
  login: (payload: LoginPayload) => Promise<User>;
  /** Resolves to null when a code was emailed: finish with verifyCode. */
  register: (payload: RegisterPayload) => Promise<User | null>;
  /** Emails a one-time code, to sign in without a password or confirm a new account. */
  requestCode: (email: string) => Promise<void>;
  verifyCode: (payload: { email: string; code: string; password?: string }) => Promise<User>;
  logout: () => void;
  deleteAccount: (password: string) => Promise<void>;
  submitDriverApplication: (payload?: DriverApplicationPayload) => Promise<void>;
  addChild: (child: Child) => Promise<void>;
  /** Re-reads the account from the server, e.g. to pick up a driver review decision. */
  refreshUser: () => Promise<User | null>;
  updateChild: (id: string, updates: { name: string; age: number; notes?: string }) => Promise<void>;
  removeChild: (id: string) => Promise<void>;
  updateProfile: (updates: { name?: string; phone?: string; notifyEmail?: boolean }) => Promise<User>;
}

type AuthResponse = Record<string, unknown> & { token?: string; requiresEmailVerification?: boolean };

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

const readStoredUser = (): User | null => {
  if (typeof window === 'undefined') {
    return null;
  }

  const rawUser = window.localStorage.getItem(USER_STORAGE_KEY);
  if (!rawUser) {
    return null;
  }

  try {
    return mapUser(JSON.parse(rawUser));
  } catch {
    window.localStorage.removeItem(USER_STORAGE_KEY);
    return null;
  }
};

export const getDefaultRouteForUser = (user: User): string => {
  if (user.role === UserRole.ADMIN) {
    return '/admin';
  }

  if (user.role === UserRole.DRIVER) {
    if (user.driverApplicationStatus !== 'approved' || !user.isVerifiedDriver) {
      return '/driver-signup';
    }

    return '/driver-dashboard';
  }

  return '/dashboard';
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isHydrating, setIsHydrating] = useState(true);

  const persistUser = (nextUser: User, token?: string | null) => {
    setUser(nextUser);

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
    }

    if (token === null) {
      clearStoredToken();
      return;
    }

    if (token) {
      setStoredToken(token);
    }
  };

  const clearSession = () => {
    clearSavedPlaces();
    setUser(null);

    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(USER_STORAGE_KEY);
    }

    clearStoredToken();
  };

  const finalizeAuthentication = (response: AuthResponse): User => {
    const token = typeof response.token === 'string' ? response.token : null;
    if (!token) {
      throw new Error('Authentication response did not include a token.');
    }

    const mappedUser = mapUser(response);
    persistUser(mappedUser, token);
    return mappedUser;
  };

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      clearSession();
      setIsHydrating(false);
      return;
    }

    const storedUser = readStoredUser();
    if (storedUser) {
      setUser(storedUser);
    }

    let isMounted = true;

    const hydrateUser = async () => {
      try {
        const me = await apiRequest<Record<string, unknown>>('/auth/me', { token });
        if (!isMounted) {
          return;
        }

        persistUser(mapUser(me), token);
      } catch (error) {
        // Only an auth rejection invalidates the session; offline, timeouts and
        // 5xx/429 keep the stored user so the app still opens.
        if (isMounted && error instanceof ApiError && error.status === 401) {
          clearSession();
        }
      } finally {
        if (isMounted) {
          setIsHydrating(false);
        }
      }
    };

    void hydrateUser();

    return () => {
      isMounted = false;
    };
  }, []);

  // The API reports a blocked account or revoked session; sign out locally too.
  useEffect(() => {
    const endSession = () => clearSession();
    window.addEventListener(SESSION_ENDED_EVENT, endSession);
    return () => window.removeEventListener(SESSION_ENDED_EVENT, endSession);
  }, []);

  const login = async ({ email, password }: LoginPayload) => {
    const authResult = await apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: {
        email: normalizeEmail(email),
        password
      }
    });

    return finalizeAuthentication(authResult);
  };

  const register = async ({ name, email, password, role = UserRole.PARENT, acceptTerms }: RegisterPayload) => {
    const authResult = await apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: {
        name: name.trim(),
        email: normalizeEmail(email),
        password,
        role,
        acceptTerms
      }
    });

    if (authResult.requiresEmailVerification) {
      return null;
    }

    return finalizeAuthentication(authResult);
  };

  const requestCode = async (email: string) => {
    await apiRequest('/auth/send-code', { method: 'POST', body: { email: normalizeEmail(email) } });
  };

  const verifyCode = async ({ email, code, password }: { email: string; code: string; password?: string }) => (
    finalizeAuthentication(await apiRequest<AuthResponse>('/auth/verify-code', {
      method: 'POST',
      body: { email: normalizeEmail(email), code, ...(password ? { password } : {}) }
    }))
  );

  const logout = () => {
    const token = getStoredToken();
    // Clear locally first so logout never waits on the network; the server call
    // revokes the token on every device and is best-effort.
    clearSession();
    if (token) {
      void revokeSession(token).catch(() => undefined);
    }
  };

  // Deletes (anonymises) the account on the server, then signs out locally.
  const deleteAccount = async (password: string) => {
    const token = getStoredToken();
    if (!token) throw new Error('You must be logged in to delete your account.');
    await apiRequest<{ deleted: boolean }>('/account', { method: 'DELETE', token, body: { password } });
    clearSession();
  };

  const submitDriverApplication = async (payload?: DriverApplicationPayload) => {
    const token = getStoredToken();
    if (!token) {
      throw new Error('You must be logged in to submit a driver application.');
    }

    const currentUser = user ?? readStoredUser();
    const incomingVehicle = payload?.vehicle ?? {
      make: payload?.make,
      model: payload?.model,
      year: payload?.year,
      color: payload?.color,
      plate: payload?.plate
    };

    const response = await apiRequest<{ user?: Record<string, unknown> }>('/users/driver-application', {
      method: 'POST',
      token,
      body: {
        phone: payload?.phone,
        vehicle: incomingVehicle,
        documents: payload?.documents,
        licenseExpiresOn: payload?.licenseExpiresOn,
        insuranceExpiresOn: payload?.insuranceExpiresOn
      }
    });

    const updatedUser = mapUser(response.user || currentUser || {});
    persistUser(updatedUser, token);
  };

  const replaceChildren = (response: { children?: unknown[] }, token: string) => {
    const currentUser = user ?? readStoredUser();
    if (!currentUser) return;
    persistUser({ ...currentUser, children: Array.isArray(response.children) ? response.children.map(mapChild) : currentUser.children }, token);
  };

  const updateChild = async (id: string, updates: { name: string; age: number; notes?: string }) => {
    const token = getStoredToken();
    if (!token) throw new Error('You must be logged in to edit a child.');
    replaceChildren(await apiRequest<{ children?: unknown[] }>(`/users/children/${encodeURIComponent(id)}`, { method: 'PUT', token, body: updates }), token);
  };

  const removeChild = async (id: string) => {
    const token = getStoredToken();
    if (!token) throw new Error('You must be logged in to remove a child.');
    replaceChildren(await apiRequest<{ children?: unknown[] }>(`/users/children/${encodeURIComponent(id)}`, { method: 'DELETE', token }), token);
  };

  const refreshUser = async () => {
    const token = getStoredToken();
    if (!token) return null;
    const me = await apiRequest<Record<string, unknown>>('/auth/me', { token });
    const nextUser = mapUser(me);
    persistUser(nextUser, token);
    return nextUser;
  };

  const updateProfile = async (updates: { name?: string; phone?: string; notifyEmail?: boolean }) => {
    const token = getStoredToken();
    if (!token) throw new Error('You must be logged in to update your profile.');
    const response = await apiRequest<Record<string, unknown>>('/users/profile', { method: 'PUT', token, body: updates });
    const mapped = mapUser(response);
    // Keep children from the session if the response omits them.
    const nextUser = { ...mapped, children: mapped.children?.length ? mapped.children : (user?.children || []) };
    persistUser(nextUser, token);
    return nextUser;
  };

  const addChild = async (child: Child) => {
    const token = getStoredToken();
    if (!token) {
      throw new Error('You must be logged in to add a child.');
    }

    const currentUser = user ?? readStoredUser();
    if (!currentUser) {
      throw new Error('Unable to resolve the current user. Please log in again.');
    }

    const response = await apiRequest<{ child?: unknown; children?: unknown[] }>('/users/children', {
      method: 'POST',
      token,
      body: {
        name: child.name,
        age: child.age,
        notes: child.notes,
        photoUrl: child.photoUrl
      }
    });

    const nextChildren = Array.isArray(response.children)
      ? response.children.map(mapChild)
      : [...(currentUser.children || []), mapChild(response.child || child)];

    const updatedUser: User = {
      ...currentUser,
      children: nextChildren
    };

    persistUser(updatedUser, token);
  };

  return (
    <AuthContext.Provider value={{ user, isHydrating, login, register, requestCode, verifyCode, logout, deleteAccount, submitDriverApplication, addChild, refreshUser, updateProfile, updateChild, removeChild }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
