"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Link2, Mail } from "lucide-react";
import NewsArticle from "../../../components/NewsArticle";
import { postDate, type PublicPost } from "../../../lib/public-post";
import { loadNewsArticle, loadNewsFeed } from "../news-api";
import "./news-slug.css";

type Result = {
  id: string;
  attempt: number;
} & ({ status: "ready"; post: PublicPost } | { status: "missing" | "error" });

export default function NewsDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [related, setRelated] = useState<{ article: PublicPost; posts: PublicPost[] } | null>(null);
  const [copyMessage, setCopyMessage] = useState("");
  const current = result?.id === slug && result.attempt === attempt ? result : null;
  const article = current?.status === "ready" ? current.post : null;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    loadNewsArticle(slug, signal).then(
      post => {
        if (!signal.aborted) {
          setResult(post ? { id: slug, attempt, status: "ready", post } : { id: slug, attempt, status: "missing" });
        }
      },
      () => {
        if (!signal.aborted) setResult({ id: slug, attempt, status: "error" });
      },
    );
    return () => controller.abort();
  }, [slug, attempt]);

  useEffect(() => {
    if (!article?.category) return;
    const controller = new AbortController();
    const { signal } = controller;
    loadNewsFeed(signal, article.category).then(
      posts => {
        if (!signal.aborted) setRelated({ article, posts });
      },
      () => { /* The article remains available without related posts. */ },
    );
    return () => controller.abort();
  }, [article]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyMessage("Link copied.");
    } catch {
      setCopyMessage("Couldn’t copy the link. Copy the address from your browser.");
    }
  }

  const relatedPosts = article && related?.article === article
    ? related.posts.filter(post => post.id !== article.id && post.category === article.category).slice(0, 3)
    : [];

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
                  <div className="news-detail__recovery">
                    <button type="button" onClick={() => setAttempt(value => value + 1)}>Try again</button>
                    <Link href="/contact">Contact support</Link>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="news-detail__layout">
              <NewsArticle article={article} />

              <aside className="news-detail__sidebar">
                {relatedPosts.length > 0 && (
                  <div className="news-sidebar-card">
                    <div className="news-sidebar-card__header">
                      <h2 className="news-sidebar-card__title">Related articles</h2>
                    </div>
                    {relatedPosts.map(item => (
                      <Link key={item.id} href={`/news/${encodeURIComponent(item.id)}`} className="news-sidebar-related__item">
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
