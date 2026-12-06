/*
  Shared page rendering for the blog: post pages, index pages, RSS feed and
  sitemap. Every post page carries its own metadata in a
  <script type="application/json" id="post-meta"> block, so the index, feed
  and sitemap are always rebuilt from the post files themselves.
*/

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const BLOG_DIR = path.join(ROOT, "blog");
const CONFIG = JSON.parse(fs.readFileSync(path.join(__dirname, "config.json"), "utf8"));
const BLOG_URL = CONFIG.siteUrl.replace(/\/$/, "") + CONFIG.blogPath;

function esc(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function displayDate(iso) {
  return new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })
    .format(new Date(iso));
}

function header() {
  return `<div class="topbar">Seasonal tips &bull; Techniques &bull; Species guides</div>
<header class="header">
  <nav class="nav">
    <a class="brand" href="${CONFIG.blogPath}">
      <span class="brand-mark" aria-hidden="true">&#x1F41F;</span>
      <span class="brand-name">Fish On<span>Field Notes</span></span>
    </a>
    <div class="links">
      <a href="${CONFIG.blogPath}">All posts</a>
      <a href="${CONFIG.storeUrl}/collections/all">Shop lures</a>
    </div>
  </nav>
</header>`;
}

function footer() {
  const year = new Date().getUTCFullYear();
  return `<footer class="footer">
  <div class="footer-inner">
    <p><strong>${esc(CONFIG.storeName)}</strong> &mdash; hand-poured soft plastics, jig heads and small-batch tackle.</p>
    <p><a href="${CONFIG.storeUrl}/">Visit the store</a> &middot; <a href="${CONFIG.blogPath}feed.xml">RSS feed</a></p>
    <p class="small">Fishing rules, seasons and limits vary by state and change often. Always check your state wildlife agency before you go.</p>
    <p class="small">&copy; ${year} ${esc(CONFIG.storeName)}</p>
  </div>
</footer>`;
}

function head({ title, description, canonical, type = "website", extra = "" }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:site_name" content="${esc(CONFIG.blogTitle)}">
<meta property="og:image" content="${esc(CONFIG.siteUrl)}/assets/images/soft-plastics-assortment.png">
<link rel="alternate" type="application/rss+xml" title="${esc(CONFIG.blogTitle)}" href="${CONFIG.blogPath}feed.xml">
<link rel="icon" href="/favicon.ico">
<link rel="stylesheet" href="${CONFIG.blogPath}blog.css">
${extra}
</head>`;
}

/** post: { slug, title, description, lede, label, slot, date, sectionsHtml, takeaway, sources[] } */
function renderPost(post) {
  const url = `${BLOG_URL}${post.slug}/`;
  const meta = {
    slug: post.slug, title: post.title, description: post.description, teaser: post.teaser,
    label: post.label, slot: post.slot, date: post.date
  };
  const ld = {
    "@context": "https://schema.org", "@type": "BlogPosting",
    headline: post.title, description: post.description, datePublished: post.date, dateModified: post.date,
    mainEntityOfPage: url, author: { "@type": "Organization", name: CONFIG.storeName, url: CONFIG.storeUrl },
    publisher: { "@type": "Organization", name: CONFIG.storeName, url: CONFIG.storeUrl }
  };
  const sources = (post.sources || []).length
    ? `<section class="sources"><h2>Sources</h2><ul>${post.sources.map(s =>
        `<li><a href="${esc(s.url)}" rel="noopener" target="_blank">${esc(s.title || s.url)}</a></li>`).join("")}</ul></section>`
    : "";
  return `${head({
    title: `${post.title} | ${CONFIG.blogTitle}`, description: post.description, canonical: url, type: "article",
    extra: `<meta property="article:published_time" content="${esc(post.date)}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<script type="application/json" id="post-meta">${JSON.stringify(meta).replace(/</g, "\\u003c")}</script>`
  })}
<body>
${header()}
<main class="post">
  <article>
    <p class="post-kicker"><span class="tag">${esc(post.label)}</span> <time datetime="${esc(post.date)}">${displayDate(post.date)}</time></p>
    <h1>${esc(post.title)}</h1>
    <p class="lede">${esc(post.lede)}</p>
    ${post.takeaway ? `<div class="callout"><strong>Quick take:</strong> ${esc(post.takeaway)}</div>` : ""}
    <div class="post-body">
${post.sectionsHtml}
    </div>
    ${sources}
    <aside class="cta">
      <p><strong>Tackle made by anglers.</strong> Nick hand-pours soft plastics and jig heads in small batches.</p>
      <a class="btn" href="${CONFIG.storeUrl}/collections/all">Shop Nick's Lures</a>
    </aside>
    <p class="back"><a href="${CONFIG.blogPath}">&larr; All posts</a></p>
  </article>
</main>
${footer()}
</body>
</html>
`;
}

function readPosts() {
  if (!fs.existsSync(BLOG_DIR)) return [];
  const posts = [];
  for (const d of fs.readdirSync(BLOG_DIR, { withFileTypes: true })) {
    if (!d.isDirectory() || d.name.startsWith("page-")) continue;
    const file = path.join(BLOG_DIR, d.name, "index.html");
    if (!fs.existsSync(file)) continue;
    const m = fs.readFileSync(file, "utf8").match(/<script type="application\/json" id="post-meta">([\s\S]*?)<\/script>/);
    if (!m) continue;
    try { posts.push(JSON.parse(m[1])); } catch { /* skip unreadable post */ }
  }
  return posts.sort((a, b) => (a.date < b.date ? 1 : -1));
}

function card(p) {
  return `<a class="post-card" href="${CONFIG.blogPath}${p.slug}/">
      <span class="tag">${esc(p.label)}</span>
      <h2>${esc(p.title)}</h2>
      <p>${esc(p.teaser || p.description)}</p>
      <time datetime="${esc(p.date)}">${displayDate(p.date)}</time>
    </a>`;
}

function renderIndexPage(posts, page, totalPages) {
  const pagePath = page === 1 ? CONFIG.blogPath : `${CONFIG.blogPath}page-${page}/`;
  const prev = page > 1 ? (page === 2 ? CONFIG.blogPath : `${CONFIG.blogPath}page-${page - 1}/`) : "";
  const next = page < totalPages ? `${CONFIG.blogPath}page-${page + 1}/` : "";
  const title = page === 1 ? `${CONFIG.blogTitle}: Fishing Tips by Season | Nick's Lures` : `${CONFIG.blogTitle} - Page ${page}`;
  return `${head({ title, description: CONFIG.blogTagline, canonical: CONFIG.siteUrl.replace(/\/$/, "") + pagePath })}
<body>
${header()}
<main>
  <section class="intro">
    <h1>${esc(CONFIG.blogTitle)}</h1>
    <p>${esc(CONFIG.blogTagline)} New posts every Tuesday and Friday.</p>
  </section>
  <section class="grid">
    ${posts.length ? posts.map(card).join("\n    ") : `<p class="empty">The first posts are on the way. Check back Tuesday.</p>`}
  </section>
  ${(prev || next) ? `<nav class="pager">${prev ? `<a href="${prev}">&larr; Newer</a>` : "<span></span>"}${next ? `<a href="${next}">Older &rarr;</a>` : ""}</nav>` : ""}
</main>
${footer()}
</body>
</html>
`;
}

function renderFeed(posts) {
  const items = posts.slice(0, 30).map(p => `  <item>
    <title>${esc(p.title)}</title>
    <link>${BLOG_URL}${p.slug}/</link>
    <guid>${BLOG_URL}${p.slug}/</guid>
    <pubDate>${new Date(p.date).toUTCString()}</pubDate>
    <category>${esc(p.label)}</category>
    <description>${esc(p.teaser || p.description)}</description>
  </item>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>${esc(CONFIG.blogTitle)}</title>
  <link>${BLOG_URL}</link>
  <description>${esc(CONFIG.blogTagline)}</description>
  <language>en-us</language>
${items}
</channel>
</rss>
`;
}

function renderSitemap(posts, totalPages) {
  const urls = [`${BLOG_URL}`];
  for (let i = 2; i <= totalPages; i++) urls.push(`${BLOG_URL}page-${i}/`);
  const postUrls = posts.map(p => ({ loc: `${BLOG_URL}${p.slug}/`, lastmod: p.date.slice(0, 10) }));
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${u}</loc></url>`).join("\n")}
${postUrls.map(u => `  <url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod></url>`).join("\n")}
</urlset>
`;
}

/** Rebuild index pages, feed and sitemap from the post files. */
function rebuildBlog() {
  const posts = readPosts();
  const per = CONFIG.postsPerIndexPage;
  const totalPages = Math.max(1, Math.ceil(posts.length / per));

  // Remove old pagination folders, then write fresh ones.
  for (const d of fs.readdirSync(BLOG_DIR, { withFileTypes: true })) {
    if (d.isDirectory() && /^page-\d+$/.test(d.name)) fs.rmSync(path.join(BLOG_DIR, d.name), { recursive: true });
  }
  for (let page = 1; page <= totalPages; page++) {
    const html = renderIndexPage(posts.slice((page - 1) * per, page * per), page, totalPages);
    const out = page === 1 ? path.join(BLOG_DIR, "index.html") : path.join(BLOG_DIR, `page-${page}`, "index.html");
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, html);
  }
  fs.writeFileSync(path.join(BLOG_DIR, "feed.xml"), renderFeed(posts));
  fs.writeFileSync(path.join(BLOG_DIR, "sitemap.xml"), renderSitemap(posts, totalPages));
  return { posts: posts.length, pages: totalPages };
}

module.exports = { CONFIG, ROOT, BLOG_DIR, BLOG_URL, esc, renderPost, readPosts, rebuildBlog };

if (require.main === module) {
  const r = rebuildBlog();
  console.log(`Rebuilt blog index: ${r.posts} posts, ${r.pages} page(s).`);
}
