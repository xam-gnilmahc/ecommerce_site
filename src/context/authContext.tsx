import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '../supaBaseClient';
import recalcUserInterest from '../services/recalcUserInterest';
import populateUserRecommendations from '../services/populateUserRecommendations';
import { useNavigate } from 'react-router-dom';
import Pusher from 'pusher-js';
import { PUSHER_APP_KEY, PUSHER_CLUSTER } from '../config/env';
import { useVisitorCookie, VisitorData } from '../hooks/useVisitorCookie';

interface User {
  id: string;
  email?: string;
  full_name?: string;
  name?: string;
  picture?: string;
}

interface AuthContextType {
  user: User | null;
  authLoading: boolean;
  logout: () => Promise<void>;
  visitor: VisitorData | null;
  trackProduct: (productId: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const navigate = useNavigate();

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [addressChecked, setAddressChecked] = useState<boolean>(false);

  const { visitor, trackProduct } = useVisitorCookie(user?.id);

  const pusher = new Pusher(PUSHER_APP_KEY, {
    cluster: PUSHER_CLUSTER,
    encrypted: true,
  } as ConstructorParameters<typeof Pusher>[1]);

  useEffect(() => {
    if (!user?.id) return;
    const channel = pusher.subscribe(`user.${user.id}`);
    return () => {
      pusher.unsubscribe(`user-${user.id}`);
    };
  }, [user?.id]);

  const handleUserInSupabase = async (authenticatedUser: User) => {
    try {
      const { data } = await supabase
        .from('users')
        .select('*')
        .eq('email', authenticatedUser.email || '')
        .single();

      if (!data) {
        const { error: insertError } = await supabase.from('users').insert([
          {
            id: authenticatedUser.id,
            email: authenticatedUser.email || 'null',
            name: authenticatedUser.full_name || 'null',
            created_at: new Date(),
            profile: authenticatedUser.picture || null,
          },
        ]);
      } else {
        const { error: updateError } = await supabase
          .from('users')
          .update({
            email: authenticatedUser.email,
            name: authenticatedUser.full_name,
            profile: authenticatedUser.picture || null,
          })
          .eq('email', authenticatedUser.email || '');
      }
    } catch (error) {
    }
  };

  useEffect(() => {
    const initSession = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session) {
          const userData: User = { ...session.user.user_metadata, id: session.user.id };
          setUser(userData);
          handleUserInSupabase(userData);
        }
      } catch (err) {
      } finally {
        setAuthLoading(false);
      }
    };

    initSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session) {
        const userData: User = { ...session.user.user_metadata, id: session.user.id };
        setUser(userData);
        handleUserInSupabase(userData);
      } else {
        setUser(null);
      }
      setAuthLoading(false);
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user?.id || addressChecked) return;

    const checkAddress = async () => {
      const { data, error } = await supabase
        .from('shipping_addresses')
        .select('id')
        .eq('user_id', user.id)
        .limit(1);

      setAddressChecked(true);

      if (error) {
        return;
      }
      if (!data || data.length === 0) {
        const currentPath = window.location.pathname;
        if (currentPath !== '/add-address' && currentPath !== '/checkout') {
          navigate('/add-address');
        }
      }
    };

    checkAddress();
  }, [user?.id, addressChecked, navigate]);

  useEffect(() => {
    if (!user?.id) return undefined;
    let running = false,
      cancelled = false;
    const runRecalc = async () => {
      if (running || cancelled) return;
      running = true;
      try {
        await recalcUserInterest(user.id);
      } catch (err) {
      } finally {
        running = false;
      }
    };
    const intervalId = setInterval(() => {
      void runRecalc();
    }, 30 * 1000);
    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return undefined;
    let running = false,
      cancelled = false;
    const runRecalc = async () => {
      if (running || cancelled) return;
      running = true;
      try {
        await populateUserRecommendations(user.id);
      } catch (err) {
      } finally {
        running = false;
      }
    };
    const intervalId = setInterval(() => {
      void runRecalc();
    }, 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [user?.id]);

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setAddressChecked(false);
    navigate('/login');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        logout,
        visitor,
        trackProduct,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
