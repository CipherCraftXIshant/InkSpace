import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { getCurrentSession, logoutAccount, updateAccountProfile } from '../services/api.js';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const sessionRequestId = useRef(0);

  useEffect(() => {
    const requestId = ++sessionRequestId.current;
    getCurrentSession()
      .then((result) => {
        if (requestId === sessionRequestId.current) setCurrentUser(result.user);
      })
      .catch((error) => {
        if (requestId !== sessionRequestId.current) return;
        setCurrentUser(null);
        if (error.status !== 401) setAuthError(error.message);
      })
      .finally(() => {
        if (requestId === sessionRequestId.current) setIsLoading(false);
      });

    return () => {
      if (requestId === sessionRequestId.current) sessionRequestId.current += 1;
    };
  }, []);

  const refreshUser = useCallback(async () => {
    const requestId = ++sessionRequestId.current;
    setIsLoading(true);
    setAuthError('');
    try {
      const result = await getCurrentSession();
      if (requestId !== sessionRequestId.current) return null;
      setCurrentUser(result.user);
      return result.user;
    } catch (error) {
      if (requestId !== sessionRequestId.current) return null;
      setCurrentUser(null);
      if (error.status !== 401) setAuthError(error.message);
      return null;
    } finally {
      if (requestId === sessionRequestId.current) setIsLoading(false);
    }
  }, []);

  const login = (user) => {
    sessionRequestId.current += 1;
    setAuthError('');
    setIsLoading(false);
    setCurrentUser(user);
    return user;
  };

  const logout = async () => {
    await logoutAccount();
    sessionRequestId.current += 1;
    setCurrentUser(null);
    setIsLoading(false);
    setAuthError('');
  };

  const updateProfile = async (updates) => {
    if (!currentUser) return null;
    const result = await updateAccountProfile({
      name: updates.name,
      avatar: updates.avatar,
      headline: updates.headline,
      bio: updates.bio,
    });
    setCurrentUser(result.user);
    return result.user;
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isAuthenticated: Boolean(currentUser),
        isLoading,
        authError,
        role: currentUser?.role || null,
        login,
        logout,
        updateProfile,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
