export type PostMeta = {
  slug: string;
  title: string;
  description: string;
  date: string;
  /** Last real content edit (sitemap lastmod / dateModified). */
  updated?: string;
};

export const posts: PostMeta[] = [
  {
    slug: "plumber-website-cost-southern-california",
    title: "How Much Does a Website Cost for a Plumber in Southern California?",
    description: "A website for a plumber in Southern California costs $1,995 flat with SitesInc — 50% to start, 50% at launch. No monthly fee required. Here's what that covers.",
    date: "2026-12-10",
  },
  {
    slug: "roofer-website-cost-southern-california",
    title: "How Much Does a Website Cost for a Roofer in Southern California?",
    description: "A website for a roofer in Southern California costs $1,995 flat with SitesInc — 50% to start, 50% at launch. No monthly fee required. Here's what that covers.",
    date: "2026-12-10",
  },
  {
    slug: "electrician-website-cost-southern-california",
    title: "How Much Does a Website Cost for an Electrician in Southern California?",
    description: "A website for an electrician in Southern California costs $1,995 flat with SitesInc — 50% to start, 50% at launch. No monthly fee required. Here's what that covers.",
    date: "2026-12-10",
  },
  {
    slug: "real-small-business-website-needs",
    title:
      "What a Real Small Business Website Actually Needs to Have (And Most Don’t)",
    description:
      "Most small business websites are missing 3–5 critical elements. Here’s what a real, money-making site actually needs to include.",
    date: "2024-08-01",
  },
  {
    slug: "diy-vs-done-for-you-websites",
    title: "DIY Website Builders vs. Done-For-You: What Actually Costs You More",
    description:
      "DIY seems cheaper on day one, but it can cost you more in time, leads, and lost trust. Here’s how to decide what’s right for your business.",
    date: "2024-08-05",
  },
];
