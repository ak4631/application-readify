import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react';
import type { CustomerSession as Session } from '../lib/customer-auth-client';
import { supabase } from '../lib/supabase';
import { invalidateReads } from '../lib/readCache';

export type Profile = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  role: string;
  is_active: boolean;
};

type AuthContextValue = {
  session: Session | null;
  initializing: boolean;
  profile: Profile | null;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({
  session: null,
  initializing: true,
  profile: null,
  refreshProfile: async () => {},
});

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);

  const loadProfile = async (userId: string) => {
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, avatar_url, role, is_active')
      .eq('id', userId)
      .single();

    setProfile((data as Profile) ?? null);
  };

  useEffect(() => {
    let active = true;
    let authChanged = false;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active || authChanged) return;
        setSession(data.session);
        setInitializing(false);
      })
      .catch(() => {
        if (active) setInitializing(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (!active) return;
      authChanged = true;
      setSession(newSession);
      setInitializing(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    let active = true;
    invalidateReads();
    setProfile(null);
    if (userId) {
      // Defer profile work until after the authentication state update.
      Promise.resolve(
        supabase
          .from('profiles')
          .select('id, full_name, avatar_url, role, is_active')
          .eq('id', userId)
          .single(),
      )
        .then(({ data }) => {
          if (active) setProfile((data as Profile) ?? null);
        })
        .catch(() => {
          /* Profile failures must not prevent browsing. */
        });
    }
    return () => {
      active = false;
    };
  }, [userId]);

  const refreshProfile = async () => {
    invalidateReads();
    if (session) {
      await loadProfile(session.user.id);
    }
  };

  return (
    <AuthContext.Provider
      value={{ session, initializing, profile, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
