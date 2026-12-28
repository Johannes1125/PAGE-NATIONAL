import type { Activity, ActivityType } from './types';

// National activities are maintained here until there is a backend source.
const activities: Activity[] = [
  {
    id: 1,
    title: 'PAGE Strategic Planning Meeting for the 57th International Convention & General Assembly 2026',
    slug: 'page-strategic-planning-meeting-2026',
    description:
      'The Philippine Association for Graduate Education (PAGE), Inc. convened its Strategic Planning Meeting in preparation for the 57th International Convention and General Assembly 2026. The meeting brought together national officers, board members, and committee chairs to coordinate organizational initiatives, finalize convention preparations, assign committee responsibilities, establish implementation timelines, and reinforce PAGE’s commitment to excellence in graduate education and professional development.',
    venue: 'Lyceum of the Philippines University – Cavite',
    date: '2026-06-11',
    type: 'meeting',
    status: 'published',
    gallery: [
      '/57th-Images/57th-International-Convention-Image-1.jpg',
      '/57th-Images/57th-International-Convention-Image-2.jpg',
      '/57th-Images/57th-International-Convention-Image-3.jpg',
      '/57th-Images/57th-International-Convention-Image-4.jpg',
      '/57th-Images/57th-International-Convention-Image-5.jpg',
      '/57th-Images/57th-International-Convention-Image-6.jpg',
      '/57th-Images/57th-International-Convention-Image-7.jpg',
      '/57th-Images/57th-International-Convention-Image-8.jpg',
      '/57th-Images/57th-International-Convention-Image-9.jpg',
      '/57th-Images/57th-International-Convention-Image-10.jpg',
      '/57th-Images/57th-International-Convention-Image-11.jpg',
      '/57th-Images/57th-International-Convention-Image-12.jpg',
      '/57th-Images/57th-International-Convention-Image-13.jpg',
      '/57th-Images/57th-International-Convention-Image-14.jpg',
    ],
    materials: [],
  },
  {
    id: 2,
    title: 'PAGE Region II Oath-Taking Ceremony of Officers and Board Members',
    slug: 'page-region-ii-oath-taking-2026',
    description:
      'The Philippine Association for Graduate Education (PAGE) Region II conducted its Oath-Taking Ceremony of Officers and Board Members on June 22, 2026, at Isabela State University, Cauayan, Isabela. The ceremony formally inducted the newly elected regional officers and board members into their respective positions, signifying their commitment to advancing the association’s mission and strengthening graduate education in the region. The event also fostered leadership, collaboration, and organizational unity among PAGE Region II members as they embarked on a new term of service.',
    venue: 'Isabela State University, Cauayan, Isabela',
    date: '2026-06-22',
    type: 'meeting',
    status: 'published',
    gallery: [
      '/Region-II/Region-II-Image1.jpg',
      '/Region-II/Region-II-Image2.jpg',
      '/Region-II/Region-II-Image3.jpg',
      '/Region-II/Region-II-Image4.jpg',
      '/Region-II/Region-II-Image5.jpg',
      '/Region-II/Region-II-Image6.jpg',
      '/Region-II/Region-II-Image7.jpg',
    ],
    materials: [],
  },
];

const published = activities.filter(activity => activity.status === 'published');
const years = [...new Set(published.map(activity => Number(activity.date.slice(0, 4))))]
  .sort((a, b) => b - a);
const pageSize = 6;

export function findActivity(slug: string) {
  return published.find(activity => activity.slug === slug);
}

interface ActivityFilters {
  type?: ActivityType | 'all';
  year?: number | null;
  timeframe?: 'latest' | 'future' | null;
  page?: number;
}

export function listActivities(
  { type, year, timeframe, page = 1 }: ActivityFilters = {},
  today = new Date(),
) {
  const cutoff = new Date(today).setHours(0, 0, 0, 0);
  const matches = published.filter(activity => {
    if (type && type !== 'all' && activity.type !== type) return false;
    if (year && Number(activity.date.slice(0, 4)) !== year) return false;
    if (!timeframe) return true;

    const start = new Date(activity.date + 'T00:00:00').getTime();
    return timeframe === 'future' ? start >= cutoff : start < cutoff;
  });

  matches.sort((a, b) => timeframe === 'future'
    ? a.date.localeCompare(b.date)
    : b.date.localeCompare(a.date));

  const totalPages = Math.ceil(matches.length / pageSize);
  const current = Number.isInteger(page) ? Math.max(1, Math.min(page, totalPages)) : 1;
  const offset = (current - 1) * pageSize;
  return {
    activities: matches.slice(offset, offset + pageSize),
    total: matches.length,
    totalPages,
    page: current,
    years,
  };
}

export type PublishedConvention = {
  id: string;
  title: string;
  start_date: string;
  location: string;
};

const manilaDate = new Intl.DateTimeFormat("en", {
  year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Manila",
});

export function listLandingEvents(conventions: PublishedConvention[], now = new Date()) {
  const { year, month, day } = Object.fromEntries(manilaDate.formatToParts(now).map(({ type, value }) => [type, value]));
  const today = `${year}-${month}-${day}`;
  const upcomingActivities = listActivities({ timeframe: "future" }, new Date(`${today}T00:00:00`)).activities;
  const events = upcomingActivities.map(({ date, slug, title, venue }) => ({
    date, title, venue, href: `/activities/${encodeURIComponent(slug)}`,
  }));

  for (const convention of conventions) {
    const date = convention.start_date.slice(0, 10);
    if (date >= today) {
      events.push({
        date, title: convention.title, venue: convention.location,
        href: `/convention/${encodeURIComponent(convention.id)}`,
      });
    }
  }

  return events.sort((first, second) => first.date.localeCompare(second.date)).slice(0, 3);
}
