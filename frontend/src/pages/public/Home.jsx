// src/pages/public/Home.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FaSearch,
  FaGraduationCap,
  FaBriefcase,
  FaChartLine,
  FaLaptopCode,
  FaIndustry,
  FaTrophy,
  FaExternalLinkAlt,
  FaCheckCircle,
  FaArrowRight,
  FaCompass,
  FaClipboardCheck,
  FaBookOpen,
  FaMapMarkedAlt,
} from 'react-icons/fa';
import { opportunityService } from '../../services/api';
import OpportunityCard from '../../components/OpportunityCard';

const CATEGORY_META = {
  Scholarship: {
    label: 'Scholarships',
    icon: <FaGraduationCap />,
    blurb: 'Funded study in Pakistan and abroad',
    image: '/images/home/opportunities-campus.jpg',
  },
  Internship: {
    label: 'Internships',
    icon: <FaBriefcase />,
    blurb: 'Paid, remote and field placements',
    image: '/images/home/category-internship.jpg',
  },
  Fellowship: {
    label: 'Fellowships',
    icon: <FaChartLine />,
    blurb: 'Research and leadership programmes',
    image: '/images/home/category-fellowship.jpg',
  },
  Training: {
    label: 'Training',
    icon: <FaLaptopCode />,
    blurb: 'Free technical and digital skills',
    image: '/images/home/category-training.jpg',
  },
  Job: {
    label: 'Jobs',
    icon: <FaIndustry />,
    blurb: 'Government and private vacancies',
    image: '/images/home/category-job.jpg',
  },
  Competition: {
    label: 'Competitions',
    icon: <FaTrophy />,
    blurb: 'Pitch, build and win funding',
    image: '/images/home/category-competition.jpg',
  },
};

const GUIDES = [
  {
    icon: <FaClipboardCheck />,
    title: 'Eligibility check',
    desc: 'Answer a short form and learn instantly whether a programme fits your profile.',
    to: '/register',
  },
  {
    icon: <FaBookOpen />,
    title: 'Application checklist',
    desc: 'Track documents, deadlines and next steps for every application you start.',
    to: '/register',
  },
  {
    icon: <FaCompass />,
    title: 'Source verification',
    desc: 'Open the official portal and confirm the live opening before you apply.',
    to: '/sources',
  },
];

export default function Home() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [opportunities, setOpportunities] = useState([]);
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([opportunityService.getAll({ sort: 'newest' }), opportunityService.getSources()])
      .then(([items, portalList]) => {
        if (!active) return;
        setOpportunities(items);
        setSources(portalList);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const counts = useMemo(() => {
    const result = {};
    opportunities.forEach(item => {
      result[item.category] = (result[item.category] || 0) + 1;
    });
    return result;
  }, [opportunities]);

  const featured = opportunities.filter(item => item.featured).slice(0, 3);
  const featuredPortals = sources.filter(item => ['njp', 'hec', 'beef', 'navttc', 'bpsc', 'rozee'].includes(item.id));

  const submitSearch = event => {
    event.preventDefault();
    navigate(`/opportunities${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`);
  };

  return (
    <div className="space-y-12 sm:space-y-16">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-primary text-white shadow-xl">
        <img
          src="/images/home/hero-makran.jpg"
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-primary/95 via-primary/80 to-primary/30" aria-hidden="true" />
        <div className="absolute inset-0 bg-gradient-to-t from-primary/80 via-transparent to-primary/20" aria-hidden="true" />

        <div className="relative px-6 py-16 sm:px-10 sm:py-20 lg:py-24">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-sand ring-1 ring-white/20 backdrop-blur">
              Raah-E-Youth Portal · Balochistan opportunity platform
            </p>
            <h1 className="mt-6 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Guiding Balochistan&rsquo;s <span className="text-sand">next generation</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-100 sm:text-lg">
              Discover verified scholarships, internships, government jobs, fellowships, training and competitions — check
              your eligibility, prepare documents, and apply directly on the official website.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/opportunities"
                className="inline-flex items-center gap-2 rounded-xl bg-sand px-6 py-3 font-bold text-primary shadow-lg shadow-black/10 transition hover:bg-white"
              >
                Explore opportunities <FaArrowRight aria-hidden="true" />
              </Link>
              <a
                href="https://www.njp.gov.pk/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-white/35 bg-white/5 px-6 py-3 font-semibold text-white backdrop-blur transition hover:bg-white/15"
              >
                Visit NJP official website <FaExternalLinkAlt size={12} aria-hidden="true" />
              </a>
            </div>
            <p className="mt-6 text-xs font-medium text-slate-200">
              {opportunities.length} curated listings · {sources.length} verified portals · source links checked
            </p>
          </div>
        </div>
      </section>

      {/* Search */}
      <section className="mx-auto max-w-3xl">
        <form
          onSubmit={submitSearch}
          className="relative rounded-full border border-sand/80 bg-white p-1.5 shadow-lg shadow-primary/5"
        >
          <label htmlFor="home-search" className="sr-only">Search opportunities</label>
          <input
            id="home-search"
            type="search"
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Search scholarships, internships, jobs…"
            className="w-full rounded-full bg-transparent py-3 pl-11 pr-28 text-text placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-secondary/30"
          />
          <FaSearch className="pointer-events-none absolute left-5 top-4 text-copper" aria-hidden="true" />
          <button
            type="submit"
            className="absolute right-2 top-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-secondary"
          >
            Search
          </button>
        </form>
      </section>

      {/* Categories */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-copper">Browse by type</p>
            <h2 className="mt-1 text-2xl font-bold text-primary sm:text-3xl">Six ways to move forward</h2>
          </div>
          <Link to="/opportunities" className="text-sm font-semibold text-secondary hover:underline">Browse all →</Link>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(CATEGORY_META).map(([category, meta]) => (
            <Link
              key={category}
              to={`/opportunities?category=${encodeURIComponent(category)}`}
              className="group relative isolate flex min-h-44 flex-col justify-end overflow-hidden rounded-2xl p-5 text-white shadow-sm ring-1 ring-black/5 transition duration-300 hover:-translate-y-1 hover:shadow-xl"
            >
              <img
                src={meta.image}
                alt=""
                aria-hidden="true"
                loading="lazy"
                className="absolute inset-0 -z-20 h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
              <div
                className="absolute inset-0 -z-10 bg-gradient-to-t from-primary via-primary/80 to-primary/20 transition duration-300 group-hover:from-primary group-hover:via-primary/70"
                aria-hidden="true"
              />
              <div className="flex items-start justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 text-lg text-sand ring-1 ring-white/25 backdrop-blur">
                  {meta.icon}
                </span>
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white ring-1 ring-white/20">
                  {counts[category] || 0}
                </span>
              </div>
              <div className="mt-6">
                <span className="flex items-center gap-2 text-lg font-bold">
                  {meta.label}
                  <FaArrowRight className="text-sm text-sand opacity-0 transition group-hover:opacity-100" aria-hidden="true" />
                </span>
                <span className="mt-1 block text-sm text-slate-200">{meta.blurb}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-copper">Curated for you</p>
            <h2 className="mt-1 text-2xl font-bold text-primary sm:text-3xl">Featured opportunities</h2>
          </div>
          <Link to="/opportunities" className="font-semibold text-secondary hover:underline">Browse all →</Link>
        </div>
        {loading ? (
          <p role="status" className="py-8 text-center text-slate-500">Loading opportunities…</p>
        ) : (
          <div className="grid gap-5 md:grid-cols-3">
            {featured.map(item => <OpportunityCard key={item.id} opportunity={item} />)}
          </div>
        )}
      </section>

      {/* Learning and skills */}
      <section className="overflow-hidden rounded-3xl border border-sand/80 bg-white shadow-sm">
        <div className="grid lg:grid-cols-2">
          <div className="relative min-h-64 lg:min-h-full">
            <img
              src="/images/home/learning-technology.jpg"
              alt="Students learning digital and technical skills in a computer lab"
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-primary/70 via-primary/10 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-white/10"
              aria-hidden="true"
            />
            <span className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full bg-white/90 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-primary shadow-sm backdrop-blur">
              <FaLaptopCode aria-hidden="true" /> Learning &amp; skills
            </span>
          </div>
          <div className="p-6 sm:p-10">
            <p className="text-sm font-semibold uppercase tracking-wide text-copper">Build skills that open doors</p>
            <h2 className="mt-1 text-2xl font-bold text-primary sm:text-3xl">Learn today, qualify tomorrow</h2>
            <p className="mt-3 text-slate-600">
              Free training, digital skills and vocational programmes can make the difference between seeing an opportunity and
              being ready for it. Start with a course that matches your goals.
            </p>
            <ul className="mt-5 space-y-3 text-sm text-slate-700">
              {[
                'Technical, digital and freelancing skills',
                'Vocational and field-based training across Balochistan',
                'Skill-gap guidance to plan your next step',
              ].map(item => (
                <li key={item} className="flex items-start gap-3">
                  <FaCheckCircle className="mt-0.5 shrink-0 text-turquoise" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/opportunities?category=Training"
                className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-secondary"
              >
                Browse training
              </Link>
              <Link
                to="/register"
                className="rounded-xl border border-primary/20 px-5 py-2.5 text-sm font-semibold text-primary transition hover:border-copper hover:text-copper"
              >
                Create free account
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Guidance and resources */}
      <section className="relative isolate overflow-hidden rounded-3xl bg-primary text-white shadow-lg">
        <img
          src="/images/home/guidance-mentor.jpg"
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-primary via-primary/90 to-primary/40" aria-hidden="true" />
        <div className="relative px-6 py-12 sm:px-10 sm:py-14">
          <p className="text-sm font-semibold uppercase tracking-wide text-sand">Guidance &amp; resources</p>
          <h2 className="mt-1 max-w-xl text-2xl font-bold sm:text-3xl">Know where you stand before you apply</h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-200">
            Short guided tools help you check eligibility, prepare documents and verify every opening at its official source.
          </p>
          <div className="mt-7 grid gap-3 sm:grid-cols-3">
            {GUIDES.map(guide => (
              <Link
                key={guide.title}
                to={guide.to}
                className="group rounded-2xl border border-white/15 bg-primary/50 p-4 backdrop-blur-md transition hover:-translate-y-0.5 hover:border-sand/60 hover:bg-primary/60"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sand text-primary">
                  {guide.icon}
                </span>
                <span className="mt-3 flex items-center gap-1.5 font-semibold text-sand">
                  {guide.title}
                  <FaArrowRight className="text-xs opacity-0 transition group-hover:opacity-100" aria-hidden="true" />
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-slate-200">{guide.desc}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Verified portals */}
      <section className="rounded-3xl border border-sand/80 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-copper">Verify before you apply</p>
            <h2 className="mt-1 text-2xl font-bold text-primary sm:text-3xl">Official portals for details</h2>
            <p className="mt-1 text-sm text-slate-600">Visit the official source to confirm eligibility, deadlines and application steps. Raah-E-Youth Portal does not submit applications on your behalf.</p>
          </div>
          <Link to="/sources" className="text-sm font-semibold text-secondary hover:underline">All verified portals →</Link>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {featuredPortals.map(portal => (
            <a
              key={portal.id}
              href={portal.url}
              target="_blank"
              rel="noreferrer"
              className="group rounded-xl border border-slate-200 p-4 transition hover:-translate-y-0.5 hover:border-turquoise/50 hover:bg-turquoise/5 hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-primary group-hover:text-secondary">{portal.name}</p>
                <FaExternalLinkAlt className="mt-1 shrink-0 text-xs text-slate-400" aria-hidden="true" />
              </div>
              <p className="mt-1 text-xs text-slate-500">{portal.operator} · {portal.region}</p>
              <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-turquoise">
                <FaCheckCircle aria-hidden="true" /> Verified link
              </p>
            </a>
          ))}
        </div>
      </section>

      {/* Balochistan identity */}
      <section className="relative isolate overflow-hidden rounded-3xl bg-primary text-white shadow-lg">
        <img
          src="/images/home/identity-embroidery.jpg"
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 -z-10 bg-primary/80 sm:hidden" aria-hidden="true" />
        <div className="absolute inset-0 -z-10 hidden bg-gradient-to-r from-primary via-primary/80 to-primary/30 sm:block" aria-hidden="true" />
        <div className="relative max-w-2xl px-6 py-12 sm:px-10 sm:py-16">
          <p className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-sand">
            <FaMapMarkedAlt aria-hidden="true" /> Balochistan identity
          </p>
          <h2 className="mt-2 text-2xl font-bold sm:text-4xl">Rooted in Balochistan. Open to the world.</h2>
          <p className="mt-4 text-slate-100">
            From the Makran coast and the rock formations of Hingol to the geometric craft of Balochi embroidery, this land has
            always been about craft, resilience and possibility. Raah-E-Youth Portal connects that heritage to the next generation of
            students, technicians and professionals.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {['Makran Coastal Highway', 'Hingol National Park', 'Balochi embroidery', 'Quetta & beyond'].map(tag => (
              <span key={tag} className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-sand backdrop-blur">
                {tag}
              </span>
            ))}
          </div>
          <Link
            to="/about"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-sand px-5 py-2.5 text-sm font-bold text-primary transition hover:bg-white"
          >
            Our story <FaArrowRight aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* How it works */}
      <section className="rounded-3xl border border-sand/80 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-center text-2xl font-bold text-primary sm:text-3xl">How Raah-E-Youth Portal works</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {[
            { step: '01', title: 'Discover', desc: 'Search verified opportunities by category, deadline and skills.' },
            { step: '02', title: 'Check eligibility', desc: 'Answer a short form and see instantly whether you qualify.' },
            { step: '03', title: 'Apply & track', desc: 'Apply directly on the official website, then come back to track your progress.' },
          ].map(item => (
            <div key={item.step} className="rounded-2xl border border-slate-200 p-5 transition hover:border-sand hover:shadow-sm">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sand text-sm font-bold text-copper">
                {item.step}
              </span>
              <h3 className="mt-3 font-bold text-primary">{item.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary to-secondary px-6 py-12 text-center text-white shadow-lg">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-copper/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-turquoise/30 blur-3xl" aria-hidden="true" />
        <div className="relative">
          <h2 className="text-2xl font-bold sm:text-3xl">Ready to find your next step?</h2>
          <p className="mx-auto mt-2 max-w-xl text-slate-200">
            Create a free account to save opportunities, check eligibility and track applications.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to="/register" className="rounded-xl bg-sand px-6 py-3 font-bold text-primary transition hover:bg-white">
              Create free account
            </Link>
            <Link
              to="/opportunities"
              className="rounded-xl border border-white/40 px-6 py-3 font-semibold text-white transition hover:bg-white/10"
            >
              Browse first
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
