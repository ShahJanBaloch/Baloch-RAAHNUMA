// src/pages/public/OpportunityDetail.jsx
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FaBookmark, FaRegBookmark, FaCheckCircle } from 'react-icons/fa';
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
  const [applied, setApplied] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setError('');
    opportunityService
      .getById(id)
      .then(result => {
        if (!active) return;
        setItem(result);
        if (user?.role === 'student') {
          Promise.all([studentService.getSaved(), studentService.getApplications()]).then(([savedIds, applications]) => {
            if (!active) return;
            setSaved(savedIds.map(Number).includes(Number(id)));
            setApplied(applications.some(application => String(application.opportunityId) === String(id)));
          });
        }
      })
      .catch(err => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [id, user]);

  const handleApply = async () => {
    if (!user) {
      navigate('/login', { state: { from: `/opportunity/${id}` } });
      return;
    }
    setBusy(true);
    try {
      const application = await studentService.apply(id);
      setApplied(true);
      setMessage(
        application.alreadyApplied
          ? 'You have already applied to this opportunity.'
          : 'Application created. Open My Applications to track it and complete your checklist.',
      );
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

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
          <button
            type="button"
            onClick={handleApply}
            disabled={busy || applied}
            className="rounded-lg bg-primary px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {applied ? 'Applied' : busy ? 'Submitting…' : 'Apply now'}
          </button>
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
            Log in to apply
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
      extra={
        message && (
          <div role="status" className="mt-6 rounded-lg bg-teal-50 p-4 text-sm text-teal-900">
            <p className="flex items-start gap-2">
              <FaCheckCircle className="mt-0.5 shrink-0" aria-hidden="true" /> {message}
            </p>
            {applied && (
              <div className="mt-3">
                <Link to="/student/applications" className="font-semibold underline">Track it in My Applications</Link>
              </div>
            )}
          </div>
        )
      }
    />
  );
}
