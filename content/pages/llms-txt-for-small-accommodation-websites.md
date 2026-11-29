---
title: "llms.txt for Small Accommodation Websites: Worth It?"
meta_description: "What llms.txt is, who proposed it, what Google says about it, and whether a small holiday let or B&B website should add one. A short, honest guide with an example."
slug: llms-txt-for-small-accommodation-websites
h1: "llms.txt for Small Accommodation Websites"
primary_keyword: "llms.txt holiday let website"
secondary_keywords:
  - "what is llms.txt"
  - "llms.txt small business"
  - "llms.txt accommodation"
quick_answer: "llms.txt is a proposed Markdown file at the root of a website that gives AI tools a short summary and a list of key pages. It is a proposal, not a standard, and Google says Google Search ignores such files for its AI features. It is cheap to add, so a small accommodation site can have one, but do it after the basics: crawlable pages with clear facts."
last_updated: 2026-11-29
related:
  - structured-data-for-holiday-rentals-vacationrental-schema
  - how-to-get-airbnb-recommended-by-chatgpt-2026
  - ai-search-for-holiday-lets-explained
faqs:
  - q: "Does llms.txt help me appear in Google's AI Overviews?"
    a: "No. Google's guide to its generative AI features says you do not need new machine-readable files, AI text files or Markdown to appear in Google Search, and that Google Search ignores them."
  - q: "Is there any harm in adding one?"
    a: "Not much, as long as it is accurate and kept up to date. An out-of-date file that gives old prices or rules could mislead. Keep prices out of it, or point to the live booking page."
  - q: "Where does the file go?"
    a: "The proposal puts it at the site root, for example yourdomain/llms.txt. It can also sit in a subfolder to cover the pages under that path."
sources:
  - https://llmstxt.org/
  - https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
---

You may have seen advice to add an "llms.txt" file so AI tools understand your site. Here is what it is and whether it is worth your time.

## What it is

llms.txt was proposed by Jeremy Howard in September 2024 and published at llmstxt.org, which calls itself a proposal open for community input. The file is plain Markdown:

- An H1 with the site or project name (the only required part)
- A blockquote with a short summary
- Optional notes, then H2 sections with lists of links, each with a short description

It usually sits at the site root, like robots.txt.

## What Google says

Google's guide to optimising for its generative AI features (updated 10 July 2026) says you do not need to create new machine-readable files, AI text files, markup or Markdown to appear in Google Search, and that Google Search ignores them. Other AI companies have said less in public about whether they read the file.

## Should a small accommodation site add one?

It is a small job, so it is reasonable to add one, but only after the things that matter more:

1. Your pages can be crawled and read without logging in.
2. Each home has a clear page with the facts guests ask about.
3. Your robots.txt allows the search crawlers you want.

## An example

This is an example for a made-up holiday let website:

```
# Example Cottages

> Two self-catering holiday cottages for up to 6 guests each, with parking, booked direct with the owner.

## Homes

- [The Barn](https://example.com/the-barn): 3 bedrooms, sleeps 6, parking for 2 cars, dog friendly
- [The Mill](https://example.com/the-mill): 2 bedrooms, sleeps 4, step-free ground floor

## Booking

- [Book and live prices](https://example.com/book): availability and prices are only shown here
```

Keep prices and availability out of the file, or point to the live booking page, so nothing goes stale.

## Where BookHomes AI fits

[BookHomes AI](/ai) focuses on the basics first: clear facts, answers to guest questions and a crawlable public page for each home. Book Homes itself publishes an llms.txt file, and we treat it as a nice extra, not a ranking tool.
