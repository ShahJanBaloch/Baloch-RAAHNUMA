// src/pages/student/AccountSettings.jsx
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { authService, studentService } from '../../services/api';
import { initials } from '../../utils/format';

const PREFERENCES = [
  ['emailUpdates', 'Email me about new matching opportunities'],
  ['deadlineReminders', 'Send deadline reminders for saved opportunities'],
  ['weeklyDigest', 'Send a weekly digest of new listings'],
  ['smsAlerts', 'SMS alerts for shortlisting updates (demo)'],
];

export default function AccountSettings() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [settings, setSettings] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    studentService.getSettings().then(setSettings).catch(err => setError(err.message));
  }, []);

  const toggle = key => setSettings(current => ({ ...current, [key]: !current[key] }));

  const savePreferences = async event => {
    event.preventDefault();
    setMessage('');
    setError('');
    try {
      const saved = await studentService.saveSettings(settings);
      setSettings(saved);
      setMessage('Preferences saved.');
    } catch (err) {
      setError(err.message);
    }
  };

  const changePassword = async event => {
    event.preventDefault();
    setPasswordMessage('');
    setPasswordError('');
    const form = new FormData(event.currentTarget);
    const currentPassword = String(form.get('currentPassword') || '');
    const newPassword = String(form.get('newPassword') || '');
    const confirmPassword = String(form.get('confirmPassword') || '');
    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      await authService.changePassword({ currentPassword, newPassword });
      setPasswordMessage('Password updated.');
      event.currentTarget.reset();
    } catch (err) {
      setPasswordError(err.message);
    } finally {
      setSavingPassword(false);
    }
  };

  const clearSaved = async () => {
    if (!window.confirm('Remove all saved opportunities from this browser?')) return;
    await studentService.clearSaved();
    setMessage('Saved opportunities cleared.');
  };

  const resetDemo = () => {
    if (!window.confirm('Reset all demo data (listings, applications, saved items, profiles)? You will be logged out.')) return;
    studentService.resetDemoData();
    logout();
    navigate('/login');
  };

  if (!settings) return <p role="status" className="py-10 text-center">Loading settings…</p>;

  return (
    <section className="max-w-3xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-primary">Account settings</h1>
        <p className="mt-2 text-slate-600">Manage your profile, preferences, password and demo data.</p>
      </header>

      {message && <p role="status" className="rounded-lg bg-teal-50 p-3 text-sm text-teal-900">{message}</p>}
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-sm font-bold text-accent">
          {initials(user?.name || 'Student')}
        </span>
        <div className="min-w-0">
          <p className="truncate font-semibold text-primary">{user?.name}</p>
          <p className="truncate text-sm text-slate-500">{user?.email}</p>
        </div>
        <Link to="/student/profile" className="ml-auto rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-secondary hover:text-secondary">
          Edit profile
        </Link>
      </div>

      <form onSubmit={savePreferences} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <div>
          <h2 className="font-bold text-primary">Notifications</h2>
          <p className="text-sm text-slate-500">Choose which updates you want to receive.</p>
        </div>
        <div className="space-y-3">
          {PREFERENCES.map(([key, label]) => (
            <label key={key} className="flex items-center gap-3 text-sm text-slate-700">
              <input type="checkbox" checked={Boolean(settings[key])} onChange={() => toggle(key)} className="h-4 w-4 accent-teal-700" />
              {label}
            </label>
          ))}
        </div>
        <button type="submit" className="rounded-lg bg-primary px-5 py-3 font-semibold text-white hover:bg-secondary">
          Save preferences
        </button>
      </form>

      <form onSubmit={changePassword} className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <div>
          <h2 className="font-bold text-primary">Change password</h2>
          <p className="text-sm text-slate-500">Use at least 6 characters.</p>
        </div>
        {passwordMessage && <p role="status" className="rounded-lg bg-teal-50 p-3 text-sm text-teal-900">{passwordMessage}</p>}
        {passwordError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{passwordError}</p>}
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block text-sm font-medium text-slate-700">
            Current password
            <input name="currentPassword" type="password" autoComplete="current-password" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            New password
            <input name="newPassword" type="password" autoComplete="new-password" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Confirm new password
            <input name="confirmPassword" type="password" autoComplete="new-password" required className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </label>
        </div>
        <button type="submit" disabled={savingPassword} className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:border-secondary hover:text-secondary disabled:opacity-60">
          {savingPassword ? 'Updating…' : 'Update password'}
        </button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-bold text-primary">Data &amp; privacy</h2>
        <p className="mt-1 text-sm text-slate-500">
          All demo data is stored in this browser’s localStorage. Nothing is sent to a server in mock mode.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={clearSaved} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:border-secondary hover:text-secondary">
            Clear saved opportunities
          </button>
          <button type="button" onClick={resetDemo} className="rounded-lg border border-rose-200 px-4 py-2 font-semibold text-rose-700 hover:bg-rose-50">
            Reset demo data
          </button>
        </div>
      </div>
    </section>
  );
}
