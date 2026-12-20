"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Calendar, ExternalLink, Link2, Mail, UserRound } from "lucide-react";
import { api } from "../../../lib/api-client";
import { externalUrl, renderPostBody } from "../../../lib/post-body";
import { postDate, postFeaturedImage, type PublicPost } from "../../../lib/public-post";
import "./news-slug.css";

type Result = {
  id: string;
  attempt: number;
} & ({ status: "ready"; post: PublicPost } | { status: "missing" | "error" });

export default function NewsDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [related, setRelated] = useState<PublicPost[]>([]);
  const [copyMessage, setCopyMessage] = useState("");
  const current = result?.id === slug && result.attempt === attempt ? result : null;
  const article = current?.status === "ready" ? current.post : null;

  useEffect(() => {
    let active = true;
    api.get<{ post: PublicPost }>(`/public/posts/${encodeURIComponent(slug)}`).then(
      ({ post }) => {
        if (active) setResult({ id: slug, attempt, status: "ready", post });
      },
      (error: { status?: number }) => {
        if (active) setResult({ id: slug, attempt, status: error.status === 404 ? "missing" : "error" });
      },
    );
    return () => { active = false; };
  }, [slug, attempt]);

  const articleId = article?.id;
  const articleCategory = article?.category;
  useEffect(() => {
    if (articleId === undefined || !articleCategory) return;
    let active = true;
    api.get<{ posts: PublicPost[] }>(`/public/posts?category=${encodeURIComponent(articleCategory)}`).then(
      ({ posts }) => {
        if (active) setRelated(posts);
      },
      () => { if (active) setRelated([]); },
    );
    return () => { active = false; };
  }, [articleId, articleCategory]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyMessage("Link copied.");
    } catch {
      setCopyMessage("Couldn’t copy the link. Copy the address from your browser.");
    }
  }

  const image = article && postFeaturedImage(article);
  const date = article && postDate(article);
  const attachments = article?.attachments.flatMap(file => {
    const href = file.file_type === "supporting" ? externalUrl(file.file_path) : null;
    return href ? [{ ...file, href }] : [];
  }) ?? [];
  const relatedPosts = related.filter(post => post.id !== articleId && post.category === articleCategory).slice(0, 3);

  return (
    <>
      <div className="detail-hero">
        <div className="container">
          <div className="detail-hero__bar">
            <div className="detail-hero__breadcrumb">
              <Link href="/" className="detail-hero__breadcrumb-link">Home</Link>
              <span className="detail-hero__breadcrumb-sep">/</span>
              <Link href="/news" className="detail-hero__breadcrumb-link">News</Link>
              {article && <>
                <span className="detail-hero__breadcrumb-sep">/</span>
                <span className="detail-hero__breadcrumb-current">{article.title}</span>
              </>}
            </div>
            <Link href="/news" className="detail-hero__back-btn">
              <ArrowLeft size={13} aria-hidden="true" /> Back to News
            </Link>
          </div>
        </div>
      </div>

      <section className="news-detail">
        <div className="container">
          {!article ? (
            <div role={current?.status === "error" ? "alert" : "status"}>
              {!current ? <p>Loading article…</p> : current.status === "missing" ? (
                <h1>This article is unavailable.</h1>
              ) : (
                <>
                  <h1>Couldn’t load the article.</h1>
                  <button type="button" className="detail-hero__back-btn" onClick={() => setAttempt(attempt + 1)}>Try again</button>
                </>
              )}
            </div>
          ) : (
            <div className="news-detail__layout">
              <article className="news-detail__article">
                <div className="news-detail__image">
                  {image && <Image src={image} alt="" fill unoptimized className="news-detail__photo" />}
                  <span className="news-detail__badge">{article.category}</span>
                </div>
                <div className="news-detail__body">
                  <div className="news-detail__meta">
                    {date && <>
                      <span className="news-detail__date"><Calendar size={12} aria-hidden="true" />&nbsp;{date}</span>
                      <span className="news-detail__dot" />
                    </>}
                    <span className="news-detail__author-chip"><UserRound size={12} aria-hidden="true" />&nbsp;{article.author || "PAGE National"}</span>
                  </div>
                  <h1 className="news-detail__title article-title">{article.title}</h1>
                  {article.excerpt && <p className="news-detail__excerpt">{article.excerpt}</p>}
                  <div className="news-detail__divider" />

                  <div className="news-detail__content article-body">
                    {renderPostBody(article.content_html)}
                  </div>
                  {attachments.length > 0 && (
                    <section className="news-detail__content" aria-labelledby="supporting-files">
                      <h2 id="supporting-files">Supporting files</h2>
                      <ul>
                        {attachments.map(file => (
                          <li key={file.id}>
                            <a href={file.href} target="_blank" rel="noopener noreferrer">
                              {file.file_name} <ExternalLink size={13} aria-hidden="true" />
                            </a>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </div>
              </article>

              <aside className="news-detail__sidebar">
                {relatedPosts.length > 0 && (
                  <div className="news-sidebar-card">
                    <div className="news-sidebar-card__header">
                      <h2 className="news-sidebar-card__title">Related articles</h2>
                    </div>
                    {relatedPosts.map(item => (
                      <Link key={item.id} href={`/news/${item.id}`} className="news-sidebar-related__item">
                        <div className="news-sidebar-related__thumb" />
                        <div>
                          <p className="news-sidebar-related__title">{item.title}</p>
                          <p className="news-sidebar-related__date">{postDate(item)}</p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
                <div className="news-sidebar-card">
                  <div className="news-sidebar-card__header">
                    <h2 className="news-sidebar-card__title">Share this article</h2>
                  </div>
                  <div className="news-sidebar-share__list">
                    <button type="button" className="news-sidebar-share__btn" onClick={() => {
                      window.location.href = `mailto:?subject=${encodeURIComponent(article.title)}&body=${encodeURIComponent(window.location.href)}`;
                    }}>
                      <span className="news-sidebar-share__icon"><Mail size={14} aria-hidden="true" /></span>
                      Send by email
                    </button>
                    <button type="button" className="news-sidebar-share__btn" onClick={copyLink}>
                      <span className="news-sidebar-share__icon"><Link2 size={14} aria-hidden="true" /></span>
                      Copy link
                    </button>
                    {copyMessage && <p role="status">{copyMessage}</p>}
                  </div>
                </div>
              </aside>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
