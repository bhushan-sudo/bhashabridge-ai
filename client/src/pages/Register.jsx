import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import AuthCard from '../components/AuthCard.jsx';
import FormField from '../components/FormField.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { getApiError } from '../lib/api.js';
import {
  validateEmail, validatePassword, validateConfirmPassword, validateFullName,
} from '../lib/validation.js';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  const onChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setFormError('');
  };

  const onSubmit = async (event) => {
    event.preventDefault();

    const nextErrors = {
      fullName: validateFullName(form.fullName),
      email: validateEmail(form.email),
      password: validatePassword(form.password),
      confirmPassword: validateConfirmPassword(form.password, form.confirmPassword),
    };
    for (const key of Object.keys(nextErrors)) if (!nextErrors[key]) delete nextErrors[key];
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    setFormError('');
    try {
      const result = await register({
        email: form.email.trim(),
        password: form.password,
        ...(form.fullName.trim() ? { fullName: form.fullName.trim() } : {}),
      });
      if (result.needsEmailConfirmation) {
        setNeedsConfirmation(true);
      } else {
        navigate('/app', { replace: true });
      }
    } catch (error) {
      const apiError = getApiError(error);
      if (apiError.code === 'EMAIL_ALREADY_REGISTERED') {
        setErrors({ email: 'An account with this email address already exists.' });
      } else {
        setFormError(apiError.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (needsConfirmation) {
    return (
      <AuthCard title="Check your email" subtitle="One more step before you can sign in.">
        <p className="text-sm text-slate-700">
          We sent a confirmation link to <strong>{form.email.trim()}</strong>. Open it, then come back and sign in.
        </p>
        <Link to="/login" className="mt-6 inline-block rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700">
          Go to sign in
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="Translate between Indian languages with tone and context."
      footer={<>Already have an account? <Link className="font-medium text-brand-600 hover:underline" to="/login">Sign in</Link></>}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {formError && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {formError}
          </p>
        )}

        <FormField id="fullName" label="Full name (optional)" autoComplete="name" required={false}
          value={form.fullName} onChange={onChange} error={errors.fullName} disabled={submitting} />

        <FormField id="email" label="Email" type="email" autoComplete="email"
          value={form.email} onChange={onChange} error={errors.email} disabled={submitting} />

        <FormField id="password" label="Password" type="password" autoComplete="new-password"
          value={form.password} onChange={onChange} error={errors.password} disabled={submitting}
          hint="At least 8 characters, with a letter and a number." />

        <FormField id="confirmPassword" label="Confirm password" type="password" autoComplete="new-password"
          value={form.confirmPassword} onChange={onChange} error={errors.confirmPassword} disabled={submitting} />

        <button type="submit" disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60">
          {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthCard>
  );
}
