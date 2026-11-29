---
title: "Structured Data for Holiday Rentals (VacationRental Schema)"
meta_description: "VacationRental schema for UK holiday lets explained: what Google's vacation rental structured data needs, who is eligible for the rich results, and what a small host should do instead."
slug: structured-data-for-holiday-rentals-vacationrental-schema
h1: "Structured Data for Holiday Rentals: VacationRental Schema"
primary_keyword: "vacationrental schema"
secondary_keywords:
  - "holiday rental structured data"
  - "schema markup holiday let"
  - "vacation rental json-ld"
quick_answer: "VacationRental is a schema.org type for holiday rentals, and Google documents it for vacation rental rich results. Those rich results are limited: Google says the instructions are for sites already connected with a Google Technical Account Manager and with Hotel Center access. A small host can still use accurate structured data that matches the page, but should not expect a special result from it."
last_updated: 2026-11-29
related:
  - google-ai-overviews-and-short-lets
  - llms-txt-for-small-accommodation-websites
  - ai-search-for-holiday-lets-explained
faqs:
  - q: "Will VacationRental schema get my home into Google's holiday rental results?"
    a: "Not on its own. Google says its vacation rental structured data feature is limited to sites that meet certain eligibility criteria and have connected with a Google Technical Account Manager. There is an interest form, but filling it in does not guarantee an invitation."
  - q: "Is structured data needed for AI search?"
    a: "Google says structured data is not required for its generative AI features and that there is no special schema.org markup to add. It still helps with rich results that you are eligible for, and it should match the visible page."
  - q: "Should I put my full address in the schema?"
    a: "Only if it is on the visible page. Many hosts only share the exact address after booking. Structured data should not say more than the page does."
sources:
  - https://developers.google.com/search/docs/appearance/structured-data/vacation-rental
  - https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
---

Structured data is a block of code (usually JSON-LD) that tells search engines and other machines the facts on a page in a fixed format: this is a holiday rental, it sleeps 6, it has 3 bedrooms.

## What Google's VacationRental documentation says

Google has a page on vacation rental structured data, last updated 8 September 2026. Two things stand out.

**Eligibility is limited.** Google says the instructions are intended for sites that have already connected with a Google Technical Account Manager, that the feature is limited to sites meeting certain eligibility criteria, and that Hotel Center access is needed. There is a form to express interest, which does not guarantee an invitation.

**The required properties are specific.** For a VacationRental, Google lists as required: `containsPlace` with one Accommodation and its `occupancy` (maximum guests), an `identifier` that does not depend on the listing content, `image` (Google says a listing must have at least 8 photos, including at least one of a bedroom, a bathroom and a common area), `latitude` and `longitude` to at least 5 decimal places, and `name`. If you include reviews, `review.datePublished` is required.

Recommended properties include `address`, `aggregateRating`, `checkinTime`, `checkoutTime`, `description` and `knowsLanguage`, and for the Accommodation: `additionalType` (EntirePlace, PrivateRoom or SharedRoom), `amenityFeature`, `bed`, `floorSize`, `numberOfBathroomsTotal`, `numberOfBedrooms` and `numberOfRooms`.

## What a small host should do

- **Use accurate structured data on a page you own**, describing what is visible on that page. Google's AI optimisation guide says structured data is not required for AI features, but still recommends it for rich results you are eligible for.
- **Never mark up what the page does not show.** No hidden reviews, no ratings copied from another site, no address that guests only get after booking.
- **Keep it in step with the page.** If the page says sleeps 6, the schema says 6.
- **Validate it.** Use Google's Rich Results Test or the Schema.org validator after every change.

## A simple example

This is an example for a made-up cottage, with no reviews and no street address:

```json
{
  "@context": "https://schema.org",
  "@type": "VacationRental",
  "name": "Example Cottage",
  "identifier": "example-cottage-001",
  "description": "Three-bedroom cottage for up to 6 guests with parking for 2 cars.",
  "checkinTime": "15:00",
  "checkoutTime": "10:00",
  "containsPlace": {
    "@type": "Accommodation",
    "additionalType": "EntirePlace",
    "occupancy": { "@type": "QuantitativeValue", "value": 6 },
    "numberOfBedrooms": 3,
    "numberOfBathroomsTotal": 2
  }
}
```

## Where BookHomes AI fits

The public profile page that [BookHomes AI](/ai) builds for your home includes structured data generated from the facts you approve, matched to what the page shows. It does not make your home eligible for Google's vacation rental rich results, which depend on Google's own partner programme.
