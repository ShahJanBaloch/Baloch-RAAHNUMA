// src/pages/student/Saved.jsx
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaBookmark } from 'react-icons/fa';
import { studentService } from '../../services/api';
import OpportunityCard from '../../components/OpportunityCard';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';

export default function Saved() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const saved = await studentService.getSavedOpportunities();
      setItems(Array.isArray(saved) ? saved : []);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const refresh = () => load();
    window.addEventListener('raahnuma:saved', refresh);
    return () => window.removeEventListener('raahnuma:saved', refresh);
  }, [load]);

  const remove = async opportunity => {
    try {
      await studentService.toggleSaved(opportunity.id);
      setItems(current => current.filter(item => item.id !== opportunity.id));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-primary">Saved opportunities</h1>
          <p className="mt-2 text-slate-600">
            Keep track of listings you want to revisit. Saving is private and does not start an application.
          </p>
        </div>
        <Link to="/student/explore" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-secondary hover:text-secondary">
          Explore more
        </Link>
      </header>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
          <span>{error}</span>
          <button type="button" onClick={load} className="rounded-lg border border-rose-300 px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-100">
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <p role="status" className="py-8 text-center text-slate-500">Loading saved opportunities…</p>
      ) : items.length ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {items.map(item => (
            <div key={item.id} className="flex flex-col gap-2">
              {item.eligibilityLabel?.label && (
                <div>
                  <StatusBadge tone={item.eligibilityLabel.label}>{item.eligibilityLabel.label}</StatusBadge>
                </div>
              )}
              <div className="flex-1">
                <OpportunityCard
                  opportunity={item}
                  detailBase="/student/opportunity"
                  saved
                  onSave={remove}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<FaBookmark />}
          title="Nothing saved yet"
          description="Use the bookmark icon on any opportunity to keep it here for later. You can save listings even before your profile is complete."
          action={<Link to="/student/explore" className="rounded-lg bg-primary px-4 py-2 font-semibold text-white">Explore opportunities</Link>}
        />
      )}
    </section>
  );
}
