import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Leaf, Mail, Phone, User } from 'lucide-react';
import { ApiError, authApi } from '@/api';
import { ErrorBanner, PasswordInput } from '@/components/ui';
import { useToast } from '@/context/ToastContext';

export function RegisterPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdEmail, setCreatedEmail] = useState<string | null>(null);

  const passwordsMismatch =
    confirmPassword.length > 0 && password !== confirmPassword;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/.test(password)) {
      setError(
        'Password must be 8–72 characters and include uppercase, lowercase, and a number.',
      );
      return;
    }

    const trimmedPhone = phoneNumber.trim();
    if (trimmedPhone && !/^\+[1-9]\d{6,14}$/.test(trimmedPhone)) {
      setError(
        'Phone number must be a valid international format starting with + (e.g. +254712345678).',
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await authApi.register({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        phoneNumber: trimmedPhone || undefined,
        password,
      });
      setCreatedEmail(created.email);
      showToast('Account registered successfully', 'success');
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Registration failed. Please check your details.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-linear-to-br from-[#f1f9f4] via-white to-emerald-50 px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
            <Leaf className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="text-2xl font-extrabold tracking-tight text-emerald-950">
            Chama Tracker
          </span>
        </Link>

        <div className="rounded-2xl border border-emerald-100 bg-white p-7 shadow-lg shadow-emerald-950/5">
          {createdEmail ? (
            <div className="py-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              </div>
              <h1 className="mt-4 text-2xl font-bold text-emerald-950">
                Account Created
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                Your Chama Tracker account for{' '}
                <strong className="text-emerald-950">{createdEmail}</strong> is
                ready. Sign in to create a chama or accept an invitation.
              </p>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Continue to Sign In
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <>
              <h1 className="text-2xl font-bold text-emerald-950">
                Create your account
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Register to start a chama or accept a group invitation.
              </p>

              {error ? (
                <div className="mt-4">
                  <ErrorBanner message={error} />
                </div>
              ) : null}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="fullName"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <User
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
                    />
                    <input
                      id="fullName"
                      type="text"
                      required
                      autoComplete="name"
                      minLength={2}
                      maxLength={150}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="John Kamau"
                      className="w-full rounded-xl border border-emerald-200 bg-white py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="email"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
                    />
                    <input
                      id="email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="john@example.com"
                      className="w-full rounded-xl border border-emerald-200 bg-white py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="phoneNumber"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Phone Number (Optional)
                  </label>
                  <div className="relative">
                    <Phone
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
                    />
                    <input
                      id="phoneNumber"
                      type="tel"
                      autoComplete="tel"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="+254712345678"
                      className="w-full rounded-xl border border-emerald-200 bg-white py-2.5 pl-10 pr-3.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Include country code, e.g. +254712345678.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="password"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Password
                  </label>
                  <PasswordInput
                    id="password"
                    value={password}
                    onChange={setPassword}
                    placeholder="At least 8 characters"
                    minLength={8}
                    maxLength={72}
                    autoComplete="new-password"
                    withLeadingIcon
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Min 8 characters with uppercase, lowercase, and at least one number.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="confirmPassword"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    Confirm Password
                  </label>
                  <PasswordInput
                    id="confirmPassword"
                    value={confirmPassword}
                    onChange={setConfirmPassword}
                    placeholder="Re-enter password"
                    autoComplete="new-password"
                    withLeadingIcon
                  />
                  {passwordsMismatch ? (
                    <p className="mt-1 text-[11px] font-medium text-red-600">
                      Passwords do not match yet.
                    </p>
                  ) : null}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 disabled:opacity-60"
                >
                  {submitting ? 'Creating account...' : 'Create Account'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>

              <p className="mt-5 text-center text-sm text-slate-600">
                Already have an account?{' '}
                <Link
                  to="/login"
                  className="font-semibold text-emerald-700 hover:text-emerald-800"
                >
                  Sign in
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
