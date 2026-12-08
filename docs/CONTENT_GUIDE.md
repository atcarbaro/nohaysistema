# Content guide

Edit `src/content/campaign.ts` for Spanish documents, procedure descriptions, responses, campaign circulars, recurring citizens and household expenses. Match new rules with the evaluator and manual. Day indices are zero-based. Number new circulars uniquely. The highest number wins when multiple circulars alter the same regulation.

For a new procedure, define its required papers, then add a clean case before a defective one. All defects should be visible on the papers or checkable against the manual. Check observation text and return behavior after changing a template. Avoid changing document or citizen identifiers without evaluating compatibility with saved campaigns.

Phaser selects office illustrations and character atlas frames from `src/assets`. Vite emits hashed asset URLs for the offline cache. The stamp and counter tones use Web Audio. See [Art direction](ART_DIRECTION.md) and [Asset notices](ASSET_LICENSES.md).
