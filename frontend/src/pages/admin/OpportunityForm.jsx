// src/pages/admin/OpportunityForm.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaCheckCircle, FaExternalLinkAlt, FaPlus, FaTrashAlt } from 'react-icons/fa';
import { CATEGORIES, EDUCATION_LEVELS, opportunityService } from '../../services/api';

const toText = value => (Array.isArray(value) ? value.join(', ') : value || '');
const toDateInput = value => (value ? String(value).slice(0, 10) : '');
const toNumberText = value => (value === null || value === undefined || value === '' ? '' : String(value));

const OPTIONS = {
  statuses: ['draft', 'published', 'archived'],
  genders: ['Any', 'Male', 'Female'],
};

const mapRequirements = list =>
  Array.isArray(list) ? list.map(item => ({ label: item?.label || '', description: item?.description || '' })) : [];

const mapDocuments = list =>
  Array.isArray(list)
    ? list.map(item => ({ name: item?.name || '', notes: item?.notes || '', mandatory: Boolean(item?.mandatory) }))
    : [];

const buildInitial = initial => {
  const eligibility = initial.eligibility || {};
  return {
    title: initial.title || '',
    organization: initial.organization || '',
    category: initial.category || 'Scholarship',
    location: initial.location || '',
    province: initial.province || '',
    district: initial.district || '',
    deadline: toDateInput(initial.deadline),
    opensAt: toDateInput(initial.opensAt),
    postedAt: toDateInput(initial.postedAt),
    status: initial.status || 'draft',
    description: initial.description || '',
    requiredSkillsText: toText(initial.requiredSkills),
    education: initial.education || initial.educationLevel || 'Any',
    minExperienceYears: toNumberText(initial.minExperienceYears),
    sourceId: initial.sourceId || '',
    sourceUrl: initial.sourceUrl || '',
    applicationUrl: initial.applicationUrl || '',
    applicationProcedure: initial.applicationProcedure || '',
    tagsText: toText(initial.tags),
    featured: Boolean(initial.featured),
    sourceVerified: Boolean(initial.sourceVerified),
    minCgpa: toNumberText(eligibility.minCgpa),
    minPercentage: toNumberText(eligibility.minPercentage),
    minAge: toNumberText(eligibility.minAge),
    maxAge: toNumberText(eligibility.maxAge),
    gender: eligibility.gender || 'Any',
    domicileDistrict: eligibility.domicileDistrict || '',
    domicileProvince: eligibility.domicileProvince || '',
    eligibleProvincesText: toText(eligibility.eligibleProvinces),
    requiredProgrammesText: toText(eligibility.requiredProgrammes),
    semesterMin: toNumberText(eligibility.semesterMin),
    semesterMax: toNumberText(eligibility.semesterMax),
    requiresCnic: Boolean(eligibility.requiresCnic),
    requiresDomicile: Boolean(eligibility.requiresDomicile),
    otherRequirements: mapRequirements(eligibility.otherRequirements),
    documents: mapDocuments(initial.documents),
  };
};

const parseList = value =>
  String(value || '')
    .split(',')
    .map(item => item.trim())
    .filter(Boolean);

const numberOrNull = value => (String(value).trim() === '' ? null : Number(value));

const isFullUrl = value => /^https?:\/\/.+/i.test(String(value).trim());

export default function OpportunityForm({ initial = {}, submitLabel = 'Create opportunity', onSubmit }) {
  const [values, setValues] = useState(() => buildInitial(initial));
  const [sources, setSources] = useState([]);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    opportunityService
      .getSources()
      .then(items => active && setSources(items))
      .catch(() => active && setSources([]));
    return () => {
      active = false;
    };
  }, []);

  const linkedSource = useMemo(
    () => sources.find(source => source.id === values.sourceId),
    [sources, values.sourceId],
  );

  const update = (field, value) => {
    setValues(current => ({ ...current, [field]: value }));
    setErrors(current => ({ ...current, [field]: undefined }));
  };

  const updateRow = (field, index, patch) => {
    setValues(current => ({
      ...current,
      [field]: current[field].map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)),
    }));
  };

  const addRow = (field, row) => {
    setValues(current => ({ ...current, [field]: [...current[field], row] }));
  };

  const removeRow = (field, index) => {
    setValues(current => ({ ...current, [field]: current[field].filter((_, rowIndex) => rowIndex !== index) }));
  };

  const handleSourceChange = sourceId => {
    const match = sources.find(source => source.id === sourceId);
    setValues(current => ({
      ...current,
      sourceId,
      sourceUrl: match ? match.url : current.sourceUrl,
      sourceVerified: match ? match.verified : current.sourceVerified,
    }));
    setErrors(current => ({ ...current, sourceId: undefined, sourceUrl: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!values.title.trim()) next.title = 'Title is required.';
    if (!values.organization.trim()) next.organization = 'Organization is required.';
    if (!values.location.trim()) next.location = 'Location is required.';
    if (values.description.trim().length < 20) next.description = 'Add at least 20 characters of description.';
    if (values.deadline) {
      const date = new Date(values.deadline);
      if (Number.isNaN(date.getTime())) next.deadline = 'Enter a valid date.';
    }
    if (values.opensAt) {
      const date = new Date(values.opensAt);
      if (Number.isNaN(date.getTime())) next.opensAt = 'Enter a valid date.';
    }
    if (!values.sourceId && !values.sourceUrl.trim()) {
      next.sourceUrl = 'Pick an official portal or paste its URL.';
    } else if (values.sourceUrl.trim() && !isFullUrl(values.sourceUrl)) {
      next.sourceUrl = 'Use a full URL starting with http:// or https://.';
    }
    if (values.applicationUrl.trim() && !isFullUrl(values.applicationUrl)) {
      next.applicationUrl = 'Use a full URL starting with http:// or https://.';
    }
    const experience = Number(values.minExperienceYears || 0);
    if (!Number.isInteger(experience) || experience < 0 || experience > 40) {
      next.minExperienceYears = 'Use a whole number between 0 and 40.';
    }

    const ranges = [
      ['minCgpa', 'Minimum CGPA', 0, 4],
      ['minPercentage', 'Minimum percentage', 0, 100],
      ['minAge', 'Minimum age', 10, 80],
      ['maxAge', 'Maximum age', 14, 80],
      ['semesterMin', 'Minimum semester', 1, 12],
      ['semesterMax', 'Maximum semester', 1, 12],
    ];
    ranges.forEach(([key, label, min, max]) => {
      if (String(values[key]).trim() === '') return;
      const parsed = Number(values[key]);
      if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
        next[key] = `${label} must be between ${min} and ${max}.`;
      }
    });
    if (
      String(values.minAge).trim() !== '' &&
      String(values.maxAge).trim() !== '' &&
      Number(values.maxAge) < Number(values.minAge) &&
      !next.maxAge
    ) {
      next.maxAge = 'Maximum age cannot be lower than the minimum age.';
    }
    if (
      String(values.semesterMin).trim() !== '' &&
      String(values.semesterMax).trim() !== '' &&
      Number(values.semesterMax) < Number(values.semesterMin) &&
      !next.semesterMax
    ) {
      next.semesterMax = 'Maximum semester cannot be lower than the minimum semester.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async event => {
    event.preventDefault();
    setError('');
    if (!validate()) return;

    const eligibility = {
      minCgpa: numberOrNull(values.minCgpa),
      minPercentage: numberOrNull(values.minPercentage),
      minAge: numberOrNull(values.minAge),
      maxAge: numberOrNull(values.maxAge),
      gender: values.gender || 'Any',
      domicileDistrict: values.domicileDistrict.trim(),
      domicileProvince: values.domicileProvince.trim(),
      eligibleProvinces: parseList(values.eligibleProvincesText),
      requiredProgrammes: parseList(values.requiredProgrammesText),
      semesterMin: numberOrNull(values.semesterMin),
      semesterMax: numberOrNull(values.semesterMax),
      requiresCnic: Boolean(values.requiresCnic),
      requiresDomicile: Boolean(values.requiresDomicile),
      otherRequirements: values.otherRequirements
        .filter(row => row.label.trim())
        .map(row => ({ label: row.label.trim(), description: row.description.trim() })),
    };

    const documents = values.documents
      .filter(row => row.name.trim())
      .map(row => ({ name: row.name.trim(), mandatory: Boolean(row.mandatory), notes: row.notes.trim() }));

    const payload = {
      title: values.title.trim(),
      organization: values.organization.trim(),
      category: values.category,
      location: values.location.trim(),
      province: values.province.trim(),
      district: values.district.trim(),
      deadline: values.deadline || null,
      opensAt: values.opensAt || null,
      postedAt: values.postedAt || null,
      status: values.status,
      description: values.description.trim(),
      requiredSkills: parseList(values.requiredSkillsText),
      education: values.education,
      minExperienceYears: Number(values.minExperienceYears || 0),
      sourceId: values.sourceId,
      sourceUrl: values.sourceUrl.trim(),
      applicationUrl: values.applicationUrl.trim(),
      applicationProcedure: values.applicationProcedure.trim(),
      tags: parseList(values.tagsText),
      featured: values.featured,
      sourceVerified: values.sourceVerified,
      eligibility,
      documents,
    };
    setSaving(true);
    try {
      await onSubmit(payload);
    } catch (err) {
      setError(err.message || 'Could not save the opportunity.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </p>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-primary">Listing details</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Title" htmlFor="title" required error={errors.title} className="sm:col-span-2">
            <input
              id="title"
              value={values.title}
              onChange={event => update('title', event.target.value)}
              placeholder="e.g. HEC Need-Based Scholarship 2027"
              className={inputClass(errors.title)}
            />
          </Field>

          <Field label="Organization" htmlFor="organization" required error={errors.organization}>
            <input
              id="organization"
              value={values.organization}
              onChange={event => update('organization', event.target.value)}
              placeholder="Who is offering this?"
              className={inputClass(errors.organization)}
            />
          </Field>

          <Field label="Location" htmlFor="location" required error={errors.location}>
            <input
              id="location"
              value={values.location}
              onChange={event => update('location', event.target.value)}
              placeholder="e.g. Quetta / Online / Pakistan"
              className={inputClass(errors.location)}
            />
          </Field>

          <Field label="Province" htmlFor="province" hint="e.g. Balochistan, Sindh, Federal">
            <input
              id="province"
              value={values.province}
              onChange={event => update('province', event.target.value)}
              placeholder="Balochistan"
              className={inputClass()}
            />
          </Field>

          <Field label="District" htmlFor="district" hint="Leave blank if the opening is not district-specific.">
            <input
              id="district"
              value={values.district}
              onChange={event => update('district', event.target.value)}
              placeholder="Quetta"
              className={inputClass()}
            />
          </Field>

          <Field label="Category" htmlFor="category" required>
            <select
              id="category"
              value={values.category}
              onChange={event => update('category', event.target.value)}
              className={inputClass()}
            >
              {CATEGORIES.map(item => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Deadline" htmlFor="deadline" error={errors.deadline} hint="Leave blank for a rolling intake.">
            <input
              id="deadline"
              type="date"
              value={values.deadline}
              onChange={event => update('deadline', event.target.value)}
              className={inputClass(errors.deadline)}
            />
          </Field>

          <Field label="Opens on" htmlFor="opensAt" error={errors.opensAt} hint="When do applications open?">
            <input
              id="opensAt"
              type="date"
              value={values.opensAt}
              onChange={event => update('opensAt', event.target.value)}
              className={inputClass(errors.opensAt)}
            />
          </Field>

          <Field label="Posted date" htmlFor="postedAt" hint="Defaults to today when left blank.">
            <input
              id="postedAt"
              type="date"
              value={values.postedAt}
              onChange={event => update('postedAt', event.target.value)}
              className={inputClass()}
            />
          </Field>

          <Field label="Listing status" htmlFor="status" hint="Drafts stay hidden from students until published.">
            <select
              id="status"
              value={values.status}
              onChange={event => update('status', event.target.value)}
              className={inputClass()}
            >
              {OPTIONS.statuses.map(status => (
                <option key={status} value={status}>
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Description" htmlFor="description" required error={errors.description} className="sm:col-span-2">
            <textarea
              id="description"
              rows={4}
              value={values.description}
              onChange={event => update('description', event.target.value)}
              placeholder="Summarize eligibility, benefits and how to apply."
              className={inputClass(errors.description)}
            />
          </Field>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-primary">Eligibility rules</h2>
        <p className="mt-1 text-sm text-slate-500">
          These fields power the student eligibility checker. Leave a number blank when there is no limit.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Education level" htmlFor="education">
            <select
              id="education"
              value={values.education}
              onChange={event => update('education', event.target.value)}
              className={inputClass()}
            >
              {EDUCATION_LEVELS.map(level => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Minimum experience (years)" htmlFor="minExperienceYears" error={errors.minExperienceYears}>
            <input
              id="minExperienceYears"
              type="number"
              min="0"
              max="40"
              step="1"
              value={values.minExperienceYears}
              onChange={event => update('minExperienceYears', event.target.value)}
              className={inputClass(errors.minExperienceYears)}
            />
          </Field>

          <Field label="Minimum CGPA" htmlFor="minCgpa" error={errors.minCgpa} hint="0 – 4 scale">
            <input
              id="minCgpa"
              type="number"
              min="0"
              max="4"
              step="0.01"
              value={values.minCgpa}
              onChange={event => update('minCgpa', event.target.value)}
              placeholder="e.g. 2.5"
              className={inputClass(errors.minCgpa)}
            />
          </Field>

          <Field label="Minimum percentage" htmlFor="minPercentage" error={errors.minPercentage} hint="0 – 100">
            <input
              id="minPercentage"
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={values.minPercentage}
              onChange={event => update('minPercentage', event.target.value)}
              placeholder="e.g. 60"
              className={inputClass(errors.minPercentage)}
            />
          </Field>

          <Field label="Minimum age" htmlFor="minAge" error={errors.minAge}>
            <input
              id="minAge"
              type="number"
              min="10"
              max="80"
              step="1"
              value={values.minAge}
              onChange={event => update('minAge', event.target.value)}
              className={inputClass(errors.minAge)}
            />
          </Field>

          <Field label="Maximum age" htmlFor="maxAge" error={errors.maxAge}>
            <input
              id="maxAge"
              type="number"
              min="14"
              max="80"
              step="1"
              value={values.maxAge}
              onChange={event => update('maxAge', event.target.value)}
              className={inputClass(errors.maxAge)}
            />
          </Field>

          <Field label="Gender" htmlFor="gender">
            <select
              id="gender"
              value={values.gender}
              onChange={event => update('gender', event.target.value)}
              className={inputClass()}
            >
              {OPTIONS.genders.map(gender => (
                <option key={gender} value={gender}>
                  {gender}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Domicile district" htmlFor="domicileDistrict" hint="Leave blank if any district qualifies.">
            <input
              id="domicileDistrict"
              value={values.domicileDistrict}
              onChange={event => update('domicileDistrict', event.target.value)}
              placeholder="e.g. Quetta"
              className={inputClass()}
            />
          </Field>

          <Field label="Domicile province" htmlFor="domicileProvince">
            <input
              id="domicileProvince"
              value={values.domicileProvince}
              onChange={event => update('domicileProvince', event.target.value)}
              placeholder="e.g. Balochistan"
              className={inputClass()}
            />
          </Field>

          <Field label="Semester from" htmlFor="semesterMin" error={errors.semesterMin}>
            <input
              id="semesterMin"
              type="number"
              min="1"
              max="12"
              step="1"
              value={values.semesterMin}
              onChange={event => update('semesterMin', event.target.value)}
              className={inputClass(errors.semesterMin)}
            />
          </Field>

          <Field label="Semester to" htmlFor="semesterMax" error={errors.semesterMax}>
            <input
              id="semesterMax"
              type="number"
              min="1"
              max="12"
              step="1"
              value={values.semesterMax}
              onChange={event => update('semesterMax', event.target.value)}
              className={inputClass(errors.semesterMax)}
            />
          </Field>

          <Field
            label="Eligible provinces"
            htmlFor="eligibleProvincesText"
            hint="Comma separated, e.g. Balochistan, Sindh"
            className="sm:col-span-2"
          >
            <input
              id="eligibleProvincesText"
              value={values.eligibleProvincesText}
              onChange={event => update('eligibleProvincesText', event.target.value)}
              placeholder="Balochistan"
              className={inputClass()}
            />
          </Field>

          <Field
            label="Required programmes"
            htmlFor="requiredProgrammesText"
            hint="Comma separated, e.g. Computer Science, Engineering"
            className="sm:col-span-2"
          >
            <input
              id="requiredProgrammesText"
              value={values.requiredProgrammesText}
              onChange={event => update('requiredProgrammesText', event.target.value)}
              placeholder="Computer Science, Business Administration"
              className={inputClass()}
            />
          </Field>

          <Field
            label="Required skills"
            htmlFor="requiredSkillsText"
            hint="Comma separated, e.g. Python, Data Analysis"
            className="sm:col-span-2"
          >
            <input
              id="requiredSkillsText"
              value={values.requiredSkillsText}
              onChange={event => update('requiredSkillsText', event.target.value)}
              placeholder="Python, Communication, Excel"
              className={inputClass()}
            />
          </Field>
        </div>
        {values.requiredSkillsText.trim() && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {parseList(values.requiredSkillsText).map(skill => (
              <span key={skill} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                {skill}
              </span>
            ))}
          </div>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
            <input
              type="checkbox"
              checked={values.requiresCnic}
              onChange={event => update('requiresCnic', event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-secondary focus:ring-secondary"
            />
            <span>
              <span className="block text-sm font-semibold text-primary">CNIC required</span>
              <span className="block text-xs text-slate-500">Applicants must hold a valid CNIC.</span>
            </span>
          </label>

          <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
            <input
              type="checkbox"
              checked={values.requiresDomicile}
              onChange={event => update('requiresDomicile', event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-secondary focus:ring-secondary"
            />
            <span>
              <span className="block text-sm font-semibold text-primary">Domicile certificate required</span>
              <span className="block text-xs text-slate-500">Applicants must prove local domicile.</span>
            </span>
          </label>
        </div>

        <RowEditor
          title="Other eligibility requirements"
          description="Free-form rules that do not fit the fields above."
          addLabel="Add requirement"
          onAdd={() => addRow('otherRequirements', { label: '', description: '' })}
          empty={!values.otherRequirements.length}
          emptyText="No extra requirements added."
          className="mt-4"
        >
          {values.otherRequirements.map((row, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto] sm:items-start">
              <Field label={`Requirement ${index + 1}`} htmlFor={`requirement-label-${index}`}>
                <input
                  id={`requirement-label-${index}`}
                  value={row.label}
                  onChange={event => updateRow('otherRequirements', index, { label: event.target.value })}
                  placeholder="e.g. Must not hold another scholarship"
                  className={inputClass()}
                />
              </Field>
              <Field label="Details" htmlFor={`requirement-description-${index}`}>
                <input
                  id={`requirement-description-${index}`}
                  value={row.description}
                  onChange={event => updateRow('otherRequirements', index, { description: event.target.value })}
                  placeholder="Optional explanation"
                  className={inputClass()}
                />
              </Field>
              <button
                type="button"
                onClick={() => removeRow('otherRequirements', index)}
                className="inline-flex items-center gap-1 self-end rounded-lg border border-slate-300 px-3 py-2.5 text-xs font-semibold text-rose-600 hover:border-rose-300 hover:bg-rose-50"
                aria-label={`Remove requirement ${index + 1}`}
              >
                <FaTrashAlt aria-hidden="true" />
              </button>
            </div>
          ))}
        </RowEditor>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-primary">Source & verification</h2>
        <p className="mt-1 text-sm text-slate-500">
          Listings should point to a real, official portal so students can confirm the opening.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Official portal" htmlFor="sourceId">
            <select
              id="sourceId"
              value={values.sourceId}
              onChange={event => handleSourceChange(event.target.value)}
              className={inputClass()}
            >
              <option value="">Custom link / not listed</option>
              {sources.map(source => (
                <option key={source.id} value={source.id}>
                  {source.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Source URL" htmlFor="sourceUrl" error={errors.sourceUrl}>
            <input
              id="sourceUrl"
              type="url"
              value={values.sourceUrl}
              onChange={event => update('sourceUrl', event.target.value)}
              placeholder="https://…"
              className={inputClass(errors.sourceUrl)}
            />
            {linkedSource && (
              <a
                href={linkedSource.url}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-secondary hover:underline"
              >
                Open {linkedSource.operator || 'portal'} <FaExternalLinkAlt aria-hidden="true" />
              </a>
            )}
          </Field>

          <Field
            label="Official application link"
            htmlFor="applicationUrl"
            error={errors.applicationUrl}
            hint="Where students actually apply. This is a discovery platform, so the link matters."
            className="sm:col-span-2"
          >
            <input
              id="applicationUrl"
              type="url"
              value={values.applicationUrl}
              onChange={event => update('applicationUrl', event.target.value)}
              placeholder="https://…"
              className={inputClass(errors.applicationUrl)}
            />
          </Field>

          <Field
            label="Application procedure"
            htmlFor="applicationProcedure"
            hint="Step-by-step instructions students should follow on the official portal."
            className="sm:col-span-2"
          >
            <textarea
              id="applicationProcedure"
              rows={4}
              value={values.applicationProcedure}
              onChange={event => update('applicationProcedure', event.target.value)}
              placeholder="Create an account on the portal, upload documents, then submit before the deadline."
              className={inputClass()}
            />
          </Field>

          <Field label="Tags" htmlFor="tagsText" hint="Comma separated, e.g. Government, Fully funded" className="sm:col-span-2">
            <input
              id="tagsText"
              value={values.tagsText}
              onChange={event => update('tagsText', event.target.value)}
              placeholder="Government, Fully funded, Balochistan"
              className={inputClass()}
            />
          </Field>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
            <input
              type="checkbox"
              checked={values.featured}
              onChange={event => update('featured', event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-secondary focus:ring-secondary"
            />
            <span>
              <span className="block text-sm font-semibold text-primary">Feature on the home page</span>
              <span className="block text-xs text-slate-500">Featured listings appear first for everyone.</span>
            </span>
          </label>

          <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
            <input
              type="checkbox"
              checked={values.sourceVerified}
              onChange={event => update('sourceVerified', event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-secondary focus:ring-secondary"
            />
            <span>
              <span className="flex items-center gap-1 text-sm font-semibold text-primary">
                <FaCheckCircle className="text-teal-600" aria-hidden="true" /> Source verified
              </span>
              <span className="block text-xs text-slate-500">I opened the portal and confirmed this opening.</span>
            </span>
          </label>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-primary">Documents students need</h2>
        <p className="mt-1 text-sm text-slate-500">
          Mark each document as mandatory or optional so students can prepare before applying on the official portal.
        </p>

        <RowEditor
          addLabel="Add document"
          onAdd={() => addRow('documents', { name: '', notes: '', mandatory: true })}
          empty={!values.documents.length}
          emptyText="No documents listed yet."
          className="mt-4"
        >
          {values.documents.map((row, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-start">
              <Field label={`Document ${index + 1}`} htmlFor={`document-name-${index}`}>
                <input
                  id={`document-name-${index}`}
                  value={row.name}
                  onChange={event => updateRow('documents', index, { name: event.target.value })}
                  placeholder="e.g. CNIC copy"
                  className={inputClass()}
                />
              </Field>
              <Field label="Notes" htmlFor={`document-notes-${index}`}>
                <input
                  id={`document-notes-${index}`}
                  value={row.notes}
                  onChange={event => updateRow('documents', index, { notes: event.target.value })}
                  placeholder="Optional guidance"
                  className={inputClass()}
                />
              </Field>
              <label
                htmlFor={`document-mandatory-${index}`}
                className="flex items-center gap-2 self-end pb-3 text-sm text-slate-700"
              >
                <input
                  id={`document-mandatory-${index}`}
                  type="checkbox"
                  checked={row.mandatory}
                  onChange={event => updateRow('documents', index, { mandatory: event.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-secondary focus:ring-secondary"
                />
                Mandatory
              </label>
              <button
                type="button"
                onClick={() => removeRow('documents', index)}
                className="inline-flex items-center gap-1 self-end rounded-lg border border-slate-300 px-3 py-2.5 text-xs font-semibold text-rose-600 hover:border-rose-300 hover:bg-rose-50"
                aria-label={`Remove document ${index + 1}`}
              >
                <FaTrashAlt aria-hidden="true" />
              </button>
            </div>
          ))}
        </RowEditor>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-primary px-5 py-2.5 font-semibold text-white hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? 'Saving…' : submitLabel}
        </button>
        <Link
          to="/admin/opportunities"
          className="rounded-lg border border-slate-300 px-5 py-2.5 font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}

function RowEditor({ title, description, addLabel, onAdd, empty, emptyText, children, className = '' }) {
  return (
    <div className={`rounded-lg border border-dashed border-slate-300 p-4 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          {title ? <h3 className="text-sm font-semibold text-primary">{title}</h3> : null}
          {description && <p className="text-xs text-slate-500">{description}</p>}
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-secondary hover:text-secondary"
        >
          <FaPlus aria-hidden="true" /> {addLabel}
        </button>
      </div>
      <div className="mt-3 space-y-3">
        {empty ? <p className="text-xs text-slate-500">{emptyText}</p> : children}
      </div>
    </div>
  );
}

function inputClass(error) {
  return `mt-1 w-full rounded-lg border px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:ring-2 ${
    error
      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
      : 'border-slate-300 focus:border-secondary focus:ring-teal-100'
  }`;
}

function Field({ label, htmlFor, required = false, error, hint, className = '', children }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="ml-0.5 text-rose-600">*</span>}
      </label>
      {children}
      {error ? (
        <p className="mt-1 text-xs font-medium text-rose-600">{error}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>
      )}
    </div>
  );
}
