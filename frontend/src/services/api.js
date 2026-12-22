// src/services/api.js
/**
 * Single service layer for Raah-E-Youth Portal.
 *
 * Every page talks to these functions only. Each function has:
 *   1. a mock implementation backed by localStorage + src/mock/data.js
 *   2. a real REST call using `apiClient`, ready for the Express backend.
 *
 * Set VITE_USE_MOCK=false (and VITE_API_URL) in .env to switch to the API
 * without touching any page component.
 */
import axios from 'axios';
import {
  DATA_VERSION,
  CATEGORIES,
  EDUCATION_LEVELS,
  APPLICATION_STATUSES,
  mockUsers,
  mockOpportunities,
  mockApplications,
  mockSources,
  mockNotifications,
  mockSettings,
} from '../mock/data';

export const USE_MOCK = String(import.meta.env.VITE_USE_MOCK ?? 'false') === 'true';

export { CATEGORIES, EDUCATION_LEVELS, APPLICATION_STATUSES };

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Surface the API's error message instead of axios' generic
// "Request failed with status code ..." text.
apiClient.interceptors.response.use(
  response => response,
  error => {
    const payload = error.response?.data?.error;
    if (payload?.message) {
      error.message = payload.message;
      error.details = payload.details;
      error.code = payload.code;
    }
    const url = String(error.config?.url || '');
    const isAuthCall = url.includes('/auth/login') || url.includes('/auth/register');
    if (error.response?.status === 401 && !isAuthCall && localStorage.getItem('token')) {
      apiClient.__sessionExpired?.();
    }
    return Promise.reject(error);
  },
);

const wait = (ms = 220) => new Promise(resolve => setTimeout(resolve, ms));
// The API wraps payloads in { success, message, data }; pages keep receiving the
// bare payload, exactly like the mock service functions below.
const live = async config => {
  const { data } = await apiClient.request(config);
  if (data && typeof data === 'object' && data.success === true && 'data' in data) return data.data;
  return data;
};
const emit = name => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(name));
};

/* ------------------------------------------------------------------ */
/* Local storage helpers                                               */
/* ------------------------------------------------------------------ */

const read = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
};
const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));

let seeded = false;
export function ensureSeed() {
  if (typeof localStorage === 'undefined') return;
  if (seeded) return;
  seeded = true;
  if (localStorage.getItem('raahnuma.dataVersion') === DATA_VERSION) return;
  write('raahnuma.opportunities', mockOpportunities);
  write('raahnuma.users', mockUsers);
  write('raahnuma.applications', mockApplications);
  write('raahnuma.sources', mockSources);
  write('raahnuma.notifications', mockNotifications);
  Object.keys(localStorage)
    .filter(key => key.startsWith('raahnuma.notifications.'))
    .forEach(key => localStorage.removeItem(key));
  localStorage.setItem('raahnuma.dataVersion', DATA_VERSION);
}

const getUsers = () => {
  ensureSeed();
  return read('raahnuma.users', mockUsers);
};
const setUsers = value => write('raahnuma.users', value);
const getOpportunities = () => {
  ensureSeed();
  return read('raahnuma.opportunities', mockOpportunities);
};
const setOpportunities = value => write('raahnuma.opportunities', value);
const getApplications = () => {
  ensureSeed();
  return read('raahnuma.applications', mockApplications);
};
const setApplications = value => write('raahnuma.applications', value);
const getSources = () => {
  ensureSeed();
  return read('raahnuma.sources', mockSources);
};
const setSources = value => write('raahnuma.sources', value);
const getAllNotifications = () => {
  ensureSeed();
  return read('raahnuma.notifications', mockNotifications);
};
const setAllNotifications = value => write('raahnuma.notifications', value);

const today = () => new Date().toISOString().slice(0, 10);

const sortOpportunities = (list, sort) => {
  const copy = [...list];
  if (sort === 'deadline') {
    return copy.sort((a, b) => {
      if (!a.deadline) return 1;
      if (!b.deadline) return -1;
      return new Date(a.deadline) - new Date(b.deadline);
    });
  }
  if (sort === 'title') return copy.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === 'newest') return copy.sort((a, b) => new Date(b.postedAt) - new Date(a.postedAt));
  if (sort === 'category') return copy.sort((a, b) => a.category.localeCompare(b.category));
  return copy.sort((a, b) => Number(b.featured) - Number(a.featured) || new Date(b.postedAt) - new Date(a.postedAt));
};

const matchesSearch = (opportunity, term) => {
  if (!term) return true;
  const haystack = [
    opportunity.title,
    opportunity.description,
    opportunity.organization,
    opportunity.location,
    opportunity.category,
    ...(opportunity.tags || []),
    ...(opportunity.requiredSkills || []),
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(term.toLowerCase());
};

/* ------------------------------------------------------------------ */
/* Auth                                                               */
/* ------------------------------------------------------------------ */

let sessionUser = null;

const publicUser = user => ({ id: user.id, name: user.name, email: user.email, role: user.role });

function hydrateSession() {
  if (sessionUser) return sessionUser;
  if (typeof localStorage === 'undefined') return null;
  const stored = read('user', null);
  if (!stored) return null;
  if (!USE_MOCK) {
    sessionUser = stored;
    return sessionUser;
  }
  const users = getUsers();
  const match = users.find(user => user.id === stored.id) || users.find(user => user.email === stored.email);
  sessionUser = match ? { ...stored, ...publicUser(match) } : stored;
  write('user', sessionUser);
  return sessionUser;
}

export const authService = {
  isAuthenticated() {
    return Boolean(hydrateSession());
  },

  getCurrentUser() {
    return hydrateSession();
  },

  async login({ email, password }) {
    if (!USE_MOCK) {
      const data = await live({ method: 'post', url: '/auth/login', data: { email, password } });
      localStorage.setItem('token', data.token);
      write('user', data.user);
      sessionUser = data.user;
      return data;
    }
    ensureSeed();
    await wait(320);
    const user = getUsers().find(
      item => item.email.toLowerCase() === String(email).trim().toLowerCase() && item.password === password,
    );
    if (!user) {
      const error = new Error('Email or password is incorrect.');
      error.status = 401;
      throw error;
    }
    const token = `demo-${user.role}-${Date.now()}`;
    sessionUser = publicUser(user);
    localStorage.setItem('token', token);
    write('user', sessionUser);
    return { token, user: sessionUser };
  },

  async register({ name, email, password, role = 'student', city = 'Quetta' }) {
    if (!USE_MOCK) {
      const data = await live({ method: 'post', url: '/auth/register', data: { name, email, password, role } });
      localStorage.setItem('token', data.token);
      write('user', data.user);
      sessionUser = data.user;
      return data;
    }
    ensureSeed();
    await wait(320);
    const users = getUsers();
    const exists = users.some(item => item.email.toLowerCase() === String(email).trim().toLowerCase());
    if (exists) {
      const error = new Error('An account with this email already exists.');
      error.status = 409;
      throw error;
    }
    const newUser = {
      id: Date.now(),
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      password,
      role,
      city,
      education: 'Intermediate',
      skills: [],
    };
    setUsers([...users, newUser]);
    const notifications = getAllNotifications();
    setAllNotifications([
      {
        id: `welcome-${newUser.id}`,
        studentId: newUser.id,
        title: 'Welcome to Raah-E-Youth Portal',
        text: 'Add your education and skills to unlock eligibility checks and better matches.',
        type: 'info',
        read: false,
        date: today(),
        link: '/student/profile',
      },
      ...notifications,
    ]);
    return authService.login({ email: newUser.email, password });
  },

  clearSession() {
    sessionUser = null;
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },

  logout() {
    if (!USE_MOCK) {
      const token = localStorage.getItem('token');
      if (token) {
        apiClient.post('/auth/logout', undefined, { headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
      }
    }
    authService.clearSession();
  },

  async changePassword({ currentPassword, newPassword }) {
    if (!USE_MOCK) return live({ method: 'post', url: '/auth/change-password', data: { currentPassword, newPassword } });
    const user = hydrateSession();
    if (!user) throw new Error('Please sign in to continue.');
    const users = getUsers();
    const index = users.findIndex(item => item.id === user.id);
    if (index === -1 || users[index].password !== currentPassword) {
      throw new Error('Current password is incorrect.');
    }
    users[index] = { ...users[index], password: newPassword };
    setUsers(users);
    await wait(240);
    return { ok: true };
  },
};

/* ------------------------------------------------------------------ */
/* Opportunities & sources                                            */
/* ------------------------------------------------------------------ */

export const opportunityService = {
  getCategories() {
    return CATEGORIES;
  },

  getStatuses() {
    return APPLICATION_STATUSES;
  },

  async getAll({ search = '', category = '', sort = 'relevance', featured = false, ...filters } = {}) {
    if (!USE_MOCK) {
      const params = { search, category, sort, featured };
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') params[key] = value;
      });
      return live({ method: 'get', url: '/opportunities', params });
    }
    await wait(260);
    let result = getOpportunities();
    if (featured) result = result.filter(item => item.featured);
    if (category) result = result.filter(item => item.category.toLowerCase() === category.toLowerCase());
    if (search) result = result.filter(item => matchesSearch(item, search));
    return sortOpportunities(result, sort);
  },

  async getById(id) {
    if (!USE_MOCK) return live({ method: 'get', url: `/opportunities/${id}` });
    await wait(180);
    const opportunity = getOpportunities().find(item => String(item.id) === String(id));
    if (!opportunity) {
      const error = new Error('This opportunity could not be found.');
      error.status = 404;
      throw error;
    }
    return opportunity;
  },

  async create(data) {
    if (!USE_MOCK) return live({ method: 'post', url: '/opportunities', data });
    await wait(240);
    const sources = getSources();
    const linkedSource = sources.find(item => item.id === data.sourceId);
    const opportunity = {
      id: Date.now(),
      postedAt: today(),
      requiredSkills: [],
      tags: [],
      sourceVerified: false,
      featured: false,
      ...data,
      sourceUrl: data.sourceUrl || linkedSource?.url || '',
    };
    setOpportunities([opportunity, ...getOpportunities()]);
    emit('raahnuma:opportunities');
    return opportunity;
  },

  async update(id, data) {
    if (!USE_MOCK) return live({ method: 'put', url: `/opportunities/${id}`, data });
    await wait(200);
    const opportunities = getOpportunities();
    const index = opportunities.findIndex(item => String(item.id) === String(id));
    if (index === -1) throw new Error('Opportunity not found.');
    const sources = getSources();
    const linkedSource = sources.find(item => item.id === (data.sourceId ?? opportunities[index].sourceId));
    opportunities[index] = {
      ...opportunities[index],
      ...data,
      sourceUrl: data.sourceId && linkedSource ? linkedSource.url : data.sourceUrl ?? opportunities[index].sourceUrl,
    };
    setOpportunities(opportunities);
    emit('raahnuma:opportunities');
    return opportunities[index];
  },

  async remove(id) {
    if (!USE_MOCK) return live({ method: 'delete', url: `/opportunities/${id}` });
    await wait(180);
    const opportunities = getOpportunities();
    if (!opportunities.some(item => String(item.id) === String(id))) throw new Error('Opportunity not found.');
    setOpportunities(opportunities.filter(item => String(item.id) !== String(id)));
    emit('raahnuma:opportunities');
    return { ok: true };
  },

  async getSources() {
    if (!USE_MOCK) return live({ method: 'get', url: '/sources' });
    await wait(120);
    return getSources();
  },

  async setSourceVerified(id, verified) {
    if (!USE_MOCK) return live({ method: 'patch', url: `/sources/${id}`, data: { verified } });
    await wait(120);
    const sources = getSources().map(item => (item.id === id ? { ...item, verified } : item));
    setSources(sources);
    return sources.find(item => item.id === id);
  },

  async verifyListing(id, payload) {
    if (!USE_MOCK) return live({ method: 'patch', url: `/opportunities/${id}/verification`, data: payload });
    await wait(120);
    const opportunities = getOpportunities().map(item =>
      item.id === id ? { ...item, sourceVerified: payload.status === 'verified', verificationStatus: payload.status } : item,
    );
    setOpportunities(opportunities);
    return opportunities.find(item => item.id === id);
  },
};

/* ------------------------------------------------------------------ */
/* Student                                                            */
/* ------------------------------------------------------------------ */

const getUserKey = (prefix, id) => `raahnuma.${prefix}.${id}`;

export const toEngineStudent = profile => ({
  educationLevel: profile.education || profile.educationLevel || null,
  fieldOfStudy: profile.fieldOfStudy || null,
  district: profile.district || null,
  province: 'Balochistan',
  experienceYears: Number(profile.experienceYears || 0),
  skills: profile.skills || [],
  interests: profile.interests || [],
});

// The Express proxy enriches these calls with the selected opportunity and the
// published catalogue, so the browser only sends identifiers and the profile.
export const intelligenceService = {
  checkEligibility({ opportunityId, student }) {
    return live({ method: 'post', url: '/intelligence/eligibility/check', data: { opportunityId, student } });
  },
  recommend({ student, limit = 6 }) {
    return live({
      method: 'post',
      url: '/intelligence/matching/recommend',
      data: { student, loadFromBackend: true, limit },
    });
  },
  analyzeSkills({ studentSkills, requiredSkills, preferredCareerField }) {
    return live({
      method: 'post',
      url: '/intelligence/skills/analyze',
      data: { studentSkills, requiredSkills, preferredCareerField },
    });
  },
  generateChecklist({ student, opportunityId, completedItems, persistApplicationId }) {
    return live({
      method: 'post',
      url: '/intelligence/checklist/generate',
      data: { student, opportunityId, completedItems, persistApplicationId },
    });
  },
};

const currentStudent = () => {
  const user = authService.getCurrentUser();
  if (!user) {
    const error = new Error('Please sign in to continue.');
    error.status = 401;
    throw error;
  }
  return user;
};

export const studentService = {
  async getProfile() {
    if (!USE_MOCK) return live({ method: 'get', url: '/student/profile' });
    const user = currentStudent();
    const stored = read(getUserKey('profile', user.id), null);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      city: 'Quetta',
      education: 'Bachelor',
      experienceYears: 0,
      bio: '',
      skills: [],
      ...stored,
    };
  },

  async updateProfile(data) {
    if (!USE_MOCK) return live({ method: 'put', url: '/student/profile', data });
    await wait(240);
    const user = currentStudent();
    const key = getUserKey('profile', user.id);
    const profile = {
      ...(await studentService.getProfile()),
      ...data,
      skills: Array.isArray(data.skills) ? data.skills : String(data.skills || '').split(',').map(x => x.trim()).filter(Boolean),
    };
    write(key, profile);
    const users = getUsers().map(item =>
      item.id === user.id ? { ...item, name: profile.name, email: profile.email, city: profile.city, skills: profile.skills } : item,
    );
    setUsers(users);
    sessionUser = { ...user, name: profile.name, email: profile.email };
    write('user', sessionUser);
    return profile;
  },

  async getApplications() {
    if (!USE_MOCK) return live({ method: 'get', url: '/student/applications' });
    const user = currentStudent();
    return getApplications()
      .filter(item => item.studentId === user.id)
      .sort((a, b) => new Date(b.appliedAt) - new Date(a.appliedAt));
  },

  async getApplication(id) {
    const applications = await studentService.getApplications();
    return applications.find(item => String(item.id) === String(id)) || null;
  },

  async apply(opportunityId) {
    if (!USE_MOCK) return live({ method: 'post', url: '/student/applications', data: { opportunityId } });
    await wait(200);
    const user = currentStudent();
    const applications = getApplications();
    const existing = applications.find(
      item => item.studentId === user.id && String(item.opportunityId) === String(opportunityId),
    );
    if (existing) return { ...existing, alreadyApplied: true };
    const application = {
      id: Date.now(),
      studentId: user.id,
      opportunityId: Number(opportunityId),
      status: 'Submitted',
      appliedAt: today(),
      checklist: { Resume: false, Transcript: false, 'Cover Letter': false, 'CNIC Copy': false },
      notes: '',
    };
    setApplications([application, ...applications]);
    emit('raahnuma:applications');
    return application;
  },

  async withdraw(applicationId) {
    if (!USE_MOCK) return live({ method: 'patch', url: `/student/applications/${applicationId}`, data: { status: 'Withdrawn' } });
    await wait(160);
    const applications = getApplications().map(item =>
      String(item.id) === String(applicationId) ? { ...item, status: 'Withdrawn' } : item,
    );
    setApplications(applications);
    emit('raahnuma:applications');
    return applications.find(item => String(item.id) === String(applicationId));
  },

  async submitApplication(applicationId) {
    if (!USE_MOCK) return live({ method: 'patch', url: `/student/applications/${applicationId}`, data: { status: 'Submitted' } });
    await wait(160);
    const applications = getApplications().map(item =>
      String(item.id) === String(applicationId) && item.status === 'Draft' ? { ...item, status: 'Submitted' } : item,
    );
    setApplications(applications);
    emit('raahnuma:applications');
    return applications.find(item => String(item.id) === String(applicationId));
  },

  async saveChecklist({ applicationId, items }) {
    if (!USE_MOCK) {
      return live({ method: 'post', url: `/student/applications/${applicationId}/checklist`, data: { items } });
    }
    await wait(80);
    const completed = items.reduce((acc, item) => ({ ...acc, [item.documentType]: Boolean(item.completed) }), {});
    const applications = getApplications().map(item =>
      String(item.id) === String(applicationId) ? { ...item, checklist: completed } : item,
    );
    setApplications(applications);
    emit('raahnuma:applications');
    return { ...applications.find(item => String(item.id) === String(applicationId)), checklist: completed };
  },

  async generateChecklist({ applicationId }) {
    const [profile, application] = await Promise.all([
      studentService.getProfile(),
      studentService.getApplication(applicationId),
    ]);
    if (!application) throw new Error('Application not found.');
    const completedItems = (application.documents || []).filter(item => item.completed).map(item => item.type);
    return intelligenceService.generateChecklist({
      student: toEngineStudent(profile),
      opportunityId: application.opportunityId,
      completedItems,
      persistApplicationId: applicationId,
    });
  },

  async updateNotes(applicationId, notes) {
    if (!USE_MOCK) return live({ method: 'patch', url: `/student/applications/${applicationId}`, data: { notes } });
    await wait(80);
    const applications = getApplications().map(item =>
      String(item.id) === String(applicationId) ? { ...item, notes } : item,
    );
    setApplications(applications);
    return applications.find(item => String(item.id) === String(applicationId));
  },

  async getSaved() {
    if (!USE_MOCK) return live({ method: 'get', url: '/student/saved' });
    const user = currentStudent();
    return read(getUserKey('saved', user.id), []);
  },

  async getSavedOpportunities() {
    const [ids, opportunities] = await Promise.all([studentService.getSaved(), opportunityService.getAll()]);
    return opportunities.filter(item => ids.map(Number).includes(Number(item.id)));
  },

  async toggleSaved(opportunityId) {
    if (!USE_MOCK) return live({ method: 'post', url: `/student/saved/${opportunityId}/toggle` });
    await wait(90);
    const user = currentStudent();
    const key = getUserKey('saved', user.id);
    const saved = read(key, []);
    const numericId = Number(opportunityId);
    const next = saved.map(Number).includes(numericId) ? saved.filter(id => Number(id) !== numericId) : [...saved, numericId];
    write(key, next);
    emit('raahnuma:saved');
    return next;
  },

  async clearSaved() {
    if (!USE_MOCK) return live({ method: 'delete', url: '/student/saved' });
    const user = currentStudent();
    write(getUserKey('saved', user.id), []);
    emit('raahnuma:saved');
    return [];
  },

  async getNotifications() {
    if (!USE_MOCK) return live({ method: 'get', url: '/student/notifications' });
    const user = currentStudent();
    return getAllNotifications()
      .filter(item => item.studentId === user.id)
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  },

  async getUnreadCount() {
    try {
      const items = await studentService.getNotifications();
      return items.filter(item => !item.read).length;
    } catch {
      return 0;
    }
  },

  async markNotificationRead(id) {
    if (!USE_MOCK) return live({ method: 'patch', url: `/student/notifications/${id}`, data: { read: true } });
    const notes = getAllNotifications().map(item => (String(item.id) === String(id) ? { ...item, read: true } : item));
    setAllNotifications(notes);
    emit('raahnuma:notifications');
    return studentService.getNotifications();
  },

  async markAllNotificationsRead() {
    if (!USE_MOCK) return live({ method: 'post', url: '/student/notifications/read-all' });
    const user = currentStudent();
    const notes = getAllNotifications().map(item => (item.studentId === user.id ? { ...item, read: true } : item));
    setAllNotifications(notes);
    emit('raahnuma:notifications');
    return studentService.getNotifications();
  },

  async submitEligibility({ opportunityId, student }) {
    return intelligenceService.checkEligibility({ opportunityId, student });
  },

  async getMatching({ limit = 6 } = {}) {
    const profile = await studentService.getProfile();
    return intelligenceService.recommend({ student: toEngineStudent(profile), limit });
  },

  async getSkillGap(profile) {
    const userProfile = profile || (await studentService.getProfile());
    const opportunities = await opportunityService.getAll();
    const required = [...new Set(opportunities.flatMap(item => item.requiredSkills || []))].slice(0, 50);
    if (!required.length) {
      return {
        matched_skills: [],
        missing_skills: [],
        coverage_percentage: null,
        coverage_note: 'No published listings currently require specific skills.',
        recommendations: [],
        opportunityCount: opportunities.length,
        requiredCount: 0,
      };
    }
    const result = await intelligenceService.analyzeSkills({
      studentSkills: userProfile.skills || [],
      requiredSkills: required,
      preferredCareerField: userProfile.fieldOfStudy || undefined,
    });
    const counts = new Map();
    opportunities.forEach(opportunity => {
      (opportunity.requiredSkills || []).forEach(skill => counts.set(skill, (counts.get(skill) || 0) + 1));
    });
    const topSkills = [...counts.entries()]
      .map(([skill, count]) => ({ skill, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
    return { ...result, topSkills, opportunityCount: opportunities.length, requiredCount: required.length };
  },

  async getSettings() {
    if (!USE_MOCK) return live({ method: 'get', url: '/student/settings' });
    const user = currentStudent();
    return { ...mockSettings, ...read(getUserKey('settings', user.id), {}) };
  },

  async saveSettings(data) {
    if (!USE_MOCK) return live({ method: 'put', url: '/student/settings', data });
    const user = currentStudent();
    const settings = { ...(await studentService.getSettings()), ...data };
    write(getUserKey('settings', user.id), settings);
    return settings;
  },

  resetDemoData() {
    Object.keys(localStorage)
      .filter(key => key.startsWith('raahnuma.'))
      .forEach(key => localStorage.removeItem(key));
    seeded = false;
    ensureSeed();
  },
};

/* ------------------------------------------------------------------ */
/* Discovery, documents and external progress (Module 5B)             */
/* ------------------------------------------------------------------ */

export const discoveryService = {
  getDashboard() {
    return live({ method: 'get', url: '/student/dashboard' });
  },
  getRecommendations() {
    return live({ method: 'get', url: '/student/recommendations' });
  },
  checkEligibility(opportunityId) {
    return live({ method: 'get', url: `/student/opportunities/${opportunityId}/eligibility` });
  },
};

export const documentService = {
  list() {
    return live({ method: 'get', url: '/student/documents' });
  },
  async upload({ documentType, file }) {
    const form = new FormData();
    form.append('documentType', documentType);
    form.append('file', file);
    return live({
      method: 'post',
      url: '/student/documents',
      data: form,
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  // The file route is private; a short-lived blob download keeps the URL out of
  // the address bar and avoids exposing a public path.
  async download(document) {
    const response = await apiClient.get(`/student/documents/${document.id}/file`, { responseType: 'blob' });
    const url = URL.createObjectURL(response.data);
    const link = window.document.createElement('a');
    link.href = url;
    link.download = document.fileName || 'document';
    window.document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  },
  remove(documentId) {
    return live({ method: 'delete', url: `/student/documents/${documentId}` });
  },
};

export const progressService = {
  list() {
    return live({ method: 'get', url: '/student/progress' });
  },
  get(opportunityId) {
    return live({ method: 'get', url: `/student/progress/${opportunityId}` });
  },
  prepare(opportunityId) {
    return live({ method: 'post', url: `/student/progress/${opportunityId}/prepare` });
  },
  updateStatus(opportunityId, { status, note }) {
    return live({ method: 'patch', url: `/student/progress/${opportunityId}`, data: { status, note } });
  },
  redirect(opportunityId) {
    return live({ method: 'post', url: `/student/progress/${opportunityId}/redirect` });
  },
  confirm(opportunityId, payload) {
    return live({ method: 'post', url: `/student/progress/${opportunityId}/confirm`, data: payload });
  },
  history(opportunityId) {
    return live({ method: 'get', url: `/student/progress/${opportunityId}/history` });
  },
};

export const PROGRESS_LABELS = {
  NOT_STARTED: 'Not started',
  PREPARING_DOCUMENTS: 'Preparing documents',
  READY_TO_APPLY: 'Ready to apply',
  APPLYING_ON_OFFICIAL_PORTAL: 'Applying on provider website',
  APPLIED_EXTERNALLY: 'Applied (student-reported)',
  UNDER_OFFICIAL_REVIEW: 'Under provider review',
  SHORTLISTED: 'Shortlisted',
  SELECTED: 'Selected',
  NOT_SELECTED: 'Not selected',
  WAITING_LIST: 'Waiting list',
  WITHDRAWN: 'Withdrawn',
};

/* ------------------------------------------------------------------ */
/* Feedback (Module 7A)                                               */
/* ------------------------------------------------------------------ */

export const feedbackService = {
  async submit(payload) {
    return live({ method: 'post', url: '/feedback', data: payload });
  },
  async getMine() {
    return live({ method: 'get', url: '/feedback/my' });
  },
};

/* ------------------------------------------------------------------ */
/* Admin                                                              */
/* ------------------------------------------------------------------ */

export const adminService = {
  async getDashboardStats() {
    if (!USE_MOCK) return live({ method: 'get', url: '/admin/dashboard' });
    await wait(240);
    const opportunities = getOpportunities();
    const applications = getApplications();
    const users = getUsers();
    const sources = getSources();
    const statusBreakdown = APPLICATION_STATUSES.reduce((acc, status) => {
      acc[status] = applications.filter(item => item.status === status).length;
      return acc;
    }, {});
    const categoryBreakdown = CATEGORIES.map(category => ({
      category,
      count: opportunities.filter(item => item.category === category).length,
    }));
    const monthFormatter = new Intl.DateTimeFormat('en', { month: 'short' });
    const months = [];
    for (let offset = 5; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setMonth(date.getMonth() - offset, 1);
      months.push({ key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`, label: monthFormatter.format(date) });
    }
    const applicationsOverTime = months.map(month => ({
      label: month.label,
      count: applications.filter(item => String(item.appliedAt).slice(0, 7) === month.key).length,
    }));
    const upcomingDeadlines = opportunities
      .filter(item => item.deadline && new Date(item.deadline) >= new Date())
      .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
      .slice(0, 5);
    return {
      totalOpportunities: opportunities.length,
      totalStudents: users.filter(user => user.role === 'student').length,
      applicationsSubmitted: applications.length,
      activeSources: sources.filter(source => source.verified).length,
      unverifiedSources: sources.filter(source => !source.verified).length,
      featuredOpportunities: opportunities.filter(item => item.featured).length,
      statusBreakdown,
      categoryBreakdown,
      applicationsOverTime,
      upcomingDeadlines,
    };
  },

  async getStudents() {
    if (!USE_MOCK) return live({ method: 'get', url: '/admin/students' });
    await wait(200);
    const applications = getApplications();
    return getUsers()
      .filter(user => user.role === 'student')
      .map(user => {
        const stored = read(getUserKey('profile', user.id), {});
        const skills = stored.skills || user.skills || [];
        const saved = read(getUserKey('saved', user.id), []);
        const count = applications.filter(item => item.studentId === user.id).length;
        const fields = [user.name, user.email, stored.city || user.city, stored.education || user.education, skills.length];
        return {
          ...user,
          city: stored.city || user.city || '—',
          education: stored.education || user.education || '—',
          skills,
          applications: count,
          saved: saved.length,
          completeness: Math.round((fields.filter(Boolean).length / fields.length) * 100),
        };
      });
  },

  async getApplications() {
    if (!USE_MOCK) return live({ method: 'get', url: '/admin/applications' });
    await wait(200);
    const users = getUsers();
    const opportunities = getOpportunities();
    return getApplications().map(application => ({
      ...application,
      student: users.find(user => user.id === application.studentId),
      opportunity: opportunities.find(item => item.id === application.opportunityId),
    }));
  },

  async updateApplicationStatus(id, status) {
    if (!USE_MOCK) return live({ method: 'patch', url: `/admin/applications/${id}`, data: { status } });
    await wait(160);
    const applications = getApplications().map(item => (String(item.id) === String(id) ? { ...item, status } : item));
    setApplications(applications);
    emit('raahnuma:applications');
    return applications.find(item => String(item.id) === String(id));
  },

  async getFeedback() {
    return live({ method: 'get', url: '/admin/feedback' });
  },

  async getFeedbackAnalysis() {
    return live({ method: 'get', url: '/admin/feedback/analysis' });
  },

  getProgress(params = {}) {
    return live({ method: 'get', url: '/admin/progress', params });
  },

  reviewProgress(progressId, note) {
    return live({ method: 'post', url: `/admin/progress/${progressId}/review`, data: { note } });
  },

  getOpportunityAnalytics(params = {}) {
    return live({ method: 'get', url: '/admin/analytics/opportunities', params });
  },
};

export default {
  USE_MOCK,
  authService,
  opportunityService,
  studentService,
  discoveryService,
  documentService,
  progressService,
  feedbackService,
  adminService,
};
