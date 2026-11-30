// src/pages/admin/AddOpportunity.jsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import OpportunityForm from './OpportunityForm';
import { opportunityService } from '../../services/api';

export default function AddOpportunity() {
  const navigate = useNavigate();

  return (
    <section className="space-y-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-secondary">Catalogue</p>
        <h1 className="mt-1 text-3xl font-bold text-primary">Add opportunity</h1>
        <p className="mt-2 max-w-2xl text-slate-600">
          Create a listing, link it to an official portal and set the rules used by the student eligibility checker.
        </p>
      </header>

      <OpportunityForm
        submitLabel="Create opportunity"
        onSubmit={async data => {
          const created = await opportunityService.create(data);
          navigate(`/admin/opportunities/edit/${created.id}`, {
            replace: true,
            state: { flash: 'Opportunity created.' },
          });
        }}
      />
    </section>
  );
}
