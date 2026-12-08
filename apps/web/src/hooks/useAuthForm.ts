import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LoginInputSchema,
  RegisterInputSchema,
  type UserRole,
} from '@coachos/shared';
import { fetchMe, login, register } from '../lib/session';
import { useAppStore } from '../store/useAppStore';

export type AuthMode = 'login' | 'register';

/**
 * Login/register state machine. The token is stored before `/me` is called so
 * the request carries the fresh JWT; any `/me` failure after login is shown
 * inline instead of losing the session.
 */

export function useAuthForm() {
  const user = useAppStore((state) => state.user);
  const hasProfile = useAppStore((state) => state.hasProfile);
  const isBootstrapped = useAppStore((state) => state.isBootstrapped);
  const setSession = useAppStore((state) => state.setSession);
  const setMe = useAppStore((state) => state.setMe);
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>('login');
  const [role, setRole] = useState<UserRole>('client');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phoneWhatsapp, setPhoneWhatsapp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isBootstrapped && user && !busy) {
      navigate(hasProfile ? '/' : '/onboarding', { replace: true });
    }
  }, [isBootstrapped, user, hasProfile, busy, navigate]);

  async function finish(auth: Awaited<ReturnType<typeof login>>) {
    setSession(auth.user, auth.token);
    const me = await fetchMe();
    setMe(me);
    navigate(me.hasProfile ? '/' : '/onboarding', { replace: true });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (mode === 'login') {
      const parsed = LoginInputSchema.safeParse({ email, password });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Check your details.');
        return;
      }
      setBusy(true);
      try {
        await finish(await login(parsed.data));
      } catch (caught) {
        setError(
          caught instanceof Error ? caught.message : 'Could not sign in.',
        );
        setBusy(false);
      }
      return;
    }

    const parsed = RegisterInputSchema.safeParse({
      name,
      email,
      password,
      role,
      ...(phoneWhatsapp.trim()
        ? { phoneWhatsapp: phoneWhatsapp.trim() }
        : {}),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check your details.');
      return;
    }
    setBusy(true);
    try {
      await finish(await register(parsed.data));
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Could not create account.',
      );
      setBusy(false);
    }
  }

  function switchMode(next: AuthMode) {
    setMode(next);
    setError(null);
  }

  return {
    mode,
    role,
    name,
    email,
    password,
    phoneWhatsapp,
    busy,
    error,
    setRole,
    setName,
    setEmail,
    setPassword,
    setPhoneWhatsapp,
    switchMode,
    handleSubmit,
  };
}
