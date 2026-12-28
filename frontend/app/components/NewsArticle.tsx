"use client";

import Image from "next/image";
import { Calendar, ExternalLink, UserRound } from "lucide-react";
import { useState } from "react";
import { externalUrl, renderPostBody } from "../lib/post-body";
import { postDate, postFeaturedImage, type PublicPost } from "../lib/public-post";
import "./NewsArticle.css";

export default function NewsArticle({ article, preview = false }: {
  article: PublicPost;
  preview?: boolean;
}) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const Title = preview ? "h3" : "h1";
  const image = postFeaturedImage(article);
  const date = postDate(article);
  const attachments = article.attachments.flatMap(file => {
    const href = file.file_type === "supporting" ? externalUrl(file.file_path) : null;
    return href ? [{ ...file, href }] : [];
  });

  return (
    <>
      {preview && (!image || image === failedImage) && (
        <p className="news-preview-warning" role="status">
          {image ? "The featured image failed to load. Check the file before publishing."
            : "No usable featured image. Readers will see the plain banner below."}
        </p>
      )}
      <article className="news-detail__article">
        <div className="news-detail__image">
          {image && image !== failedImage && <Image onError={() => setFailedImage(image)} src={image} alt={article.featured_image_alt ?? ""} fill unoptimized className="news-detail__photo" />}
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
          <Title className="news-detail__title article-title">{article.title}</Title>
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
                      {file.file_name || "Supporting file"} <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </article>
    </>
  );
}
