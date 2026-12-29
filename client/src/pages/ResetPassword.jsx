import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import AuthCard from '../components/AuthCard.jsx';
import FormField from '../components/FormField.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { getApiError } from '../lib/api.js';
import { validatePassword, validateConfirmPassword } from '../lib/validation.js';

/**
 * Reached from the password-reset email link. supabase-js picks the recovery
 * token out of the URL (detectSessionInUrl) and holds it as the session; the
 * page sends that token with the new password.
 */
export default function ResetPassword() {
  const { resetPassword, logout } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setFormError('');
  };

  const onSubmit = async (event) => {
    event.preventDefault();

    const nextErrors = {};
    const passwordError = validatePassword(form.password);
    const confirmError = validateConfirmPassword(form.password, form.confirmPassword);
    if (passwordError) nextErrors.password = passwordError;
    if (confirmError) nextErrors.confirmPassword = confirmError;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    setFormError('');
    try {
      await resetPassword(form.password);
      await logout();
      navigate('/login', { replace: true, state: { message: 'Password updated — sign in with your new password.' } });
    } catch (error) {
      setFormError(error?.response ? getApiError(error).message : (error?.message ?? 'Could not reset the password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCard title="Set a new password" subtitle="Choose a password you have not used before."
      footer={<Link className="font-medium text-brand-600 hover:underline" to="/login">Back to sign in</Link>}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {formError && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {formError}
          </p>
        )}

        <FormField id="password" label="New password" type="password" autoComplete="new-password"
          value={form.password} onChange={onChange} error={errors.password} disabled={submitting}
          hint="At least 8 characters, with a letter and a number." />

        <FormField id="confirmPassword" label="Confirm new password" type="password" autoComplete="new-password"
          value={form.confirmPassword} onChange={onChange} error={errors.confirmPassword} disabled={submitting} />

        <button type="submit" disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
          {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {submitting ? 'Saving…' : 'Save new password'}
        </button>
      </form>
    </AuthCard>
  );
}
