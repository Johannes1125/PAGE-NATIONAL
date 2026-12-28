import type { PublicPost } from "../../lib/public-post";

const baseUrl = process.env.NEXT_PUBLIC_API_URL || "/api";

type NewsPost = PublicPost & { status: string };

function requestNews(path: string, signal: AbortSignal) {
  return fetch(`${baseUrl}/public/posts${path}`, {
    cache: "no-store",
    credentials: "omit",
    headers: { Accept: "application/json" },
    signal,
  });
}

export async function loadNewsFeed(signal: AbortSignal, category?: string): Promise<PublicPost[]> {
  const response = await requestNews(category ? `?category=${encodeURIComponent(category)}` : "", signal);
  if (!response.ok) throw new Error("Couldn’t load the news.");

  const data: { success?: boolean; posts?: NewsPost[] } | null = await response.json();
  if (data?.success !== true || !Array.isArray(data.posts) ||
      data.posts.some(post => typeof post?.status !== "string")) {
    throw new Error("Invalid news response.");
  }
  return data.posts.filter(post => post.status === "published");
}

export async function loadNewsArticle(id: string, signal: AbortSignal): Promise<PublicPost | null> {
  const response = await requestNews(`/${encodeURIComponent(id)}`, signal);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Couldn’t load the article.");

  const data: { success?: boolean; post?: NewsPost } | null = await response.json();
  if (data?.success !== true || typeof data.post?.status !== "string") {
    throw new Error("Invalid article response.");
  }
  return data.post.status === "published" ? data.post : null;
}
