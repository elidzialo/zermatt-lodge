---
slug: google-search-console-holiday-let-website
title: "Google Search Console for a Holiday Let Website: A Host's Setup Guide"
seo_title: "Google Search Console for Holiday Let Websites: Setup Guide"
h1: "Google Search Console for your holiday let website: a plain setup guide"
meta_description: "How UK hosts with their own holiday let website can set up Google Search Console: choosing a property, verifying it, submitting a sitemap, inspecting pages and reading the search and AI performance reports."
category: ai
keyword: "google search console for holiday let website"
date: 2026-12-23
last_updated: 2026-12-23
quick_answer: "Google Search Console is a free Google tool that shows how your own website appears in Google Search. For a holiday let website, add a Domain property and verify it with a DNS record (or a URL-prefix property verified with an HTML tag or file), submit your sitemap in the Sitemaps report, use URL Inspection to check your key pages can be indexed, and look at the Performance report about once a month. Since August 2026 there is also a report for clicks and impressions from AI Overviews and AI Mode. None of it guarantees rankings or bookings; it tells you what Google sees."
related:
  - bing-copilot-holiday-let-visibility
  - get-holiday-let-on-google-vacation-rentals
  - ai-photo-editing-holiday-let-listing-rules
sources:
  - title: "Search Console Help: Add a website property to Search Console"
    url: "https://support.google.com/webmasters/answer/34592?hl=en"
  - title: "Search Console Help: Verify your site ownership"
    url: "https://support.google.com/webmasters/answer/9008080"
  - title: "Google Search Central: Get started with Search Console"
    url: "https://developers.google.com/search/docs/monitor-debug/search-console-start"
  - title: "Google Search Central: Build and submit a sitemap"
    url: "https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap"
  - title: "Search Console Help: URL Inspection tool"
    url: "https://support.google.com/webmasters/answer/9012289?hl=en"
  - title: "Search Console Help: Generative AI performance report (Search)"
    url: "https://support.google.com/webmasters/answer/16984139?hl=en"
  - title: "Search Console Help: Performance report troubleshooting"
    url: "https://support.google.com/webmasters/answer/17010575"
faqs:
  - q: "Is Google Search Console free?"
    a: "Yes. Search Console is a free tool from Google. You need a Google account and a website you can prove you control."
  - q: "Can I use Search Console for my Airbnb or Booking.com listing?"
    a: "No. You can only add a website you can verify, which means editing its DNS records or its pages. Listing pages on booking sites belong to those sites. Search Console is for your own direct booking website or blog."
  - q: "Should I choose a Domain or a URL-prefix property?"
    a: "Google says a Domain property covers all subdomains and both http and https, but it can only be verified with a DNS record. A URL-prefix property covers one exact address and offers more ways to verify, such as an HTML tag or file. If you can edit your DNS, a Domain property is the simpler long-term choice."
  - q: "Does submitting a sitemap or requesting indexing get my site on Google?"
    a: "Not on its own. Google describes a sitemap as a hint, and says submitting a request through URL Inspection does not guarantee that a page will appear in its index. They help Google find your pages; the content still has to be worth showing."
  - q: "Can Search Console show if my home appears in AI Overviews?"
    a: "Partly. Since 31 August 2026 Google has rolled out a generative AI performance report to all properties. It shows clicks, impressions and click-through rate from AI Overviews and AI Mode, by page, country, date and device. If your site has had too few impressions in those features, the report may not appear."
---

If you run your own holiday let website, Google Search Console is the one free tool worth setting up first. It does not make you rank. What it does is show you what Google sees: which pages it has found, which it has indexed, which searches show your site and how often people click.

This guide is for hosts with a direct booking site or a small website for one or a few homes. It assumes no technical background. If you only list on booking sites, skip to the end, because Search Console is not for you yet.

## What Search Console is, and what it is not

Search Console is a free Google service for website owners. Google's getting started page says the Search performance report "shows how much traffic you're getting from Google Search, including breakdowns by queries, pages, and countries".

It is not a booking tool, an advert or a ranking switch. It cannot be used for your Airbnb, Booking.com or Vrbo listing pages, because you cannot prove you own those sites. And it covers Google only. For Bing and Microsoft Copilot there is a separate tool, covered in our post on [Bing, Copilot and holiday homes](/blog/bing-copilot-holiday-let-visibility).

Google also says you do not need to sign in every day. It suggests checking around once a month, which suits a busy host well.

## Step 1: add your website as a property

Sign in at Search Console with a Google account you will keep. A business account is better than a personal one you might lose. Then add a property. Google offers two kinds.

### Domain property

A Domain property covers your whole domain. Google's help page says it "includes all subdomains (m, www, and so on) and multiple protocols (http, https, ftp)". You type only the domain, such as yourcottage.co.uk, without https or www.

The catch: Google says a Domain property can only be verified with a DNS record. You add a short text record at the company where you bought the domain.

### URL-prefix property

A URL-prefix property covers one exact address, such as https://www.yourcottage.co.uk/. Google's example shows that http://example.com/ does not match https://example.com/dresses/1234, so the prefix must match exactly.

The benefit is more ways to verify: an HTML file, an HTML tag in your page header, your Google Analytics code or your Google Tag Manager container.

### Which to pick

If you or your web designer can edit the domain's DNS, choose a Domain property. It keeps everything in one place if your site moves between www and non-www, or adds a booking subdomain. If you use a website builder and cannot reach the DNS, a URL-prefix property with an HTML tag is fine.

## Step 2: verify ownership, and stay verified

Follow the on-screen steps for your chosen method, then press Verify. DNS changes can take a while to spread, so if it fails at first, try again later.

Two points from Google's verification help matter for hosts:

- **Keep the record or tag in place.** Google says verification "lasts as long as Search Console can confirm the presence and validity of your verification token", and tells you not to remove the DNS record after verifying. If a redesign deletes the tag, you may lose access after a grace period.
- **Add a second owner.** Google allows several people to verify the same property. If you work with a web designer, give them their own access rather than sharing your login, and keep yourself as an owner.

Google also notes that data collection starts as soon as anyone adds the property, even before verification, so set it up early.

## Step 3: submit your sitemap

A sitemap is a file listing the pages on your site. Most website builders create one for you, often at /sitemap.xml. Open that address in a browser to check.

In Search Console, go to the Sitemaps report and enter the sitemap address. Google's sitemap guide also lets you add a line such as "Sitemap: https://www.yourcottage.co.uk/sitemap.xml" to your robots.txt file.

Keep expectations realistic. Google calls a sitemap "merely a hint" and says pages can be found without it. It also says it ignores the priority and changefreq values some tools add, but uses the last modified date when it is consistently accurate. So if your site updates that date every day whether or not anything changed, that signal is wasted.

## Step 4: check your key pages with URL Inspection

Paste the address of an important page into the search bar at the top of Search Console. Start with your home page, each property page and your booking page.

The URL Inspection tool shows Google's indexed version of the page and lets you run a live test. Look for:

- **Whether the page is on Google.** If not, the tool usually gives a reason, such as a noindex tag or a page blocked by robots.txt.
- **The canonical Google chose.** If you have two versions of the same page, Google picks one.
- **How the page renders.** Booking widgets and photo galleries built with heavy scripts sometimes hide text from Google.

After you fix something, you can press Request indexing. Google says indexing "typically takes only a day or so, but can take much longer", that there is a daily limit on requests, and that a request "does not guarantee that the page will appear in the Google Index". Ask once per page and move on.

## Step 5: read the Performance report

Once data arrives (Google says it is usually available in two to three days), open the Performance report. It shows four numbers for your site: clicks, impressions, click-through rate and average position.

For a holiday let site, the useful questions are simple:

- **Which searches show my site?** You may find guests searching for "dog friendly cottage with parking" or a nearby event, which tells you what to write about.
- **Which pages get impressions but few clicks?** A clearer page title or description might help, as long as it stays accurate.
- **Is my home page showing for my own business name?** If not, check URL Inspection for indexing problems first.

Small sites see small numbers, and a single night's booking can come from one click. Look at trends over months, not days.

### The generative AI report

Google has added a separate performance report for its AI features. Its help page says that as of 31 August 2026 it has rolled out to all properties worldwide. It shows clicks, impressions and click-through rate from AI Overviews and AI Mode, broken down by page, country, date and device. It does not include the Gemini app.

If you cannot see it, Google says that usually means your site has not had enough impressions in those features yet. For what Google says helps pages appear there, read our guide to [Google AI Overviews and short lets](/guides/google-ai-overviews-and-short-lets).

## Common problems on holiday let sites

- **Every property on one page.** Give each home its own page with its own facts, so Google can show the right one for the right search.
- **Booking engine pages indexed instead of your content.** Search results full of date pickers are not helpful. Check which pages appear in the Performance report.
- **Facts that do not match your listings.** Keep bedrooms, sleeps, parking and pets the same everywhere. Our guide to [structured data for holiday rentals](/guides/structured-data-for-holiday-rentals-vacationrental-schema) explains how to describe a home so machines read it correctly.

If you are building a direct booking site for the first time, start with our guide to [direct bookings for UK holiday lets](/guides/direct-bookings-holiday-let-uk).

## No website yet? Get a page you can point to

Plenty of hosts do not want to run a website, and that is fine. BookHomes gives your home a public listing page alongside your Airbnb, Booking.com or Vrbo listings. It is free to list; you pay commission only when you get a booking, 15% as standard or 3% for kosher homes, with Stripe's card fee coming out of the host's share. You can import an Airbnb listing in one click and sync calendars.

If you want help being found, [BookHomes AI](/ai) checks your listing for the facts guests ask about and can write regular posts about your home and area, with Boost 30 at £90 for 30 posts. We cannot promise rankings or bookings, and nobody honestly can.

[List your home on BookHomes](/become-a-host) and get a clear, indexable page for your home. Questions? Email cs@zugati.co.uk.
