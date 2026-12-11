import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Fragment, type ReactNode } from "react";
import { OG_IMAGE } from "@/lib/og-image";
import SitePage from "@/components/SitePage";
import ArticleJsonLd from "@/components/ArticleJsonLd";
import { BLOG_ARTICLES, getBlogArticle } from "@/data/blog-articles";
import { posts } from "@/data/posts";

/**
 * Trade website-cost articles (data/blog-articles.ts). The two Aug 2024
 * posts keep their own static routes; this dynamic route serves only the
 * structured articles, with visible FAQ and FAQPage schema rendered from
 * the same source so they always match word-for-word.
 */

export const dynamicParams = false;

export function generateStaticParams() {
  return BLOG_ARTICLES.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getBlogArticle(slug);
  if (!article) return {};
  const path = `/blog/${article.slug}`;
  return {
    title: article.title,
    description: article.description,
    alternates: { canonical: path },
    openGraph: {
      title: article.title,
      description: article.description,
      url: path,
      type: "article",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: article.twitterTitle,
      description: article.twitterDescription,
      images: [OG_IMAGE],
    },
  };
}

/** Render **bold** inline markers; everything else is plain text. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+?\*\*)/g).map((part, index) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(part);
    return bold ? <strong key={index}>{bold[1]}</strong> : <Fragment key={index}>{part}</Fragment>;
  });
}

function Paragraph({ text }: { text: string }) {
  const lines = text.split("\n");
  if (lines.every((line) => line.startsWith("- "))) {
    return (
      <ul className="mt-2 list-disc pl-5">
        {lines.map((line, index) => (
          <li key={index}>{inline(line.slice(2))}</li>
        ))}
      </ul>
    );
  }
  return <p className="mt-2">{inline(text)}</p>;
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getBlogArticle(slug);
  if (!article) notFound();
  const post = posts.find((entry) => entry.slug === slug);
  const [first, ...rest] = article.sections;

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `https://sitesinc.co/blog/${article.slug}#faq`,
    mainEntity: article.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };

  return (
    <SitePage>
      <ArticleJsonLd slug={article.slug} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <article className="mx-auto max-w-3xl px-6 py-16">
        <Link
          href="/blog"
          className="mb-4 inline-flex text-xs text-brand-300 hover:underline"
        >
          ← Back to blog
        </Link>
        <header className="space-y-2">
          {post ? (
            <p className="text-xs text-slate-400">
              Published on {new Date(`${post.date}T00:00:00`).toLocaleDateString()}
            </p>
          ) : null}
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {first.heading}
          </h1>
        </header>
        <div className="mt-8 space-y-6 text-base text-slate-200">
          <section>
            {first.paragraphs.map((paragraph, index) => (
              <Paragraph key={index} text={paragraph} />
            ))}
          </section>
          {rest.map((section) => (
            <section key={section.heading}>
              <h2 className="text-lg font-semibold text-slate-50 sm:text-xl">
                {section.heading}
              </h2>
              {section.paragraphs.map((paragraph, index) => (
                <Paragraph key={index} text={paragraph} />
              ))}
            </section>
          ))}
          <section>
            <h2 className="text-lg font-semibold text-slate-50 sm:text-xl">
              Frequently asked questions
            </h2>
            {article.faqs.map((faq) => (
              <div key={faq.question} className="mt-4">
                <h3 className="text-base font-semibold text-slate-50">
                  {faq.question}
                </h3>
                <p className="mt-1">{faq.answer}</p>
              </div>
            ))}
          </section>
        </div>
      </article>
    </SitePage>
  );
}
