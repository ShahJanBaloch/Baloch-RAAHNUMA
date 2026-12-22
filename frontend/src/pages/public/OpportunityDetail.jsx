// src/pages/public/OpportunityDetail.jsx
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FaBookmark, FaRegBookmark } from 'react-icons/fa';
import { opportunityService, studentService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import OpportunityDetailView from '../../components/OpportunityDetailView';
import ErrorAlert from '../../components/ErrorAlert';

export default function OpportunityDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [item, setItem] = useState(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setError('');
    opportunityService
      .getById(id)
      .then(result => {
        if (!active) return;
        setItem(result);
        if (user?.role === 'student') {
          studentService.getSaved().then(savedIds => {
            if (!active) return;
            setSaved(savedIds.map(Number).includes(Number(id)));
          });
        }
      })
      .catch(err => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [id, user]);

  const handleSave = async () => {
    if (!user) {
      navigate('/login', { state: { from: `/opportunity/${id}` } });
      return;
    }
    if (user.role !== 'student') return;
    const ids = await studentService.toggleSaved(id);
    setSaved(ids.map(Number).includes(Number(id)));
  };

  if (error) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <ErrorAlert message={error} title="Opportunity unavailable" />
        <Link to="/opportunities" className="font-semibold text-secondary">← Back to opportunities</Link>
      </div>
    );
  }
  if (!item) return <p role="status" className="py-10 text-center">Loading opportunity…</p>;

  const actions = (
    <>
      {user?.role === 'student' && (
        <>
          <Link
            to={`/student/prepare/${item.id}`}
            className="rounded-lg bg-primary px-5 py-3 font-semibold text-white"
          >
            Prepare application
          </Link>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
          >
            {saved ? <FaBookmark aria-hidden="true" /> : <FaRegBookmark aria-hidden="true" />}
            {saved ? 'Saved' : 'Save opportunity'}
          </button>
          <Link to={`/student/eligibility/${item.id}`} className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:border-secondary hover:text-secondary">
            Check eligibility
          </Link>
        </>
      )}
      {user?.role === 'admin' && (
        <Link to={`/admin/opportunities/edit/${item.id}`} className="rounded-lg bg-primary px-5 py-3 font-semibold text-white">
          Edit listing
        </Link>
      )}
      {!user && (
        <>
          <Link to="/login" state={{ from: `/opportunity/${id}` }} className="rounded-lg bg-primary px-5 py-3 font-semibold text-white">
            Log in to prepare
          </Link>
          <Link to="/register" className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:border-secondary hover:text-secondary">
            Create free account
          </Link>
        </>
      )}
    </>
  );

  return (
    <OpportunityDetailView
      opportunity={item}
      backTo="/opportunities"
      backLabel="All opportunities"
      actions={actions}
    />
  );
}
