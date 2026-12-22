// src/pages/student/Checklist.jsx
import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FaCheckDouble, FaMagic, FaPlus, FaRedo, FaExternalLinkAlt } from 'react-icons/fa';
import { opportunityService, studentService } from '../../services/api';
import ProgressBar from '../../components/ProgressBar';
import StatusBadge from '../../components/StatusBadge';

export default function Checklist() {
  const { id } = useParams();
  const [application, setApplication] = useState(null);
  const [opportunity, setOpportunity] = useState(null);
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [newDoc, setNewDoc] = useState('');
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const itemsFrom = app =>
    (app?.documents || []).map(item => ({
      documentType: item.type,
      required: Boolean(item.required),
      completed: Boolean(item.completed),
    }));

  const refresh = async () => {
    const found = await studentService.getApplication(id);
    setApplication(found);
    return found;
  };

  async function generate(silent = false) {
    setBusy(true);
    setError('');
    try {
      const outcome = await studentService.generateChecklist({ applicationId: id });
      setPlan(outcome);
      await refresh();
      if (
        outcome.persistence?.requested &&
        !outcome.persistence.saved &&
        (outcome.required_documents || []).length > 0
      ) {
        setError(outcome.persistence.error || 'The checklist was generated but could not be saved to your application.');
      } else if (!silent) {
        setMessage('Checklist generated from the published requirements.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const found = await studentService.getApplication(id);
        if (!active) return;
        setApplication(found);
        setNotes(found?.notes || '');
        if (found) {
          const item = await opportunityService.getById(found.opportunityId);
          if (active) setOpportunity(item);
          if (!(found.documents || []).length) await generate(true);
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const persist = async items => {
    setBusy(true);
    setError('');
    try {
      const updated = await studentService.saveChecklist({ applicationId: id, items });
      setApplication(updated);
      setMessage('Checklist saved automatically.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggle = item => {
    const items = itemsFrom(application).map(entry =>
      entry.documentType === item.type ? { ...entry, completed: !entry.completed } : entry,
    );
    persist(items);
  };

  const markAll = () => persist(itemsFrom(application).map(item => ({ ...item, completed: true })));
  const resetAll = () => persist(itemsFrom(application).map(item => ({ ...item, completed: false })));

  const addDoc = event => {
    event.preventDefault();
    const doc = newDoc.trim();
    if (!doc) return;
    if ((application.documents || []).some(item => item.type.toLowerCase() === doc.toLowerCase())) {
      setMessage('That document is already in the checklist.');
      return;
    }
    persist([...itemsFrom(application), { documentType: doc, required: false, completed: false }]);
    setNewDoc('');
  };

  const saveNotes = async () => {
    setBusy(true);
    try {
      const updated = await studentService.updateNotes(id, notes);
      setApplication(updated);
      setMessage('Notes saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitApplication = async () => {
    setBusy(true);
    try {
      const updated = await studentService.submitApplication(id);
      setApplication(updated);
      setMessage('Your tracker was updated. This did not submit anything to the provider.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p role="status" className="py-10 text-center">Loading checklist…</p>;

  if (!application) {
    return (
      <section className="mx-auto max-w-2xl space-y-4">
        <h1 className="text-2xl font-bold text-primary">Application not found</h1>
        <p className="text-slate-600">This checklist isn’t connected to an application in your account.</p>
        <Link to="/student/applications" className="font-semibold text-secondary">← My applications</Link>
      </section>
    );
  }

  const docs = application.documents || [];
  const requiredDocs = docs.filter(item => item.required);
  const completedRequired = requiredDocs.filter(item => item.completed).length;
  const progress = requiredDocs.length ? (completedRequired / requiredDocs.length) * 100 : 0;
  const planDoc = name => {
    const all = [...(plan?.required_documents || []), ...(plan?.optional_documents || [])];
    return all.find(item => item.name.toLowerCase() === String(name).toLowerCase());
  };

  return (
    <section className="mx-auto max-w-2xl space-y-5">
      <Link to="/student/applications" className="text-sm font-semibold text-secondary hover:underline">← My applications</Link>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-primary">Application checklist</h1>
          <p className="mt-1 text-slate-600">{opportunity?.title || 'Opportunity'}</p>
          {opportunity?.organization && <p className="text-sm text-slate-500">{opportunity.organization}</p>}
        </div>
        <StatusBadge>{application.status}</StatusBadge>
      </header>

      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-teal-50 p-3 text-sm text-teal-900">{message}</p>}

      {plan && (
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-primary">
              {plan.deadline ? `Deadline ${plan.deadline}` : 'No published deadline'}
              {typeof plan.days_remaining === 'number' ? ` · ${plan.days_remaining} day(s) remaining` : ''}
            </p>
            {plan.source_url && (
              <a
                href={plan.source_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-secondary hover:underline"
              >
                External source <FaExternalLinkAlt size={10} aria-hidden="true" />
              </a>
            )}
          </div>
          {plan.is_expired && <p className="font-semibold text-rose-700">This opportunity has passed its deadline.</p>}
          {plan.notes?.length > 0 && (
            <ul className="list-inside list-disc space-y-1">
              {plan.notes.map(note => <li key={note}>{note}</li>)}
            </ul>
          )}
          {plan.source_checked_on && <p className="text-xs text-slate-500">Requirements checked on {plan.source_checked_on}.</p>}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-primary">{completedRequired} of {requiredDocs.length} required documents ready</p>
          <span className="text-sm font-semibold text-secondary">{Math.round(progress)}%</span>
        </div>
        <ProgressBar value={progress} className="mt-2" tone={progress === 100 ? 'bg-teal-600' : 'bg-secondary'} />
        {docs.length > 0 && (
          <button
            type="button"
            onClick={() => generate(false)}
            disabled={busy}
            className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-secondary hover:underline disabled:opacity-50"
          >
            <FaMagic aria-hidden="true" /> Regenerate from published requirements
          </button>
        )}
      </div>

      {docs.length ? (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
          {docs.map(item => {
            const meta = planDoc(item.type);
            return (
              <div key={item.type} className="rounded-lg border border-slate-200 p-4">
                <label className="flex cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={Boolean(item.completed)}
                    onChange={() => toggle(item)}
                    disabled={busy}
                    className="h-5 w-5 accent-teal-700"
                  />
                  <span className={item.completed ? 'text-slate-500 line-through' : 'text-slate-800'}>{item.type}</span>
                  <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-semibold ${item.required ? 'bg-teal-50 text-teal-800' : 'bg-slate-100 text-slate-600'}`}>
                    {item.required ? 'Required' : 'Optional'}
                  </span>
                </label>
                {meta?.guidance && <p className="mt-2 pl-8 text-xs text-slate-500">{meta.guidance}</p>}
                {meta?.condition && <p className="mt-1 pl-8 text-xs text-amber-700">{meta.condition}</p>}
              </div>
            );
          })}

          <form onSubmit={addDoc} className="flex flex-col gap-2 pt-2 sm:flex-row">
            <label htmlFor="new-doc" className="sr-only">Add a document</label>
            <input
              id="new-doc"
              value={newDoc}
              onChange={event => setNewDoc(event.target.value)}
              placeholder="Add another document (e.g. Recommendation Letter)"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2.5"
            />
            <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 font-semibold text-white disabled:opacity-60">
              <FaPlus aria-hidden="true" /> Add
            </button>
          </form>

          <div className="flex flex-wrap gap-2 pt-2">
            <button type="button" onClick={markAll} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-teal-200 px-3 py-2 text-sm font-semibold text-teal-700 hover:bg-teal-50 disabled:opacity-60">
              <FaCheckDouble aria-hidden="true" /> Mark all ready
            </button>
            <button type="button" onClick={resetAll} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60">
              <FaRedo aria-hidden="true" /> Reset
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="font-semibold text-primary">No documents listed yet</p>
          <p className="mt-1 text-sm text-slate-500">Generate a checklist from this listing’s published requirements.</p>
          <button type="button" onClick={() => generate(false)} disabled={busy} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 font-semibold text-white disabled:opacity-60">
            <FaMagic aria-hidden="true" /> {busy ? 'Generating…' : 'Generate checklist'}
          </button>
        </div>
      )}

      {plan?.tasks?.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-primary">Application steps</h2>
          <ol className="mt-3 space-y-2 text-sm text-slate-700">
            {plan.tasks.map(task => (
              <li key={task.order} className="flex gap-2">
                <span className="font-semibold text-secondary">{task.order}.</span> {task.task}
              </li>
            ))}
          </ol>
          {plan.preparation_guidance?.length > 0 && (
            <ul className="mt-3 list-inside list-disc space-y-1 text-xs text-slate-500">
              {plan.preparation_guidance.map(item => <li key={item}>{item}</li>)}
            </ul>
          )}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-primary">Notes</h2>
        <label htmlFor="application-notes" className="sr-only">Application notes</label>
        <textarea
          id="application-notes"
          value={notes}
          onChange={event => setNotes(event.target.value)}
          rows={3}
          placeholder="Portal reference number, contact person, interview date…"
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5"
        />
        <button type="button" onClick={saveNotes} disabled={busy} className="mt-3 rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:border-secondary hover:text-secondary disabled:opacity-60">
          Save notes
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {application.status === 'Draft' && (
          <p className="w-full text-sm text-slate-600">
            Updating this status only changes your tracker. It does not send an application to the provider.
          </p>
        )}
        {application.status === 'Draft' && (
          <button type="button" onClick={submitApplication} disabled={busy} className="rounded-lg bg-secondary px-5 py-3 font-semibold text-white hover:bg-teal-800 disabled:opacity-60">
            Record external submission
          </button>
        )}
        <Link to={`/student/opportunity/${application.opportunityId}`} className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:border-secondary hover:text-secondary">
          View opportunity
        </Link>
      </div>
    </section>
  );
}
