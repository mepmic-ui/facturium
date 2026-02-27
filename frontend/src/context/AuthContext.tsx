import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthUser, getCurrentUser, login as apiLogin, register as apiRegister, logout as apiLogout, exchangeSession, setAuthToken, LoginData, RegisterData } from '../services/api';

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  login: (data: LoginData) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  loginWithGoogle: () => void;
  handleOAuthCallback: (sessionId: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (user: AuthUser) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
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
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      // Check for stored token
      const storedToken = await AsyncStorage.getItem('session_token');
      if (storedToken) {
        setAuthToken(storedToken);
        const userData = await getCurrentUser();
        if (userData) {
          setUser(userData);
        } else {
          await AsyncStorage.removeItem('session_token');
          setAuthToken(null);
        }
      }
    } catch (error) {
      console.error('Auth check error:', error);
    } finally {
      setLoading(false);
    }
  };

  const login = async (data: LoginData) => {
    const userData = await apiLogin(data);
    if (userData.session_token) {
      await AsyncStorage.setItem('session_token', userData.session_token);
    }
    setUser(userData);
  };

  const register = async (data: RegisterData) => {
    const userData = await apiRegister(data);
    if (userData.session_token) {
      await AsyncStorage.setItem('session_token', userData.session_token);
    }
    setUser(userData);
  };

  const loginWithGoogle = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    if (typeof window !== 'undefined') {
      const redirectUrl = window.location.origin + '/auth/callback';
      window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
    }
  };

  const handleOAuthCallback = async (sessionId: string) => {
    const userData = await exchangeSession(sessionId);
    if (userData.session_token) {
      await AsyncStorage.setItem('session_token', userData.session_token);
    }
    setUser(userData);
  };

  const logout = async () => {
    await apiLogout();
    await AsyncStorage.removeItem('session_token');
    setUser(null);
  };

  const updateUser = (updatedUser: AuthUser) => {
    setUser(updatedUser);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, loginWithGoogle, handleOAuthCallback, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};
