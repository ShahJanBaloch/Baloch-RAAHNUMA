// src/pages/admin/EditOpportunity.jsx
import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import OpportunityForm from './OpportunityForm';
import { opportunityService } from '../../services/api';

export default function EditOpportunity() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setItem(null);
    setError('');
    opportunityService
      .getById(id)
      .then(result => active && setItem(result))
      .catch(err => active && setError(err.message || 'Could not load this opportunity.'));
    return () => {
      active = false;
    };
  }, [id]);

  if (error) {
    return (
      <section className="space-y-4">
        <p role="alert" className="rounded-lg bg-rose-50 p-4 text-rose-700">
          {error}
        </p>
        <Link to="/admin/opportunities" className="font-semibold text-secondary hover:underline">
          ← Back to manage opportunities
        </Link>
      </section>
    );
  }

  if (!item) {
    return <p role="status" className="text-slate-500">Loading opportunity…</p>;
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-secondary">Editing listing #{item.id}</p>
          <h1 className="mt-1 text-3xl font-bold text-primary">Edit opportunity</h1>
          <p className="mt-2 text-slate-600">{item.title}</p>
        </div>
        <a
          href={`/opportunity/${item.id}`}
          target="_blank"
          rel="noreferrer"
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
        >
          View public page ↗
        </a>
      </header>

      {location.state?.flash && (
        <p role="status" className="rounded-lg bg-teal-50 p-3 text-sm font-medium text-teal-800">
          {location.state.flash}
        </p>
      )}

      <OpportunityForm
        key={item.id}
        initial={item}
        submitLabel="Save changes"
        onSubmit={async data => {
          await opportunityService.update(item.id, data);
          navigate('/admin/opportunities', { state: { flash: `Saved “${data.title}”.` } });
        }}
      />
    </section>
  );
}
