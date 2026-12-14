// src/pages/student/Feedback.jsx
import React, { useState } from 'react';
import { FaPaperPlane } from 'react-icons/fa';
import { feedbackService } from '../../services/api';

const FEATURES = [
  'Finding opportunities',
  'Eligibility checker',
  'Application checklist',
  'Matching recommendations',
  'Skill gap analysis',
  'Something else',
];

const RATING_QUESTIONS = [
  ['overallRating', 'Overall satisfaction'],
  ['findingEase', 'Ease of finding opportunities'],
  ['eligibilityClarity', 'Ease of understanding eligibility'],
  ['checklistUsefulness', 'Usefulness of the application checklist'],
];

const INITIAL = {
  overallRating: 4,
  findingEase: 4,
  eligibilityClarity: 4,
  checklistUsefulness: 4,
  mostUsefulFeature: FEATURES[0],
  mainDifficulty: '',
  suggestions: '',
};

export default function Feedback() {
  const [form, setForm] = useState(INITIAL);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const change = (field, value) => {
    setForm(current => ({ ...current, [field]: value }));
    setDone(false);
  };

  const submit = async event => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await feedbackService.submit({
        ...form,
        overallRating: Number(form.overallRating),
        findingEase: Number(form.findingEase),
        eligibilityClarity: Number(form.eligibilityClarity),
        checklistUsefulness: Number(form.checklistUsefulness),
      });
      setDone(true);
      setForm(INITIAL);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto max-w-2xl space-y-5">
      <header>
        <h1 className="text-3xl font-bold text-primary">Share your feedback</h1>
        <p className="mt-2 text-slate-600">
          Help us improve Raah-E-Youth Portal. Participation is voluntary and you can skip any question.
        </p>
        <p className="mt-2 rounded-lg bg-slate-100 p-3 text-xs text-slate-600">
          Please do not include your name, CNIC, phone number or other personal details. Your comments
          are reviewed as anonymous text.
        </p>
      </header>

      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {done && (
        <p role="status" className="rounded-lg bg-teal-50 p-3 text-sm text-teal-900">
          Thank you — your feedback was recorded.
        </p>
      )}

      <form onSubmit={submit} className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          {RATING_QUESTIONS.map(([field, label]) => (
            <label key={field} className="block text-sm font-medium text-slate-700">
              {label} (1–5)
              <select
                value={form[field]}
                onChange={event => change(field, event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
              >
                {[1, 2, 3, 4, 5].map(score => (
                  <option key={score} value={score}>{score}</option>
                ))}
              </select>
            </label>
          ))}
        </div>

        <label className="block text-sm font-medium text-slate-700">
          Most useful feature
          <select
            value={form.mostUsefulFeature}
            onChange={event => change('mostUsefulFeature', event.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
          >
            {FEATURES.map(feature => (
              <option key={feature} value={feature}>{feature}</option>
            ))}
          </select>
        </label>

        <label className="block text-sm font-medium text-slate-700">
          Main difficulty you experienced
          <textarea
            rows={3}
            maxLength={1000}
            value={form.mainDifficulty}
            onChange={event => change('mainDifficulty', event.target.value)}
            placeholder="What was hard to find, understand or complete?"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
          />
        </label>

        <label className="block text-sm font-medium text-slate-700">
          Suggestions for improvement
          <textarea
            rows={3}
            maxLength={1000}
            value={form.suggestions}
            onChange={event => change('suggestions', event.target.value)}
            placeholder="What should we change or add?"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
          />
        </label>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 font-semibold text-white hover:bg-secondary disabled:opacity-60"
        >
          <FaPaperPlane aria-hidden="true" /> {busy ? 'Sending…' : 'Send feedback'}
        </button>
      </form>
    </section>
  );
}
