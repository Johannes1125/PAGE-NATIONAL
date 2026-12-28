import { externalUrl } from "./post-body";

export type PublicPost = {
  id: string | number;
  title: string;
  category: string;
  author: string;
  excerpt: string | null;
  featured_image_alt?: string | null;
  content_html: string;
  created_at: string | null;
  published_at: string | null;
  attachments: {
    id: string | number;
    file_type: string;
    file_name: string;
    file_path: string;
  }[];
};

export function postFeaturedImage(post: PublicPost) {
  const image = post.attachments.find((file) => file.file_type === "featured_image");
  return externalUrl(image?.file_path ?? null);
}

export function postDate(post: PublicPost, month: "long" | "short" = "long") {
  const timestamp = post.published_at ?? post.created_at;
  if (!timestamp) return null;
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-PH", {
    month,
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Manila",
  });
}

export function postExcerpt(post: PublicPost, limit: number) {
  if (post.excerpt?.trim()) return post.excerpt;
  if (!post.content_html) return "";
  const template = document.createElement("template");
  template.innerHTML = post.content_html;
  template.content.querySelectorAll("script, style, template").forEach((element) => element.remove());
  const summary = template.content.textContent?.replace(/\s+/g, " ").trim() ?? "";
  return summary.length > limit ? `${summary.slice(0, limit).trimEnd()}…` : summary;
}
