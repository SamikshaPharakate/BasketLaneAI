import React, { useEffect, useRef } from 'react';
import { USE_MOCK_API } from '@/services/api';

const GIS_SRC = 'https://accounts.google.com/gsi/client';

interface GoogleCredentialResponse {
  credential?: string;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: GoogleCredentialResponse) => void;
            cancel_on_tap_outside?: boolean;
          }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, string | number>) => void;
        };
      };
    };
  }
}

interface GoogleSignInButtonProps {
  onCredential: (credential: string) => void;
  onError: (message: string) => void;
  disabled?: boolean;
}

export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({ onCredential, onError, disabled }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  onCredentialRef.current = onCredential;
  onErrorRef.current = onError;
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!clientId || !hostRef.current) return;

    const render = () => {
      const host = hostRef.current;
      if (!host || !window.google?.accounts?.id) return;
      host.innerHTML = '';
      window.google.accounts.id.initialize({
        client_id: clientId,
        cancel_on_tap_outside: true,
        callback: (response) => {
          if (!response.credential) {
            onErrorRef.current('Google did not return a sign-in credential.');
            return;
          }
          onCredentialRef.current(response.credential);
        },
      });
      window.google.accounts.id.renderButton(host, {
        theme: 'outline',
        size: 'large',
        width: Math.max(host.offsetWidth, 280),
        text: 'continue_with',
        shape: 'rectangular',
        logo_alignment: 'left',
      });
    };

    if (window.google?.accounts?.id) {
      render();
      return;
    }

    let script = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SRC}"]`);
    if (!script) {
      script = document.createElement('script');
      script.src = GIS_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', render);
    script.addEventListener('error', () => onErrorRef.current('Could not load Google sign-in. Check your network and try again.'));
    return () => {
      script?.removeEventListener('load', render);
    };
  }, [clientId]);

  if (!clientId) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (USE_MOCK_API) {
            const payload = btoa(JSON.stringify({
              email: 'admin@basketlane.ai',
              name: 'Basket Lane Admin',
            }));
            onCredential(`demo.${payload}.credential`);
            return;
          }
          onError(
            'Google sign-in needs a client ID. Set VITE_GOOGLE_CLIENT_ID and GOOGLE_CLIENT_ID, then restart both apps.'
          );
        }}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-border bg-card text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
      >
        <GoogleMark />
        Continue with Google
      </button>
    );
  }

  return (
    <div className={disabled ? 'pointer-events-none opacity-60' : undefined}>
      <div ref={hostRef} className="flex min-h-11 w-full justify-center overflow-hidden" />
    </div>
  );
};

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z" />
      <path fill="#FBBC05" d="M3.97 10.72A5.41 5.41 0 0 1 3.68 9c0-.6.1-1.18.29-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.82.96 4.05l3.01-2.33z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" />
    </svg>
  );
}
