export type ActivityType = 'conference' | 'seminar' | 'workshop' | 'meeting' | 'other';
export type ActivityStatus = 'draft' | 'published';

export interface ActivityMaterial {
  file_name: string;
  file_path: string;
}

export interface Activity {
  id: number;
  title: string;
  slug: string;
  description: string;
  venue: string;
  date: string; // ISO date string e.g. "2026-04-14"
  type: ActivityType;
  status: ActivityStatus;
  gallery: string[];
  materials: ActivityMaterial[];
}

export const ACTIVITY_TYPE_LABELS: Record<ActivityType | 'all', string> = {
  all:        'All Activities',
  conference: 'Conferences',
  seminar:    'Seminars',
  workshop:   'Workshops',
  meeting:    'Meetings',
  other:      'Other Events',
};
