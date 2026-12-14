// src/pages/student/Profile.jsx
// Profile details feed the eligibility engine, so keep every field as complete as possible.
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaCheckCircle, FaInfoCircle } from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext';
import { studentService, EDUCATION_LEVELS } from '../../services/api';
import ProgressBar from '../../components/ProgressBar';
import { initials, todayISO } from '../../utils/format';

const PROVINCES = [
  'Balochistan',
  'Punjab',
  'Sindh',
  'Khyber Pakhtunkhwa',
  'Gilgit-Baltistan',
  'Azad Jammu & Kashmir',
  'Islamabad Capital Territory',
];

const toDateInput = value => (value ? String(value).slice(0, 10) : '');

const numberOrNull = value => {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
};

const COMPLETENESS_FIELDS = [
  ['name', 'Full name'],
  ['email', 'Email'],
  ['education', 'Highest education'],
  ['province', 'Province'],
  ['district', 'District'],
  ['degreeProgramme', 'Degree programme'],
  ['semester', 'Current semester'],
  ['cgpa', 'CGPA'],
  ['gender', 'Gender'],
  ['domicileProvince', 'Domicile province'],
  ['domicileDistrict', 'Domicile district'],
  ['nationality', 'Nationality'],
  ['graduationStatus', 'Graduation status'],
];

export default function Profile() {
  const { refreshUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    studentService
      .getProfile()
      .then(result => active && setProfile(result))
      .catch(err => active && setError(err.message));
    return () => {
      active = false;
    };
  }, []);

  const submit = async event => {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');

    const form = new FormData(event.currentTarget);
    const text = key => String(form.get(key) || '').trim();
    const list = key =>
      String(form.get(key) || '')
        .split(',')
        .map(item => item.trim())
        .filter(Boolean);

    const data = {
      name: text('name'),
      email: text('email'),
      phone: text('phone'),
      dateOfBirth: text('dateOfBirth') || null,
      gender: text('gender') || null,
      city: text('city'),
      province: text('province'),
      district: text('district'),
      education: form.get('education'),
      fieldOfStudy: text('fieldOfStudy'),
      degreeProgramme: text('degreeProgramme'),
      institution: text('institution'),
      semester: numberOrNull(form.get('semester')),
      cgpa: numberOrNull(form.get('cgpa')),
      cgpaScale: numberOrNull(form.get('cgpaScale')) ?? 4,
      graduationYear: numberOrNull(form.get('graduationYear')),
      experienceYears: numberOrNull(form.get('experienceYears')) ?? 0,
      hasCnic: form.get('hasCnic') === '' ? null : form.get('hasCnic') === 'yes',
      domicileProvince: text('domicileProvince'),
      domicileDistrict: text('domicileDistrict'),
      nationality: text('nationality'),
      graduationStatus: text('graduationStatus') || null,
      skills: list('skills'),
      interests: list('interests'),
      bio: text('bio'),
    };

    try {
      const updated = await studentService.updateProfile(data);
      setProfile(updated);
      refreshUser();
      setMessage('Profile saved. Your eligibility results and recommendations will refresh on the next visit.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!profile) {
    return error ? (
      <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>
    ) : (
      <p role="status" className="py-10 text-center">Loading profile…</p>
    );
  }

  const filled = COMPLETENESS_FIELDS.filter(([key]) => Boolean(profile[key]));
  const completeness = Math.round((filled.length / COMPLETENESS_FIELDS.length) * 100);
  const missing = COMPLETENESS_FIELDS.filter(([key]) => !profile[key]).map(([, label]) => label);

  const fieldClass = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5';
  const labelClass = 'block text-sm font-medium text-slate-700';

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center gap-4">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-xl font-bold text-accent">
          {initials(profile.name)}
        </span>
        <div>
          <h1 className="text-3xl font-bold text-primary">My profile</h1>
          <p className="mt-1 text-slate-600">
            Keep your academic and domicile details current. Raah-E-Youth Portal uses them only to check which
            opportunities you may be eligible for.
          </p>
        </div>
        <div className="ml-auto w-full max-w-xs">
          <ProgressBar
            value={completeness}
            label="Profile completeness"
            tone={completeness === 100 ? 'bg-teal-600' : 'bg-secondary'}
          />
        </div>
      </header>

      {message && (
        <p role="status" className="rounded-lg bg-teal-50 p-3 text-sm text-teal-900">{message}</p>
      )}
      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>
      )}

      {missing.length > 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
            <FaInfoCircle aria-hidden="true" className="text-amber-600" />
            Add these details to get more accurate eligibility results
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {missing.map(label => (
              <span key={label} className="rounded-full bg-white px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
                {label}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <p className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900">
          <FaCheckCircle aria-hidden="true" className="text-teal-600" />
          Your profile has all the details the eligibility checker looks at.
        </p>
      )}

      <form onSubmit={submit} className="max-w-3xl space-y-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <fieldset className="space-y-4">
          <legend className="text-xl font-bold text-primary">Personal details</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Full name
              <input name="name" required defaultValue={profile.name} className={fieldClass} />
            </label>
            <label className={labelClass}>
              Email
              <input name="email" type="email" required defaultValue={profile.email} className={fieldClass} />
            </label>
            <label className={labelClass}>
              Phone number
              <input name="phone" type="tel" defaultValue={profile.phone || ''} placeholder="+92 300 1234567" className={fieldClass} />
            </label>
            <label className={labelClass}>
              Date of birth
              <input
                name="dateOfBirth"
                type="date"
                max={todayISO()}
                defaultValue={toDateInput(profile.dateOfBirth)}
                className={fieldClass}
              />
            </label>
            <label className={labelClass}>
              Gender
              <select name="gender" defaultValue={profile.gender || ''} className={fieldClass}>
                <option value="">Prefer not to say</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </label>
            <label className={labelClass}>
              Nationality
              <input name="nationality" defaultValue={profile.nationality || ''} placeholder="Pakistani" className={fieldClass} />
            </label>
            <label className={labelClass}>
              CNIC available
              <select name="hasCnic" defaultValue={profile.hasCnic === null ? '' : profile.hasCnic ? 'yes' : 'no'} className={fieldClass}>
                <option value="">Not specified</option>
                <option value="yes">Yes, I have a CNIC</option>
                <option value="no">No CNIC yet</option>
              </select>
            </label>
            <label className={labelClass}>
              City / district
              <input name="city" defaultValue={profile.city || ''} placeholder="Quetta" className={fieldClass} />
            </label>
            <label className={labelClass}>
              Province
              <select name="province" defaultValue={profile.province || ''} className={fieldClass}>
                <option value="">Select province</option>
                {PROVINCES.map(province => <option key={province}>{province}</option>)}
              </select>
            </label>
            <label className={labelClass}>
              District
              <input name="district" defaultValue={profile.district || ''} placeholder="Quetta" className={fieldClass} />
            </label>
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="text-xl font-bold text-primary">Education</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Highest education
              <select name="education" defaultValue={profile.education || 'Bachelor'} className={fieldClass}>
                {EDUCATION_LEVELS.filter(level => level !== 'Any').map(level => (
                  <option key={level}>{level}</option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              Field of study
              <input name="fieldOfStudy" defaultValue={profile.fieldOfStudy || ''} placeholder="Computer Science" className={fieldClass} />
            </label>
            <label className={labelClass}>
              Degree programme
              <input name="degreeProgramme" defaultValue={profile.degreeProgramme || ''} placeholder="BS Computer Science" className={fieldClass} />
            </label>
            <label className={labelClass}>
              Institution
              <input name="institution" defaultValue={profile.institution || ''} placeholder="University of Balochistan" className={fieldClass} />
            </label>
            <label className={labelClass}>
              Graduation status
              <select name="graduationStatus" defaultValue={profile.graduationStatus || ''} className={fieldClass}>
                <option value="">Not specified</option>
                <option value="Studying">Currently studying</option>
                <option value="Graduated">Graduated</option>
                <option value="Not Applicable">Not applicable</option>
              </select>
            </label>
            <label className={labelClass}>
              Current semester
              <input
                name="semester"
                type="number"
                min="1"
                max="12"
                step="1"
                defaultValue={profile.semester ?? ''}
                placeholder="e.g. 5"
                className={fieldClass}
              />
            </label>
            <label className={labelClass}>
              Graduation year
              <input
                name="graduationYear"
                type="number"
                min="1950"
                max="2100"
                step="1"
                defaultValue={profile.graduationYear ?? ''}
                placeholder="e.g. 2027"
                className={fieldClass}
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className={labelClass}>
                CGPA
                <input
                  name="cgpa"
                  type="number"
                  min="0"
                  max="10"
                  step="0.01"
                  defaultValue={profile.cgpa ?? ''}
                  placeholder="3.60"
                  className={fieldClass}
                />
              </label>
              <label className={labelClass}>
                CGPA scale
                <select name="cgpaScale" defaultValue={String(profile.cgpaScale ?? 4)} className={fieldClass}>
                  <option value="4">4.0</option>
                  <option value="5">5.0</option>
                  <option value="10">10.0</option>
                </select>
              </label>
            </div>
            <label className={labelClass}>
              Years of experience
              <input
                name="experienceYears"
                type="number"
                min="0"
                max="60"
                defaultValue={profile.experienceYears || 0}
                className={fieldClass}
              />
            </label>
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="text-xl font-bold text-primary">Domicile</legend>
          <p className="text-sm text-slate-600">
            Many Balochistan opportunities are reserved for candidates with a local domicile, so keep this accurate.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Domicile province
              <select name="domicileProvince" defaultValue={profile.domicileProvince || ''} className={fieldClass}>
                <option value="">Select domicile province</option>
                {PROVINCES.map(province => <option key={province}>{province}</option>)}
              </select>
            </label>
            <label className={labelClass}>
              Domicile district
              <input name="domicileDistrict" defaultValue={profile.domicileDistrict || ''} placeholder="Gwadar" className={fieldClass} />
            </label>
          </div>
        </fieldset>

        <fieldset className="space-y-4">
          <legend className="text-xl font-bold text-primary">Skills and interests</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Skills (comma separated)
              <input
                name="skills"
                defaultValue={(profile.skills || []).join(', ')}
                placeholder="Python, Excel, Data Analysis"
                className={fieldClass}
              />
            </label>
            <label className={labelClass}>
              Interests (comma separated)
              <input
                name="interests"
                defaultValue={(profile.interests || []).join(', ')}
                placeholder="Scholarships, Internships, Environment"
                className={fieldClass}
              />
            </label>
          </div>
          <label className={labelClass}>
            Short bio
            <textarea
              name="bio"
              rows={3}
              defaultValue={profile.bio || ''}
              placeholder="A short introduction for your profile."
              className={fieldClass}
            />
          </label>
        </fieldset>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-primary px-5 py-3 font-semibold text-white hover:bg-secondary disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save profile'}
          </button>
          <Link to="/student/recommended" className="text-sm font-semibold text-secondary hover:underline">
            View my recommendations →
          </Link>
          <Link to="/student/skill-gap" className="text-sm font-semibold text-secondary hover:underline">
            View skill gap →
          </Link>
          <Link to="/student/settings" className="text-sm font-semibold text-slate-600 hover:underline">
            Account settings →
          </Link>
        </div>
      </form>

      <div className="max-w-3xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold text-primary">Skills on your profile</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {profile.skills?.length ? (
            profile.skills.map(skill => (
              <span key={skill} className="rounded-full bg-teal-50 px-3 py-1 text-sm text-secondary">{skill}</span>
            ))
          ) : (
            <p className="text-sm text-slate-500">No skills added yet.</p>
          )}
        </div>
      </div>
    </section>
  );
}
