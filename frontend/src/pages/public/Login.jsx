// src/pages/public/Login.jsx
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/Button';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorAlert from '../../components/ErrorAlert';
import BrandLogo from '../../components/BrandLogo';
import { USE_MOCK } from '../../services/api';

const schema = yup.object().shape({
  email: yup.string().email('Enter a valid email address').required('Email is required'),
  password: yup.string().min(6, 'Password must be at least 6 characters').required('Password is required'),
});

const DEMOS = [
  { label: 'Student demo', email: 'student@raahnumah.pk', password: 'student123' },
  { label: 'Admin demo', email: 'admin@raahnumah.pk', password: 'admin123' },
];

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, login, logout } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
    setValue,
  } = useForm({ resolver: yupResolver(schema), defaultValues: { email: '', password: '' } });

  const onSubmit = async data => {
    try {
      const result = await login(data);
      const fallback = result.user.role === 'admin' ? '/admin' : '/student';
      const target = location.state?.from;
      navigate(target && target !== '/login' ? target : fallback, { replace: true });
    } catch (err) {
      setError('api', { type: 'manual', message: err.message });
    }
  };

  const fillDemo = demo => {
    setValue('email', demo.email, { shouldValidate: true });
    setValue('password', demo.password, { shouldValidate: true });
  };

  if (user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-primary">You are already signed in</h1>
        <p className="mt-2 text-slate-600">
          Signed in as <span className="font-semibold">{user.name}</span> ({user.role}).
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <Link
            to={user.role === 'admin' ? '/admin' : '/student'}
            className="rounded-lg bg-primary px-5 py-3 font-semibold text-white hover:bg-secondary"
          >
            Continue to dashboard
          </Link>
          <button
            type="button"
            onClick={logout}
            className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:border-rose-300 hover:text-rose-600"
          >
            Log out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-8 py-6 lg:grid-cols-[1fr_320px]">
      <div>
        <BrandLogo onDark={false} subtitle="Opportunity platform" className="mb-6" />
        <h1 className="text-3xl font-bold text-primary">Welcome back</h1>
        <p className="mt-2 text-slate-600">Log in to save opportunities, check eligibility and track applications.</p>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {errors.api && <ErrorAlert message={errors.api.message} title="Could not sign in" />}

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

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="password">Password</label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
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

          <Button type="submit" disabled={isSubmitting} className="w-full" size="lg">
            {isSubmitting ? <LoadingSpinner /> : 'Log in'}
          </Button>

          <p className="text-center text-sm text-slate-600">
            Don’t have an account?{' '}
            <Link to="/register" className="font-semibold text-secondary hover:underline">Create one</Link>
          </p>
        </form>
      </div>

      <aside className="space-y-4">
        <div className="rounded-2xl border border-teal-200 bg-teal-50 p-5">
          <h2 className="font-bold text-teal-900">Try a demo account</h2>
          <p className="mt-1 text-sm text-teal-800">Fill the form instantly with a seeded account.</p>
          <div className="mt-3 space-y-2">
            {DEMOS.map(demo => (
              <button
                key={demo.email}
                type="button"
                onClick={() => fillDemo(demo)}
                className="w-full rounded-lg border border-teal-300 bg-white px-3 py-2 text-left text-sm hover:border-teal-500"
              >
                <span className="block font-semibold text-teal-900">{demo.label}</span>
                <span className="block font-mono text-xs text-teal-700">{demo.email}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
          <h2 className="font-semibold text-primary">Your data stays local</h2>
          <p className="mt-1">
            {USE_MOCK
              ? 'Mock mode stores accounts and applications in your browser. Reset everything from Account settings at any time.'
              : 'Your session token stays in this browser; profile, saved and application data are stored on the Raah-E-Youth Portal server.'}
          </p>
        </div>
      </aside>
    </div>
  );
}
