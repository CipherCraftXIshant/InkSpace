import React, { useEffect, useState } from 'react';
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import { getAuthProviders, getGoogleOAuthStartUrl } from '../../services/api.js';

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();

function GoogleIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z" />
    </svg>
  );
}

export default function GoogleSignInButton({
  onCredential,
  onError,
  redirectPath = '/dashboard',
  disabled = false,
}) {
  const [oauthRedirectEnabled, setOauthRedirectEnabled] = useState(false);

  useEffect(() => {
    if (clientId) return undefined;
    let cancelled = false;
    getAuthProviders()
      .then((res) => {
        if (!cancelled) {
          setOauthRedirectEnabled(Boolean(res?.providers?.googleOAuthRedirect));
        }
      })
      .catch(() => {
        if (!cancelled) setOauthRedirectEnabled(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!clientId && oauthRedirectEnabled) {
    const startUrl = getGoogleOAuthStartUrl(redirectPath);
    return (
      <button
        type="button"
        disabled={disabled || !startUrl}
        onClick={() => {
          if (startUrl) window.location.assign(startUrl);
        }}
        className="p-2.5 rounded-full border border-[#ECECE8] dark:border-[#27272A] text-[#121212] dark:text-[#F4F4F6] hover:bg-[#FAF9F5] dark:hover:bg-[#27272A] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        aria-label="Continue with Google"
        title="Continue with Google"
      >
        <GoogleIcon />
      </button>
    );
  }

  if (!clientId) {
    return (
      <button
        type="button"
        disabled
        className="p-2.5 rounded-full border border-[#ECECE8] dark:border-[#27272A] text-[#A1A1AA] cursor-not-allowed"
        aria-label="Google Sign-In is not configured"
        title="Set VITE_GOOGLE_CLIENT_ID (or server Google OAuth credentials) to enable Google Sign-In"
      >
        <GoogleIcon />
      </button>
    );
  }

  return (
    <GoogleOAuthProvider clientId={clientId}>
      <div
        aria-disabled={disabled}
        style={disabled ? { pointerEvents: 'none', opacity: 0.5 } : undefined}
      >
        <GoogleLogin
          type="icon"
          theme="outline"
          size="medium"
          shape="circle"
          onSuccess={(response) => {
            if (response.credential) onCredential(response.credential);
            else onError('Google did not return an ID token. Please try again.');
          }}
          onError={() => onError('Google sign-in failed. Please try again.')}
          useOneTap={false}
        />
      </div>
    </GoogleOAuthProvider>
  );
}
