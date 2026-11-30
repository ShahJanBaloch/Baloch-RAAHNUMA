// src/services/dashboardService.js
// Builds the student discovery dashboard and the new-student experience.
// Personalised recommendations only appear once the required profile fields
// are present; until then the dashboard shows catalog context and a clear
// profile-completion prompt instead of guesses.
const studentService = require('./studentService');
const recommendationService = require('./recommendationService');
const progressService = require('./progressService');

const CLOSING_WINDOW_DAYS = 21;

const todayStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const dateOnly = value => (value ? String(value).slice(0, 10) : null);

function daysBetween(from, to) {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  return Math.round((end - start) / 86400000);
}

const inWindow = (deadline, today) => {
  if (!deadline) return false;
  const diff = daysBetween(today, dateOnly(deadline));
  return diff >= 0 && diff <= CLOSING_WINDOW_DAYS;
};

async function getDashboard(studentId) {
  const data = await recommendationService.compute(studentId);
  const ready = Boolean(data.scored);
  const scoredMap = new Map((data.scored || []).map(entry => [entry.opportunity.id, entry]));
  const label = opportunity => recommendationService.labelFor(scoredMap.get(opportunity.id), ready);

  const today = todayStr();
  const opportunities = data.opportunities;

  const eligible = (data.scored || []).filter(entry => entry.eligibilityStatus === 'ELIGIBLE');
  const explore = (data.scored || []).filter(entry =>
    ['POTENTIALLY_ELIGIBLE', 'NEEDS_MORE_INFORMATION'].includes(entry.eligibilityStatus),
  );

  const closingSoon = opportunities
    .filter(opportunity => inWindow(opportunity.deadline, today))
    .sort((a, b) => dateOnly(a.deadline).localeCompare(dateOnly(b.deadline)))
    .slice(0, 6)
    .map(opportunity => ({
      ...opportunity,
      eligibilityLabel: label(opportunity),
      daysLeft: daysBetween(today, dateOnly(opportunity.deadline)),
    }));

  const importantDeadlines = [...closingSoon];

  const recentlyAdded = [...opportunities]
    .sort((a, b) => String(b.postedAt).localeCompare(String(a.postedAt)) || b.id - a.id)
    .slice(0, 6)
    .map(opportunity => ({ ...opportunity, eligibilityLabel: label(opportunity) }));

  const [savedIds, progress] = await Promise.all([
    studentService.getSavedIds(studentId),
    progressService.list(studentId),
  ]);
  const byId = new Map(opportunities.map(opportunity => [opportunity.id, opportunity]));
  const saved = savedIds
    .map(id => byId.get(id))
    .filter(Boolean)
    .map(opportunity => ({ ...opportunity, eligibilityLabel: label(opportunity) }));

  const progressSummary = progress.reduce((acc, item) => {
    acc[item.status] = (acc[item.status] || 0) + 1;
    return acc;
  }, {});

  return {
    profile: { completeness: data.profileCompleteness, ready },
    counts: {
      published: opportunities.length,
      eligible: eligible.length,
      explore: explore.length,
      saved: saved.length,
      closingSoon: closingSoon.length,
      tracked: progress.length,
    },
    eligible,
    explore,
    closingSoon,
    recentlyAdded,
    saved,
    importantDeadlines,
    progress,
    progressSummary,
    missingProfileInformation: data.missingProfileInformation,
    disclaimer: data.disclaimer,
    generatedAt: data.generatedAt,
  };
}

module.exports = { getDashboard, CLOSING_WINDOW_DAYS };
