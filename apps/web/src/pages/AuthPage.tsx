import { Dumbbell, ShieldCheck, Users } from 'lucide-react';
import { ErrorBanner } from '../components/onboarding/Fields';
import { useAuthForm } from '../hooks/useAuthForm';

/** Email + password sign-in, registration and role selection. */

export function AuthPage() {
  const {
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
  } = useAuthForm();

  return (
    <div className="flex min-h-screen flex-col bg-gym-bg text-gym-text">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8">
        <div className="mb-6 flex items-center justify-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gym-primary/15">
            <Dumbbell className="h-5 w-5 text-gym-primary" />
          </span>
          <div>
            <p className="text-xl font-semibold tracking-tight">CoachOS</p>
            <p className="text-xs text-gym-text-dim">
              Offline-first training & Indian nutrition
            </p>
          </div>
        </div>

        <div className="card space-y-4">
          <div className="grid grid-cols-2 rounded-xl border border-gym-border bg-gym-surface-elevated p-1">
            {(['login', 'register'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => switchMode(value)}
                className={`min-h-10 rounded-lg text-sm font-medium transition-colors ${
                  mode === value
                    ? 'bg-gym-primary text-gym-bg'
                    : 'text-gym-text-muted hover:text-gym-text'
                }`}
              >
                {value === 'login' ? 'Sign in' : 'Create account'}
              </button>
            ))}
          </div>

          <form
            className="space-y-3"
            onSubmit={(event) => void handleSubmit(event)}
            noValidate
          >
            {mode === 'register' ? (
              <>
                <div className="space-y-1.5">
                  <label htmlFor="auth-name" className="label !mb-0">
                    Name
                  </label>
                  <input
                    id="auth-name"
                    className="input"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    autoComplete="name"
                    placeholder="Your name"
                  />
                </div>

                <div
                  role="group"
                  aria-label="Account type"
                  className="space-y-1.5"
                >
                  <p className="label !mb-0">Account type</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { value: 'client', label: 'Client', icon: ShieldCheck },
                        { value: 'coach', label: 'Coach', icon: Users },
                      ] as const
                    ).map((option) => {
                      const Icon = option.icon;
                      const selected = role === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setRole(option.value)}
                          className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border text-sm font-medium ${
                            selected
                              ? 'border-gym-primary bg-gym-primary/15 text-gym-primary'
                              : 'border-gym-border bg-gym-surface-elevated text-gym-text-muted'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                  {role === 'coach' ? (
                    <p className="text-xs leading-relaxed text-gym-text-dim">
                      Coach accounts get a unique COACH-XXXXX ID, a client
                      dashboard, and full Personal Mode access.
                    </p>
                  ) : null}
                </div>
              </>
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="label !mb-0">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                className="input"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                placeholder="you@example.com"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="label !mb-0">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                className="input"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={
                  mode === 'login' ? 'current-password' : 'new-password'
                }
                placeholder={
                  mode === 'login' ? 'Your password' : 'At least 8 characters'
                }
              />
            </div>

            {mode === 'register' ? (
              <div className="space-y-1.5">
                <label htmlFor="auth-phone" className="label !mb-0">
                  WhatsApp number (optional)
                </label>
                <input
                  id="auth-phone"
                  type="tel"
                  inputMode="numeric"
                  className="input"
                  value={phoneWhatsapp}
                  onChange={(event) => setPhoneWhatsapp(event.target.value)}
                  autoComplete="tel-national"
                  placeholder="10-digit mobile number"
                />
                <p className="text-xs text-gym-text-dim">
                  Only used for your coach&apos;s one-tap WhatsApp follow-up.
                </p>
              </div>
            ) : null}

            {error ? <ErrorBanner message={error} /> : null}

            <button
              type="submit"
              className="btn-primary min-h-12 w-full text-base"
              disabled={busy}
            >
              {busy
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Sign in'
                  : 'Create account'}
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-[11px] leading-relaxed text-gym-text-dim">
          General fitness and nutrition guidance only — not medical advice.
          Logging out wipes all local workout and health data from this device.
        </p>
      </div>
    </div>
  );
}
