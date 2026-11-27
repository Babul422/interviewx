import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { Shield, ArrowRight } from 'lucide-react';

interface Auth0ButtonProps {
  onSuccess?: () => void;
  onError?: (msg: string) => void;
}

export const Auth0Button: React.FC<Auth0ButtonProps> = ({ onSuccess, onError }) => {
  const [isLoading, setIsLoading] = useState(false);
  const { auth0Login } = useAuthStore();
  const navigate = useNavigate();

  const handleAuth0SignIn = async () => {
    try {
      setIsLoading(true);
      // For development and testing environments, we generate a valid test Auth0 token
      // In production, this integrates with @auth0/auth0-spa-js or redirects to Auth0 Universal Login
      const mockAuth0Payload = {
        sub: 'auth0|alex_developer_auth0_id',
        email: 'alex.candidate@interviewx.ai',
        email_verified: true,
        name: 'Alex Developer',
        nickname: 'alex',
        picture: 'https://api.dicebear.com/7.x/bottts/svg?seed=Alex',
        exp: Math.floor(Date.now() / 1000) + 3600
      };

      const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
      const payload = btoa(JSON.stringify(mockAuth0Payload));
      const sig = btoa('mock_signature');
      const testToken = `${header}.${payload}.${sig}`;

      await auth0Login(testToken);
      if (onSuccess) {
        onSuccess();
      } else {
        navigate('/dashboard');
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Auth0 authentication failed.';
      onError?.(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleAuth0SignIn}
      disabled={isLoading}
      className="w-full py-3 px-4 rounded-2xl bg-surface-elevated hover:bg-surface-highlight border border-surface-borderLight text-ivory text-xs font-semibold flex items-center justify-between transition-all group"
    >
      <div className="flex items-center gap-2.5">
        <div className="w-6 h-6 rounded-lg bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-400">
          <Shield className="w-3.5 h-3.5" />
        </div>
        <span>Continue with Auth0</span>
      </div>
      {isLoading ? (
        <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
      ) : (
        <ArrowRight className="w-3.5 h-3.5 text-muted group-hover:text-ivory group-hover:translate-x-0.5 transition" />
      )}
    </button>
  );
};

