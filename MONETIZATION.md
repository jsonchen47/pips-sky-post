# Getting paid for Pip’s Sky Post

**Support Pip** in Settings opens your public [Ko-fi page](https://ko-fi.com/jaysun47). The link was checked in Chrome before publishing. It offers optional support; there are no paid game unlocks, boosts or rockets. Payment credentials and bank information stay with Ko-fi and its payment providers.

The add-on link is connected. Payout onboarding is completed in your own Ko-fi Payment settings; opening the public page does not verify your payment account’s status.

## Ko-fi or Patreon?

| | Ko-fi | Patreon |
| --- | --- | --- |
| First use for Pip | Occasional tips and small shop purchases | A recurring supporter membership and regular content |
| Memberships | Available | Core offering |
| One-time sales | Shop | Available |
| Platform fees for a new page | Free-plan one-off tips can be 0%; memberships/shop generally 5%, with Contributor settings affecting tips | Standard 10% for new creators |

Processing fees and applicable charges are additional. Fees were checked December 11, 2026; see [Ko-fi pricing](https://ko-fi.com/pricing), [Ko-fi fee details](https://help.ko-fi.com/hc/en-us/articles/360002506494-Does-Ko-fi-take-a-fee), [Patreon creator fees](https://support.patreon.com/hc/en-gb/articles/11111747095181-Creator-fees-overview) and [Patreon one-time sales](https://support.patreon.com/hc/en-us/articles/16303719836813-Selling-one-time-purchases-on-Patreon).

For the first small payments, start with optional tips. Choose Patreon if you want to maintain a regular schedule of new worlds, art or other supporter perks. Either platform works with the prepared integration. A shop should offer something made and ready to deliver; the current free content is not an exclusive paid bundle.

## Connect your payout method

**Ko-fi:** create your page, open Payment settings, and connect PayPal, Stripe, or both. Finish the provider’s own onboarding. Copy your public creator or shop URL. [Official setup guide](https://help.ko-fi.com/hc/en-us/articles/360014098514-Getting-started-on-Ko-fi)

**Patreon:** create your creator page, then use Creator settings → Billing and payouts → Add payout method. Complete the available payout setup for your country. Copy the public creator or product URL. [Official payout guide](https://support.patreon.com/hc/en-us/articles/115004029783-Adding-your-payout-details)

You complete account agreements, payout and identity information directly on the provider’s site. There is no financial account connection inside Anki.

## Configured button and future links

The release configures only your tip link in `pips_sky_post/web/content/sky-post.json`:

```json
"creator_links": [
  {"id": "tip", "url": "https://ko-fi.com/jaysun47"}
]
```

Include only the entries you actually offer. Supported destinations include Ko-fi, Patreon, Gumroad, Stripe Payment Links and PayPal. The Settings support section stays hidden until valid HTTPS links are supplied. Buttons open the verified destination in the user’s browser after a click; no page is fetched or embedded during studying. The native bridge accepts a fixed link ID, never an arbitrary client-supplied URL.

Rebuild and publish the add-on after checking the destination belongs to you and shows the intended offer. Existing installations receive the buttons through a normal add-on update. Additional `membership` or `shop` entries should link only to offers that are ready. There are no membership or shop entries in this release.

## First offer and later content

A small optional tip is the simplest launch. Suggested page copy: “Enjoying Pip’s Sky Post? Optional support helps fund new artwork, music and routes. The core add-on remains free.”

A later store can sell clearly described cosmetic or story packs once those assets and delivery are ready. Surprise rewards earned through studying can provide a collection mechanic. Paid random pulls or failure-time rescue purchases would add pressure to a study activity; they are not part of this release.

These are external support/store links, not a purchase verification or entitlement system. Buying through a link does not currently grant game items. Automated paid unlocks would need receipt verification, a delivery/entitlement design and appropriate refunds/support before sale. Review the project’s existing [licensing inventory](LICENSING.md) for paid distribution; previously free MIT content remains available under that license.
