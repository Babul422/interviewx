import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../../services/auth.service';
import { useAuthStore } from '../../store/authStore';
import { Button } from '../ui/Button';

// Extend Window interface for Google Identity Services
declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            nonce?: string;
            callback: (response: { credential: string }) => void;
            auto_select?: boolean;
          }) => void;
          prompt: () => void;
          renderButton: (element: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

interface GoogleButtonProps {
  clientId?: string;
  nonce?: string;
  onSuccess?: () => void;
  onError?: (msg: string) => void;
}

export const GoogleButton: React.FC<GoogleButtonProps> = ({
  clientId: propClientId,
  nonce: propNonce,
  onSuccess,
  onError
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const setUser = useAuthStore((state) => state.setUser);
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;

    async function setupOneTap() {
      try {
        let activeClientId = propClientId;
        let activeNonce = propNonce;

        if (!activeClientId) {
          const config = await authService.getConfig();
          activeClientId = config.googleClientId;
          activeNonce = config.nonce;
        }

        if (window.google && isMounted && activeClientId) {
          window.google.accounts.id.initialize({
            client_id: activeClientId,
            nonce: activeNonce,
            callback: async (response) => {
              try {
                setIsLoading(true);
                const result = await authService.verifyGoogleOneTap(response.credential, activeNonce);
                setUser(result.user, result.csrfToken);
                if (onSuccess) {
                  onSuccess();
                } else {
                  navigate('/dashboard');
                }
              } catch (err: any) {
                console.error('Google One-Tap sign-in failed:', err);
                const msg = err.response?.data?.message || 'Google One-Tap sign-in failed.';
                onError?.(msg);
              } finally {
                setIsLoading(false);
              }
            }
          });

          window.google.accounts.id.prompt();
        }
      } catch (err) {
        console.warn('Could not initialize Google One-Tap:', err);
      }
    }

    setupOneTap();
    return () => {
      isMounted = false;
    };
  }, [propClientId, propNonce, setUser, navigate, onSuccess, onError]);

  const handleOAuthRedirect = () => {
    // Redirects browser directly to backend OAuth start route
    window.location.href = '/api/v1/auth/google';
  };

  return (
    <Button
      variant="secondary"
      size="lg"
      className="w-full justify-center bg-white text-gray-800 hover:bg-gray-100 hover:text-gray-900 border-none shadow-md font-semibold text-sm"
      onClick={handleOAuthRedirect}
      isLoading={isLoading}
    >
      <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
        <path
          fill="#4285F4"
          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.03 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
        />
      </svg>
      Continue with Google
    </Button>
  );
};
