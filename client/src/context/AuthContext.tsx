import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { api, setApiAuthHooks } from '../lib/api';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { RuntimeConfig, User } from '../types';

const LOCAL_TOKEN_KEY = 'travelmate_ai_access_token';

interface AuthResult {
  emailConfirmationRequired?: boolean;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  runtimeConfig: RuntimeConfig | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName?: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [runtimeConfig, setRuntimeConfig] = useState<RuntimeConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const tokenRef = useRef<string | null>(null);

  const applySession = useCallback((nextUser: User | null, nextToken: string | null, persist = true) => {
    tokenRef.current = nextToken;
    setToken(nextToken);
    setUser(nextUser);
    if (persist) {
      if (nextToken) {
        localStorage.setItem(LOCAL_TOKEN_KEY, nextToken);
      } else {
        localStorage.removeItem(LOCAL_TOKEN_KEY);
      }
    }
  }, []);

  const clearLocalSession = useCallback(() => {
    applySession(null, null, true);
  }, [applySession]);

  useEffect(() => {
    setApiAuthHooks(() => tokenRef.current, clearLocalSession);
  }, [clearLocalSession]);

  useEffect(() => {
    let active = true;
    let unsubscribeAuth: (() => void) | null = null;

    async function bootstrap() {
      try {
        const cfg = await api.getConfig().catch(() => ({
          auth_mode: isSupabaseConfigured ? 'supabase' : 'local',
          storage_mode: isSupabaseConfigured ? 'supabase' : 'local',
          ai_mode: 'mock',
        }) as RuntimeConfig);
        if (active) setRuntimeConfig(cfg);

        if (isSupabaseConfigured && supabase && cfg.auth_mode === 'supabase') {
          const { data } = await supabase.auth.getSession();
          const session = data.session;
          if (active && session?.access_token && session.user) {
            applySession(
              {
                id: session.user.id,
                email: session.user.email || '',
                full_name:
                  (session.user.user_metadata?.full_name as string | undefined) ||
                  session.user.email?.split('@')[0] ||
                  'Traveler',
                created_at: session.user.created_at,
              },
              session.access_token,
              false
            );
          }

          const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
            if (!active) return;
            if (nextSession?.access_token && nextSession.user) {
              applySession(
                {
                  id: nextSession.user.id,
                  email: nextSession.user.email || '',
                  full_name:
                    (nextSession.user.user_metadata?.full_name as string | undefined) ||
                    nextSession.user.email?.split('@')[0] ||
                    'Traveler',
                  created_at: nextSession.user.created_at,
                },
                nextSession.access_token,
                false
              );
            } else {
              applySession(null, null, false);
            }
          });
          unsubscribeAuth = () => authListener.subscription.unsubscribe();
        } else {
          const storedToken = localStorage.getItem(LOCAL_TOKEN_KEY);
          if (storedToken) {
            tokenRef.current = storedToken;
            try {
              const me = await api.getMe();
              if (active) applySession(me.user, storedToken, true);
            } catch {
              if (active) applySession(null, null, true);
            }
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    bootstrap();
    return () => {
      active = false;
      if (unsubscribeAuth) unsubscribeAuth();
    };
  }, [applySession]);

  const useSupabaseAuth = Boolean(
    isSupabaseConfigured && supabase && runtimeConfig?.auth_mode === 'supabase'
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (useSupabaseAuth && supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw new Error(error.message);
        if (!data.session?.access_token || !data.user) {
          throw new Error('Could not establish session. Please try again.');
        }
        applySession(
          {
            id: data.user.id,
            email: data.user.email || email,
            full_name:
              (data.user.user_metadata?.full_name as string | undefined) ||
              email.split('@')[0],
          },
          data.session.access_token,
          false
        );
        return;
      }

      const res = await api.localSignIn({ email, password });
      applySession(res.user, res.access_token, true);
    },
    [useSupabaseAuth, applySession]
  );

  const signUp = useCallback(
    async (email: string, password: string, fullName?: string): Promise<AuthResult> => {
      if (useSupabaseAuth && supabase) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName || email.split('@')[0] } },
        });
        if (error) throw new Error(error.message);
        if (!data.session?.access_token || !data.user) {
          return { emailConfirmationRequired: true };
        }
        applySession(
          {
            id: data.user.id,
            email: data.user.email || email,
            full_name: fullName || email.split('@')[0],
          },
          data.session.access_token,
          false
        );
        return { emailConfirmationRequired: false };
      }

      const res = await api.localSignUp({ email, password, full_name: fullName });
      applySession(res.user, res.access_token, true);
      return { emailConfirmationRequired: false };
    },
    [useSupabaseAuth, applySession]
  );

  const signOut = useCallback(async () => {
    try {
      if (useSupabaseAuth && supabase) {
        await supabase.auth.signOut();
      } else if (tokenRef.current) {
        await api.localLogout().catch(() => {});
      }
    } finally {
      applySession(null, null, true);
    }
  }, [useSupabaseAuth, applySession]);

  return (
    <AuthContext.Provider value={{ user, token, runtimeConfig, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
