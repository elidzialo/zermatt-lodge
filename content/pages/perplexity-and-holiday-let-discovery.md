---
title: "Perplexity and Holiday Let Discovery"
meta_description: "How Perplexity finds and cites holiday lets: PerplexityBot and Perplexity-User explained, robots.txt settings, and practical steps for hosts with their own website."
slug: perplexity-and-holiday-let-discovery
h1: "Perplexity and Holiday Let Discovery"
primary_keyword: "perplexity holiday let"
secondary_keywords:
  - "perplexitybot robots.txt"
  - "perplexity accommodation search"
  - "appear in perplexity answers"
quick_answer: "Perplexity answers questions with cited sources. Its crawler PerplexityBot surfaces and links websites in Perplexity's results, and Perplexity says it is not used to train AI foundation models. If you have your own holiday let website and want to appear, allow PerplexityBot in robots.txt and make sure your pages state your facts clearly."
last_updated: 2026-11-29
related:
  - ai-search-for-holiday-lets-explained
  - how-to-get-airbnb-recommended-by-chatgpt-2026
  - llms-txt-for-small-accommodation-websites
faqs:
  - q: "Does Perplexity train on my website?"
    a: "Perplexity says PerplexityBot is not used to crawl content for AI foundation models, and that Perplexity-User is not used for web crawling or to collect training content."
  - q: "How long does a robots.txt change take?"
    a: "Perplexity says changes can take up to 24 hours to be reflected."
  - q: "Can I block Perplexity-User?"
    a: "Perplexity says Perplexity-User generally ignores robots.txt because a user asked for the page. If you want to stop it, you need controls at your server or hosting level."
sources:
  - https://docs.perplexity.ai/guides/bots
---

Perplexity is an AI answer engine: you ask a question and it replies with a written answer and numbered sources. For travel questions, those sources can include holiday let websites, listing pages, local guides and reviews.

## Perplexity's two crawlers

Perplexity's documentation describes two user agents:

- **PerplexityBot** is designed to surface and link websites in search results on Perplexity. Perplexity says it is not used to crawl content for AI foundation models, and advises allowing it in robots.txt if you want your site to appear. Changes can take up to 24 hours.
- **Perplexity-User** supports user actions: when someone asks a question, it may visit a page to help answer and link to it. Perplexity says it generally ignores robots.txt, because a user asked for it, and that it is not used for crawling or training.

## What hosts with their own website should do

1. **Check robots.txt.** Make sure PerplexityBot is not blocked.
2. **Make each home's page readable.** Text on the page, not only in images, and nothing hidden behind a login.
3. **Put the facts first.** Guests, beds, parking, check-in, accessibility, distances. See [writing listing descriptions AI assistants understand](/guides/writing-listing-descriptions-ai-assistants-understand).
4. **Write a little about the area from first-hand knowledge.** Real walking times, where to park, what is open in winter.
5. **Test it.** Ask Perplexity the questions your guests ask and look at which sources it cites.

## If you only list on platforms

You cannot change a platform's robots rules. You can make your listing text clear and complete, keep details the same everywhere, and consider a simple page you own.

## Where BookHomes AI fits

[BookHomes AI](/ai) includes Perplexity in its weekly check of guest-style questions, where it can be checked, and shows you what it saw. It does not guarantee that Perplexity will cite your home.
