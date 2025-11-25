import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import { api } from './api-client';

export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_KEY = 'auth_token';
const USER_KEY = 'auth_user';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Load auth state from secure storage on mount
  useEffect(() => {
    loadAuthState();
  }, []);

  const loadAuthState = async () => {
    try {
      const storedToken = await SecureStore.getItemAsync(TOKEN_KEY);
      const storedUserStr = await SecureStore.getItemAsync(USER_KEY);

      if (storedToken && storedUserStr) {
        try {
          const storedUser = JSON.parse(storedUserStr);
          // Set token and user first for immediate UI update
          setToken(storedToken);
          setUser(storedUser);
          // Verify token is still valid (this will update user if needed)
          await verifyToken(storedToken);
        } catch (error) {
          console.error('[Auth] Error verifying stored token:', error);
          // Invalid stored data, clear it
          setToken(null);
          setUser(null);
          await SecureStore.deleteItemAsync(TOKEN_KEY);
          await SecureStore.deleteItemAsync(USER_KEY);
        }
      } else {
        console.log('[Auth] No stored auth state found');
      }
    } catch (error) {
      console.error('Error loading auth state:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const verifyToken = async (tokenToVerify: string) => {
    try {
      const data = await api.get<{ user: User }>('/api/auth/me', tokenToVerify);
      setUser(data.user);
      setToken(tokenToVerify); // Ensure token is set
      return data.user;
    } catch (error) {
      console.error('[Auth] Token verification failed:', error);
      // Token invalid, clear auth state
      setToken(null);
      setUser(null);
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      await SecureStore.deleteItemAsync(USER_KEY);
      throw error;
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      const data = await api.post<{ user: User; token: string }>('/api/auth/signin', {
        email,
        password,
      });

      console.log('[Auth] Sign in successful, setting user and token');
      setToken(data.token);
      setUser(data.user);
      await SecureStore.setItemAsync(TOKEN_KEY, data.token);
      await SecureStore.setItemAsync(USER_KEY, JSON.stringify(data.user));
      console.log('[Auth] User state updated:', data.user.email);
    } catch (error: any) {
      console.error('[Auth] Sign in error:', error);
      throw error;
    }
  };

  const signUp = async (email: string, password: string, name: string) => {
    try {
      const data = await api.post<{ user: User; token: string }>('/api/auth/signup', {
        email,
        password,
        name,
      });

      console.log('[Auth] Sign up successful, setting user and token');
      setToken(data.token);
      setUser(data.user);
      await SecureStore.setItemAsync(TOKEN_KEY, data.token);
      await SecureStore.setItemAsync(USER_KEY, JSON.stringify(data.user));
      console.log('[Auth] User state updated:', data.user.email);
    } catch (error: any) {
      console.error('[Auth] Sign up error:', error);
      throw error;
    }
  };

  const signOut = async () => {
    setToken(null);
    setUser(null);
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(USER_KEY);
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

