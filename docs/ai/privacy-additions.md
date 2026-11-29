# BookHomes AI: draft privacy and terms additions (for solicitor sign-off)

DRAFT, 29 November 2026. Not live. Do not copy onto /privacy or the terms pages until Eli's solicitor has approved it.
Background and the technical detail are in `docs/ai/DATA.md`. Contact: cs@zugati.co.uk.

Points for the solicitor to confirm are marked **[Check]**.

## 1. Legitimate interests assessment (LIA)

Following the ICO's three-part test (purpose, necessity, balancing).

### 1.1 Purpose test: what is the interest?

- **Specific interest:** improving BookHomes AI's listing-optimisation recommendations (listing copy, guest Q&As, posts, the
  score and its top fixes) by learning from outcome data: which suggestions customers approve or edit, which listing changes they
  make, and whether AI assistants mention the listing more often in our weekly checks after those changes.
- **Who benefits:** every BookHomes AI customer gets better, more relevant suggestions; Book Homes (the business) builds a better
  product and its own evaluation sets and models.
- **Is it legitimate?** Improving a service the customer has chosen to use is a recognised commercial interest. It is lawful and
  not unethical, as long as the safeguards below apply.

### 1.2 Necessity test: is the processing needed?

- The recommendations can only learn "what works for short lets" from real outcomes. Synthetic or public data cannot show what
  hosts approve or what is followed by AI mentions.
- **Minimisation:** we keep only what the purpose needs: town or area (never the street address or postcode), property type,
  bedrooms, amenities and similar listing features, scrubbed listing text, the customer's decisions and outcome numbers. We do not
  keep names, emails, phone numbers, addresses, guest details, payment details, access codes, chat messages or the AI engines'
  answer text.
- **Pseudonymisation:** account and listing are replaced by salted hashes; the salt never leaves the database.
- **Less intrusive alternative considered:** opt-in consent. Owner decision: legitimate interests with notice and an easy opt-out,
  because the data is business listing information that hosts already publish, personal data is removed before storage, and the
  opt-out gives the same practical control. **[Check]** that the solicitor agrees with legitimate interests over consent here.

### 1.3 Balancing test: do the customer's interests override ours?

- **Nature of the data:** mainly business information about a holiday let that the host already publishes on Airbnb and similar
  sites. No special category data. Some hosts are sole traders, so listing text can contain personal data; the scrubber removes it.
- **Reasonable expectations:** customers are told at sign-up, in the app (banner for existing accounts) and in the privacy policy.
  Using product usage to improve the product is a common and expected practice for AI tools, and the notice makes it explicit.
- **Impact:** low. Records cannot identify the customer without the salt and our database; text is scrubbed; outputs are never
  shown to other customers in a way that identifies them (other customers' texts are only used as anonymised style examples).
- **Vulnerable people:** customers are businesses and adult hosts. Guest data is never collected.
- **Conclusion (draft):** with the safeguards below, our interest is not overridden. **[Check]**

### 1.4 Safeguards

1. Clear notice before any collection (no collection until the notice has been shown and recorded).
2. One-click opt-out in Settings at any time (right to object, Art 21). We stop collecting at once, blank the stored text
   immediately and delete the records within 30 days. No reason needed; it does not affect price or features.
3. Personal data removed before storage, with tests; a final check drops any text that still looks personal.
4. Pseudonymised identifiers; no user ids in the dataset; access limited to admins with 2-step verification.
5. Provenance tags; text written by our AI provider (Anthropic's Claude) is excluded from training exports by default.
6. Any external fine-tuning provider is used only under a data processing agreement and named in this policy before use.
7. Retention: kept while the customer's account is active and has not opted out; deleted within 30 days of opting out or
   account closure. **[Check]** a maximum retention period (suggestion: 3 years from collection).
8. Review this LIA every 12 months or when the processing changes.

## 2. Privacy policy wording (proposed new section)

### How we use BookHomes AI data to improve our service

If you use BookHomes AI, we use your listing details and results to train and improve BookHomes AI. This includes:

- your listing's features (such as the town or area, property type, number of bedrooms, amenities and who it suits) and your
  listing description;
- the drafts you approve, edit or delete, and the final wording you approve;
- the results of our AI visibility checks (for example how often AI assistants mentioned your listing) and your AI Visibility Score
  before and after changes.

Before we store this, we remove personal details: names, email addresses, phone numbers, street addresses and postcodes, guest
details, payment details and access codes. We replace your account and listing with coded identifiers.

We use this data to improve the suggestions BookHomes AI makes for all hosts, including as anonymised examples for our AI writer
and, in future, to train our own AI model. We may use a specialist AI provider to train a model on this data; if we do, they act on
our instructions under a data processing agreement and we will name them here. **[Check]** list of processors (Anthropic for the
AI writer today; any fine-tuning provider before use).

**Our legal basis** is our legitimate interests in improving our listing-optimisation recommendations from outcome data. We have
assessed this and put safeguards in place. You can ask us for a copy of our assessment at cs@zugati.co.uk.

**Your choice.** You can switch this off at any time in BookHomes AI, Settings, "Use my data to improve BookHomes AI". When you do,
we stop collecting your data straight away and remove what we hold from our training data (fully deleted within 30 days). This
does not affect your plan, price or features. You can also object by emailing cs@zugati.co.uk.

**How long we keep it.** While your account is active and you have not switched this off, and no longer than **[Check: period]**.

## 3. BookHomes AI terms wording (proposed new clause)

**Service improvement data.** You allow us to use information about your listings and how you use BookHomes AI (including drafts
you approve or edit, listing changes and AI check results), with personal details removed, to operate, improve and develop
BookHomes AI and related models, as described in our privacy policy. You can switch this off at any time in Settings. You confirm
that the listing information you give us is yours to share. This clause does not give us the right to publish your listing content
under your name or to share it with other customers in a way that identifies you. **[Check]** interaction with any existing
licence clause for listing content, and whether this survives the account ending for already-anonymised data.

## 4. Short notices used in the product (already in the code)

- Sign-up form and one-time banner: "We use your listing details and results, with personal details removed, to train and
  improve BookHomes AI. You can switch this off in Settings." Link: /privacy.
- Settings toggle: "Use my data to improve BookHomes AI" (on by default), with a short explanation and a link to /privacy.
- /ai FAQ and /ai/pricing: an honest line that data use is on by default and can be switched off.

**[Check]** whether the solicitor wants the sign-up notice to link to a specific privacy section anchor once the wording is live.
