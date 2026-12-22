// src/pages/public/Register.jsx
import React, { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { Link, useNavigate } from 'react-router-dom';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/Button';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorAlert from '../../components/ErrorAlert';
import BrandLogo from '../../components/BrandLogo';

const schema = yup.object().shape({
  name: yup.string().trim().min(2, 'Enter your full name').required('Name is required'),
  email: yup.string().email('Enter a valid email address').required('Email is required'),
  password: yup.string().min(6, 'Password must be at least 6 characters').required('Password is required'),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref('password')], 'Passwords do not match')
    .required('Confirm your password'),
  terms: yup.boolean().oneOf([true], 'Please accept the terms to continue'),
});

export default function Register() {
  const navigate = useNavigate();
  const { user, register: signUp, logout } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const submittingRef = useRef(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm({ resolver: yupResolver(schema), defaultValues: { terms: false } });

  const onSubmit = async data => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setBusy(true);
    try {
      await signUp({ name: data.name, email: data.email, password: data.password, role: 'student' });
      navigate('/student', { replace: true });
    } catch (err) {
      setError('api', { type: 'manual', message: err.message });
      submittingRef.current = false;
      setBusy(false);
    }
  };

  if (user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-primary">You are already signed in</h1>
        <p className="mt-2 text-slate-600">Signed in as {user.name} ({user.role}).</p>
        <div className="mt-6 flex flex-col gap-3">
          <Link to={user.role === 'admin' ? '/admin' : '/student'} className="rounded-lg bg-primary px-5 py-3 font-semibold text-white">
            Continue to dashboard
          </Link>
          <button type="button" onClick={logout} className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700">
            Log out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg py-6">
      <BrandLogo onDark={false} subtitle="Opportunity platform" className="mb-6" />
      <h1 className="text-3xl font-bold text-primary">Create your Raah-E-Youth Portal account</h1>
      <p className="mt-2 text-slate-600">Student accounts are free and take less than a minute.</p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {errors.api && (
          <div className="mb-4">
            <ErrorAlert message={errors.api.message} title="Could not create account" />
          </div>
        )}

        <fieldset
          disabled={busy}
          aria-busy={busy}
          className="space-y-4 transition-opacity disabled:opacity-60"
        >

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="name">Full name</label>
          <input
            id="name"
            type="text"
            autoComplete="name"
            {...register('name')}
            className={`w-full rounded-lg border px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-secondary/40 ${errors.name ? 'border-rose-400' : 'border-slate-300'}`}
          />
          {errors.name && <p className="mt-1 text-sm text-rose-600">{errors.name.message}</p>}
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            {...register('email')}
            className={`w-full rounded-lg border px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-secondary/40 ${errors.email ? 'border-rose-400' : 'border-slate-300'}`}
          />
          {errors.email && <p className="mt-1 text-sm text-rose-600">{errors.email.message}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="password">Password</label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                {...register('password')}
                className={`w-full rounded-lg border px-3 py-2.5 pr-11 focus:outline-none focus:ring-2 focus:ring-secondary/40 ${errors.password ? 'border-rose-400' : 'border-slate-300'}`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(value => !value)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-2 rounded p-1.5 text-slate-400 hover:text-secondary"
              >
                {showPassword ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>
            {errors.password && <p className="mt-1 text-sm text-rose-600">{errors.password.message}</p>}
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="confirmPassword">Confirm password</label>
            <input
              id="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              {...register('confirmPassword')}
              className={`w-full rounded-lg border px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-secondary/40 ${errors.confirmPassword ? 'border-rose-400' : 'border-slate-300'}`}
            />
            {errors.confirmPassword && <p className="mt-1 text-sm text-rose-600">{errors.confirmPassword.message}</p>}
          </div>
        </div>

        <label className="flex items-start gap-3 text-sm text-slate-700">
          <input type="checkbox" {...register('terms')} className="mt-0.5 h-4 w-4 accent-teal-700" />
          <span>
            I agree to the terms and understand that external links are provided for convenience. Raah-E-Youth Portal is
            independent of listed providers; I will confirm opportunity details with them.
          </span>
        </label>
        {errors.terms && <p className="text-sm text-rose-600">{errors.terms.message}</p>}

        <Button type="submit" disabled={isSubmitting || busy} className="w-full" size="lg">
          {isSubmitting || busy ? <LoadingSpinner /> : 'Create account'}
        </Button>

        <p className="text-center text-sm text-slate-600">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-secondary hover:underline">Log in</Link>
        </p>
        </fieldset>
      </form>
    </div>
  );
}
