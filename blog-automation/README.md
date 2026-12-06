# Fish On Field Notes: automated fishing blog

Lives in `blog/` and is served at `/blog/` on this Cloudflare Pages site. It is
separate from the Shopify store at nickslures.com; posts link *to* the store,
and nothing in the store links here yet.

## How it runs

`.github/workflows/fishing-blog.yml` runs at 13:00 UTC every Tuesday and Friday:

1. `generate-post.js` picks the post type from `calendar.js`:
   - **Tuesday:** seasonal, meaning what's biting this month across the U.S.
   - **Friday:** rotates technique, then beginner, then species, then gear & conservation
2. OpenAI (with web search) writes the post as JSON.
3. The script cleans the HTML and rejects the post unless it has:
   - 1-3 links to real store pages, read live from the store's product list, with placeholder products excluded
   - at least one outside source link
   - 4+ sections and enough length
4. It writes `blog/<slug>/index.html` and rebuilds `blog/index.html`, `feed.xml` and `sitemap.xml`.
5. The workflow commits to `main`, and Cloudflare Pages redeploys.

## Setup (once)

- Repo **Settings, then Secrets and variables, then Actions**: add `OPENAI_API_KEY`.
- **Actions, then Fishing Blog Post, then Run workflow**: leave `dry_run = true` to preview in the log,
  then run with `dry_run = false` to publish the first post.

## Run locally

```
node blog-automation/generate-post.js --dry-run --slot seasonal
node blog-automation/site.js    # rebuild index/feed/sitemap only
```

Change the blog's address in `config.json` (`siteUrl`) if it moves to `blog.nickslures.com`.
