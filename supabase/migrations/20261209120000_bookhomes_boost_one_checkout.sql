-- BookHomes Boost (AGENT 2, 9 Dec 2026): at most one open checkout row per listing for Boost packages, so two tabs
-- racing boost_checkout can never both open a payable Stripe page (the second insert gets 23505 and a 409).
-- Additive: a partial unique index only. Paid, expired and legacy SEO Boost rows are not covered.
create unique index if not exists seo_orders_one_boost_checkout
  on bookhomes.seo_orders (listing_id)
  where status = 'checkout' and package in ('boost30', 'boost90');
