#!/usr/bin/env node
/*
  Nick's Lures fishing blog generator
  -----------------------------------
  Writes one post to blog/<slug>/index.html, then rebuilds the blog index,
  RSS feed and sitemap. Modeled on the Notavello daily-post generator.

    node blog-automation/generate-post.js                 # slot picked by calendar.js
    node blog-automation/generate-post.js --slot species  # force a slot
    node blog-automation/generate-post.js --topic "Fishing a drop shot in winter"
    node blog-automation/generate-post.js --dry-run       # print, write nothing
    node blog-automation/generate-post.js --fixture f.json  # test without OpenAI

  Needs OPENAI_API_KEY (except with --fixture). Optional: OPENAI_MODEL.
*/

const fs = require("fs");
const path = require("path");
const { CONFIG, BLOG_DIR, esc, renderPost, readPosts, rebuildBlog } = require("./site");
const calendar = require("./calendar");

const args = process.argv.slice(2);
const arg = (name, fallback = "") => {
  const i = args.indexOf(name);
  if (i !== -1 && args[i + 1] && !args[i + 1].startsWith("--")) return args[i + 1];
  const p = args.find(a => a.startsWith(name + "="));
  return p ? p.slice(name.length + 1) : fallback;
};

const DRY_RUN = args.includes("--dry-run");
const TOPIC = arg("--topic", process.env.BLOG_TOPIC || "").trim();
const SLOT_REQUEST = arg("--slot", process.env.BLOG_SLOT || "auto").trim() || "auto";
const FIXTURE = arg("--fixture", "");
const MODEL = arg("--model", process.env.OPENAI_MODEL || CONFIG.model);
const STORE = CONFIG.storeUrl.replace(/\/$/, "");

function fail(msg) {
  console.error("\nERROR: " + msg);
  process.exit(1);
}

function slugify(v) {
  return String(v || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "").slice(0, 72).replace(/-+$/g, "");
}

// --- Store links -------------------------------------------------------------
// Pulls real products and collections from the live Shopify store so posts
// only link to pages that exist. Placeholder products (no product type) are
// skipped. If the store can't be reached, a short fixed list is used.

async function storeTargets() {
  const fallback = [
    { url: `${STORE}/collections/all`, name: "All tackle" },
    { url: `${STORE}/collections/soft-plastics`, name: "Soft plastics" },
    { url: `${STORE}/collections/jigs-terminal-tackle`, name: "Jigs & terminal tackle" }
  ];
  try {
    const ua = { headers: { "User-Agent": "nickslures-blog-generator/1.0" } };
    const [pr, cr] = await Promise.all([
      fetch(`${STORE}/products.json?limit=250`, ua), fetch(`${STORE}/collections.json?limit=250`, ua)
    ]);
    const products = pr.ok ? (await pr.json()).products || [] : [];
    const collections = cr.ok ? (await cr.json()).collections || [] : [];
    const list = [
      { url: `${STORE}/collections/all`, name: "All tackle" },
      ...collections
        .filter(c => !["frontpage", "featured-products", "all"].includes(c.handle))
        .map(c => ({ url: `${STORE}/collections/${c.handle}`, name: c.title })),
      ...products
        .filter(p => String(p.product_type || "").trim() && !/^\d+$|^item-\d+$/.test(p.handle))
        .map(p => ({ url: `${STORE}/products/${p.handle}`, name: `${p.title} (${p.product_type})` }))
    ];
    return list.length > 1 ? list : fallback;
  } catch (e) {
    console.warn("WARNING: could not read the store's product list; using fallback links. " + e.message);
    return fallback;
  }
}

// --- HTML clean-up -----------------------------------------------------------
// The model's section HTML is reduced to a small set of tags. Links keep only
// their href; outside links open in a new tab.

const ALLOWED = new Set(["p", "ul", "ol", "li", "strong", "em", "b", "i", "a", "h3", "table", "thead", "tbody", "tr", "th", "td", "br"]);

function cleanHtml(html) {
  let out = String(html || "")
    .replace(/<(script|style|iframe|object|embed)[\s\S]*?<\/\1>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  out = out.replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (tag, name, attrs) => {
    name = name.toLowerCase();
    if (!ALLOWED.has(name)) return "";
    if (tag.startsWith("</")) return `</${name}>`;
    if (name === "a") {
      const href = (attrs.match(/href\s*=\s*["']([^"']+)["']/i) || [])[1] || "";
      if (!/^https:\/\//i.test(href) && !href.startsWith(CONFIG.blogPath)) return "<a>";
      const external = /^https:\/\//i.test(href) && !href.startsWith(STORE);
      return `<a href="${esc(href)}"${external ? ' rel="noopener" target="_blank"' : ""}>`;
    }
    return name === "br" ? "<br>" : `<${name}>`;
  });
  return out.replace(/<a>([\s\S]*?)<\/a>/gi, "$1").trim();
}

function auditLinks(html, allowedStore, allowedBlog) {
  const hrefs = [...html.matchAll(/<a href="([^"]+)"/g)].map(m => m[1].replace(/&amp;/g, "&"));
  const store = hrefs.filter(h => h.startsWith(STORE));
  const blog = hrefs.filter(h => h.startsWith(CONFIG.blogPath));
  const external = hrefs.filter(h => /^https:\/\//.test(h) && !h.startsWith(STORE));
  const norm = u => u.replace(/[?#].*$/, "").replace(/\/$/, "");
  const problems = [];
  if (store.length === 0) problems.push("MISSING: no link to a Nick's Lures store page from the allowed list.");
  if (store.length > 3) problems.push("TOO MANY store links (max 3). Keep it helpful, not salesy.");
  if (external.length === 0) problems.push("MISSING: no outside https:// source link supporting a specific claim.");
  const badStore = store.filter(h => !allowedStore.has(norm(h)));
  if (badStore.length) problems.push(`BROKEN store link(s): ${badStore.join(", ")}. Use only the allowed list.`);
  const badBlog = blog.filter(h => !allowedBlog.has(h.endsWith("/") ? h : h + "/"));
  if (badBlog.length) problems.push(`BROKEN blog link(s): ${badBlog.join(", ")}.`);
  return problems;
}

function extractJson(text) {
  const raw = String(text || "").trim();
  const tries = [raw, (raw.match(/```(?:json)?\s*([\s\S]*?)```/i) || [])[1], raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1)];
  for (const t of tries) {
    if (!t) continue;
    try { return JSON.parse(t); } catch { /* try next */ }
  }
  fail("The model did not return valid JSON. Output started:\n" + raw.slice(0, 1500));
}

function buildPrompt({ slot, label, brief, ideas, existing, storeList, blogList, dateIso }) {
  return `
You are writing one blog post for "${CONFIG.blogTitle}", the fishing blog of ${CONFIG.storeName}, a small U.S. tackle maker that hand-pours soft plastics and jig heads.

Date: ${dateIso}
Post type: ${label}

${TOPIC ? `Write about this topic: ${TOPIC}` : `Assignment: ${brief}

Pick ONE topic. Start from these ideas, or a close variation that fits today's date better. Do not repeat an angle already covered in the existing posts below.
${ideas.map(i => "- " + i).join("\n")}`}

Audience: everyday U.S. freshwater anglers nationwide, from beginners to weekend regulars. Do not focus on any single state, city or lake; when location matters, describe regions (South, Midwest, Northeast, West, northern ice belt).

Voice:
- friendly, practical, plain English, like an experienced angler explaining at the dock
- address the reader as "you"; never write as an AI or mention AI
- 800-1500 words, specific and useful; no filler, no hype
- no made-up statistics, records, studies, quotes or anecdotes

Facts and safety:
- Use web search to verify any specific fact (temperatures, timing, species biology, safety numbers). Prefer state wildlife agencies, U.S. Fish & Wildlife Service, NOAA, universities, Take Me Fishing/RBFF, and established fishing publications.
- Do NOT state bag limits, size limits, season dates, license prices or legal rules as facts. Tell readers to check their state wildlife agency instead.
- Ice and water safety advice must match agency guidance and say conditions vary.

Links (machine-checked; the post is rejected if these fail):
1. At least one and at most three links to Nick's Lures store pages, chosen ONLY from this list, used where the product genuinely fits the technique being discussed:
${storeList.map(s => `   ${s.url}  (${s.name})`).join("\n")}
2. At least one outside https:// link to a reputable source that supports a specific claim.
3. Optional: up to two links to earlier posts on this blog, ONLY from this list:
${blogList.length ? blogList.map(b => `   ${b.url}  (${b.title})`).join("\n") : "   (no earlier posts yet)"}

Existing posts (do not duplicate):
${existing.length ? existing.slice(0, 60).map(p => `- ${p.title} [${p.label}, ${p.date.slice(0, 10)}]`).join("\n") : "(none yet)"}

Return ONLY valid JSON in exactly this shape:
{
  "slug": "lowercase-hyphenated-slug",
  "title": "Clear, specific headline (under 70 characters)",
  "description": "Meta description, 150 characters max, no quotes",
  "teaser": "One or two sentences for the index card",
  "lede": "One or two sentence opening",
  "takeaway": "One or two sentence quick summary",
  "sections": [ { "heading": "Specific heading", "html": "<p>Paragraphs with inline links.</p>" } ],
  "sources": [ { "title": "Source name", "url": "https://..." } ]
}
Use 4 to 7 sections. Section html may only use <p>, <ul>, <ol>, <li>, <strong>, <em>, <a>, <h3> and simple tables.
`.trim();
}

async function callModel(prompt) {
  const OpenAI = require("openai");
  const client = new OpenAI();
  try {
    return (await client.responses.create({ model: MODEL, tools: [{ type: "web_search" }], input: prompt })).output_text;
  } catch (e) {
    console.warn("WARNING: request with web search failed, retrying without it: " + e.message);
    return (await client.responses.create({ model: MODEL, input: prompt })).output_text;
  }
}

async function main() {
  if (!FIXTURE && !process.env.OPENAI_API_KEY) fail("OPENAI_API_KEY is not set.");
  fs.mkdirSync(BLOG_DIR, { recursive: true });

  const now = new Date();
  const dateIso = now.toISOString();
  const existing = readPosts();
  const slot = calendar.pickSlot({ requested: SLOT_REQUEST, date: now, existingPosts: existing });
  const label = calendar.slotLabel(slot);
  const { brief, ideas } = calendar.slotBrief(slot, now);
  console.log(`Slot: ${slot} (${label})${TOPIC ? ` | topic: ${TOPIC}` : ""}`);

  const storeList = await storeTargets();
  const allowedStore = new Set(storeList.map(s => s.url.replace(/\/$/, "")));
  const blogList = existing.map(p => ({ url: `${CONFIG.blogPath}${p.slug}/`, title: p.title }));
  const allowedBlog = new Set(blogList.map(b => b.url));
  const basePrompt = buildPrompt({ slot, label, brief, ideas, existing, storeList, blogList, dateIso });

  let post, problems = [];
  for (let attempt = 1; attempt <= 3; attempt++) {
    const prompt = problems.length
      ? `${basePrompt}\n\nYOUR PREVIOUS ATTEMPT WAS REJECTED:\n${problems.map(p => "- " + p).join("\n")}\nFix every problem.`
      : basePrompt;
    const raw = FIXTURE ? fs.readFileSync(FIXTURE, "utf8") : await callModel(prompt);
    const json = extractJson(raw);

    const sections = (Array.isArray(json.sections) ? json.sections : [])
      .map(s => ({ heading: String(s.heading || "").trim(), html: cleanHtml(s.html) }))
      .filter(s => s.heading && s.html);
    const sectionsHtml = sections.map(s => `      <h2>${esc(s.heading)}</h2>\n      ${s.html}`).join("\n\n");
    const sources = (Array.isArray(json.sources) ? json.sources : [])
      .filter(s => /^https:\/\//i.test(s && s.url)).slice(0, 8)
      .map(s => ({ title: String(s.title || "").trim(), url: String(s.url).trim() }));

    post = {
      slug: slugify(json.slug || json.title),
      title: String(json.title || "").trim(),
      description: String(json.description || "").replace(/"/g, "").trim().slice(0, 155),
      teaser: String(json.teaser || "").trim(),
      lede: String(json.lede || "").trim(),
      takeaway: String(json.takeaway || "").trim(),
      label, slot, date: dateIso, sectionsHtml, sources
    };

    problems = [];
    if (!post.slug || !post.title || !post.description || !post.lede) problems.push("MISSING: slug, title, description or lede.");
    if (sections.length < 4) problems.push(`Only ${sections.length} usable sections; need 4 to 7.`);
    const words = sectionsHtml.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
    if (words < 600) problems.push(`Too short (${words} words); write 800-1500.`);
    if (fs.existsSync(path.join(BLOG_DIR, post.slug))) problems.push(`Slug "${post.slug}" already exists; pick a new angle and slug.`);
    problems.push(...auditLinks(sectionsHtml, allowedStore, allowedBlog));

    if (!problems.length) break;
    console.warn(`Attempt ${attempt}/3 rejected:\n  - ${problems.join("\n  - ")}`);
    if (FIXTURE || attempt === 3) fail("Post failed its checks. Nothing was published.");
  }

  console.log(`\nTitle: ${post.title}\nSlug:  ${post.slug}\nURL:   ${CONFIG.siteUrl}${CONFIG.blogPath}${post.slug}/`);
  if (DRY_RUN) {
    console.log("\nDry run: nothing written.\n");
    console.log(post.sectionsHtml.replace(/<\/(p|li|h2|h3)>/g, "\n").replace(/<[^>]+>/g, "").slice(0, 6000));
    return;
  }

  const out = path.join(BLOG_DIR, post.slug, "index.html");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, renderPost(post));
  const r = rebuildBlog();
  console.log(`\nWrote blog/${post.slug}/index.html; index now has ${r.posts} posts.`);
}

main().catch(e => { console.error(e); process.exit(1); });
