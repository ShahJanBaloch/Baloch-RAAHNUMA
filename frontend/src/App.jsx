// src/App.jsx
import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import PublicLayout from './layouts/PublicLayout';
import StudentLayout from './layouts/StudentLayout';
import AdminLayout from './layouts/AdminLayout';
import ProtectedRoute from './components/ProtectedRoute';

// Public pages
import Home from './pages/public/Home';
import About from './pages/public/About';
import Sources from './pages/public/Sources';
import Opportunities from './pages/public/Opportunities';
import OpportunityDetail from './pages/public/OpportunityDetail';
import Login from './pages/public/Login';
import Register from './pages/public/Register';

// Student pages
import StudentDashboard from './pages/student/Dashboard';
import StudentProfile from './pages/student/Profile';
import StudentExplore from './pages/student/Explore';
import StudentRecommended from './pages/student/Recommended';
import StudentSaved from './pages/student/Saved';
import StudentOpportunity from './pages/student/OpportunityDetail';
import PrepareApplication from './pages/student/PrepareApplication';
import MyDocuments from './pages/student/MyDocuments';
import EligibilityChecker from './pages/student/EligibilityChecker';
import MyApplications from './pages/student/MyApplications';
import Checklist from './pages/student/Checklist';
import SkillGap from './pages/student/SkillGap';
import Notifications from './pages/student/Notifications';
import AccountSettings from './pages/student/AccountSettings';
import Feedback from './pages/student/Feedback';

// Admin pages
import AdminDashboard from './pages/admin/Dashboard';
import ManageOpportunities from './pages/admin/ManageOpportunities';
import AddOpportunity from './pages/admin/AddOpportunity';
import EditOpportunity from './pages/admin/EditOpportunity';
import RuleManagement from './pages/admin/RuleManagement';
import VerifySources from './pages/admin/VerifySources';
import StudentManagement from './pages/admin/StudentManagement';
import Analytics from './pages/admin/Analytics';
import ProgressReview from './pages/admin/ProgressReview';
import AdminFeedback from './pages/admin/Feedback';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-6 py-24 text-center">
      <p className="font-semibold text-secondary">404 · Page not found</p>
      <h1 className="mt-3 text-3xl font-bold text-primary">This route doesn’t exist</h1>
      <p className="mt-3 text-slate-600">Check the address or return to the Raah-E-Youth Portal home page.</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link to="/" className="rounded-lg bg-primary px-5 py-3 font-semibold text-white">Go home</Link>
        <Link to="/opportunities" className="rounded-lg border border-slate-300 px-5 py-3 font-semibold text-slate-700">Browse opportunities</Link>
      </div>
    </main>
  );
}

function App() {
  return (
    <Router>
      <ScrollToTop />
      <Routes>
        {/* Public routes */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/sources" element={<Sources />} />
          <Route path="/opportunities" element={<Opportunities />} />
          <Route path="/opportunity/:id" element={<OpportunityDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        {/* Student protected routes */}
        <Route element={<ProtectedRoute role="student" />}>
          <Route element={<StudentLayout />}>
            <Route path="/student" element={<StudentDashboard />} />
            <Route path="/student/profile" element={<StudentProfile />} />
            <Route path="/student/recommended" element={<StudentRecommended />} />
            <Route path="/student/explore" element={<StudentExplore />} />
            <Route path="/student/saved" element={<StudentSaved />} />
            <Route path="/student/documents" element={<MyDocuments />} />
            <Route path="/student/opportunity/:id" element={<StudentOpportunity />} />
            <Route path="/student/prepare/:id" element={<PrepareApplication />} />
            <Route path="/student/eligibility/:id" element={<EligibilityChecker />} />
            <Route path="/student/applications" element={<MyApplications />} />
            <Route path="/student/checklist/:id" element={<Checklist />} />
            <Route path="/student/skill-gap" element={<SkillGap />} />
            <Route path="/student/notifications" element={<Notifications />} />
            <Route path="/student/settings" element={<AccountSettings />} />
            <Route path="/student/feedback" element={<Feedback />} />
          </Route>
        </Route>

        {/* Admin protected routes */}
        <Route element={<ProtectedRoute role="admin" />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/opportunities" element={<ManageOpportunities />} />
            <Route path="/admin/opportunities/add" element={<AddOpportunity />} />
            <Route path="/admin/opportunities/edit/:id" element={<EditOpportunity />} />
            <Route path="/admin/rules" element={<RuleManagement />} />
            <Route path="/admin/verify-sources" element={<VerifySources />} />
            <Route path="/admin/students" element={<StudentManagement />} />
            <Route path="/admin/analytics" element={<Analytics />} />
            <Route path="/admin/progress" element={<ProgressReview />} />
            <Route path="/admin/feedback" element={<AdminFeedback />} />
          </Route>
        </Route>
      </Routes>
    </Router>
  );
}

export default App;