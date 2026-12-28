export const postCategories = [
  { value: "article", label: "Article" },
  { value: "research", label: "Research" },
  { value: "journal", label: "Journal" },
  { value: "announcement", label: "Announcement" },
] as const;

export const postStatusFilters = [
  { value: "all", label: "All posts" },
  { value: "published", label: "Published" },
  { value: "pending", label: "Pending review" },
  { value: "rejected", label: "Declined" },
  { value: "draft", label: "Drafts" },
] as const;

export type StatusFilter = (typeof postStatusFilters)[number]["value"];
export type SortOrder = "newest" | "oldest";

export type DirectoryPost = {
  id: string | number;
  title: string;
  category: string;
  author: string | null;
  excerpt: string | null;
  content_html: string;
  status: string;
  created_at: string | null;
  published_at: string | null;
  featured_image_alt?: string | null;
  scheduled_at?: string | null;
  attachments?: { file_type: string; file_path: string }[];
};

export type PostEdit = {
  title: string;
  category: string;
  excerpt: string;
  contentHtml: string;
  featuredImage?: File;
  imageAlt?: string;
};

export function toPostUpdate({ title, category, excerpt, contentHtml, featuredImage, imageAlt }: PostEdit) {
  const fields = { title: title.trim(), category, excerpt, content_html: contentHtml,
    ...(imageAlt === undefined ? {} : { featured_image_alt: imageAlt.trim() }) };
  if (!featuredImage) return fields;

  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) body.set(key, value);
  body.set("featured_image", featuredImage);
  return body;
}

export function hasFeaturedImage(post: DirectoryPost) {
  return (post.attachments ?? []).some(
    ({ file_type, file_path }) => file_type === "featured_image" && file_path.trim().length > 0,
  );
}

export function hasPostBodyText(html: string) {
  const text = html
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .replace(/<(iframe|object|script|style|svg|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, "")
    .replace(/&(?:nbsp|NonBreakingSpace|tab|newline|ensp|emsp[34]?|thinsp|hairsp|numsp|puncsp|MediumSpace|Negative\w+Space|ZeroWidthSpace|zwnj|zwj|lrm|rlm);/gi, " ")
    .replace(/&#(x[\da-f]+|\d+);?/gi, (_entity, value: string) => {
      const codePoint = value[0].toLowerCase() === "x"
        ? Number.parseInt(value.slice(1), 16)
        : Number(value);
      return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : "\uFFFD";
    });
  return /[^\s\p{Cf}]/u.test(text);
}

export function getDraftPublishIssue(post: DirectoryPost) {
  const missingImage = !hasFeaturedImage(post);
  const missingBody = !hasPostBodyText(post.content_html);
  if (missingImage && missingBody) return "Use Edit post to add a featured image and write the post body.";
  if (missingImage) return "Use Edit post to add a featured image.";
  if (missingBody) return "Use Edit post to write the post body.";
  return "";
}

export function canPublishDraft(post: DirectoryPost) {
  return post.status === "draft" && !getDraftPublishIssue(post);
}

export function getPostStatusLabel(status: string) {
  if (status === "draft") return "Draft";
  return postStatusFilters.find((option) => option.value === status)?.label ?? status;
}

export function getPostCounts(posts: DirectoryPost[]) {
  const counts = { total: posts.length, published: 0, pending: 0, rejected: 0, draft: 0 };
  for (const { status } of posts) {
    if (status === "published" || status === "pending" || status === "rejected" || status === "draft") {
      counts[status]++;
    }
  }
  return counts;
}

export function parsePostDate(value: string | null) {
  const timestamp = value ? Date.parse(value) : NaN;
  return Number.isFinite(timestamp) ? timestamp : null;
}

export function getPostTimelineDate(post: DirectoryPost) {
  const published = parsePostDate(post.published_at);
  if (post.status === "published" && published !== null) {
    return { label: "Published", timestamp: published };
  }
  return { label: "Created", timestamp: parsePostDate(post.created_at) };
}

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "2-digit", year: "numeric", timeZone: "Asia/Manila",
});
const timeFormat = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Manila",
});

export function formatPostDate(timestamp: number | null) {
  if (timestamp === null) return null;
  return { date: dateFormat.format(timestamp), time: `${timeFormat.format(timestamp)} PHT` };
}

type DirectoryOptions = {
  status?: StatusFilter;
  search?: string;
  category?: string;
  sort?: SortOrder;
  page?: number;
  pageSize?: number;
};

export function getPostDirectoryPage(posts: DirectoryPost[], options: DirectoryOptions = {}) {
  const { status = "all", search = "", category = "", sort = "newest", page = 1, pageSize = 5 } = options;
  const query = search.trim().toLowerCase();
  const matching = posts
    .filter((post) =>
      (status === "all" || post.status === status) &&
      (!category || post.category === category) &&
      [post.title, post.author ?? "", String(post.id)].some((value) => value.toLowerCase().includes(query)),
    )
    .map((post) => ({ post, timestamp: getPostTimelineDate(post).timestamp }))
    .sort((first, second) => {
      if (first.timestamp === null) return second.timestamp === null ? 0 : 1;
      if (second.timestamp === null) return -1;
      return sort === "newest"
        ? second.timestamp - first.timestamp
        : first.timestamp - second.timestamp;
    });
  const totalPages = Math.max(1, Math.ceil(matching.length / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const start = (currentPage - 1) * pageSize;
  return {
    page: currentPage,
    matchingCount: matching.length,
    totalPages,
    posts: matching.slice(start, start + pageSize).map(({ post }) => post),
  };
}
