# Letter explanation provider (Mistral, EU)

Code: `lib/letters/explainer-ai.ts`, route `app/api/documents/explain/route.ts`.

**Status boundary:** this is an operator checklist and provider-behavior note, not a live
read-back of Fly secrets, Mistral account terms, Zero Data Retention approval, or production
traffic. Verify those independently before enabling external processing of personal letters.

## Which provider runs
| Config | Provider |
|---|---|
| `MISTRAL_API_KEY` set | Mistral, `https://api.eu.mistral.ai/v1/chat/completions`, model `mistral-small-latest` |
| only `GROQ_API_KEY` set | Groq (previous behaviour) |
| none | `AI_PROVIDER_NOT_CONFIGURED`, the screen shows its fallback |

There is **no automatic failover** from Mistral to Groq: a letter is personal data, so it is
never re-sent to a second provider. If Mistral fails, the user sees the fallback and can retry.
To go Mistral-only, do not set `GROQ_API_KEY` on the host.

The provider that explained a letter is stored with the result (`mistral:mistral-small-latest`).

## Production activation checklist (verify at activation time)

Before enabling Mistral for real customer letters, the owner must verify the current
Mistral account terms and the exact product endpoint:

1. Create a dedicated API key in the Mistral account and keep it only in Fly secrets.
2. Review and retain the current Data Processing Addendum and applicable transfer terms.
3. Confirm in the Mistral account that Zero Data Retention is enabled for the exact
   `/v1/chat/completions` endpoint used by this code. Do not infer this from a support
   request or a different API product.
4. Only after the current privacy/security requirements are satisfied, configure
   `MISTRAL_API_KEY` in Fly for app `vzgplatform`.
5. Ensure the privacy notice accurately identifies the provider and processing purpose
   before enabling real-document traffic. This technical note does not authorize or modify
   legal text.

This checklist is a safeguard, not a read-back: it does not assert that a key, DPA, ZDR
setting, or production secret is currently configured.

## Revalidation notes

- Confirm the exact processing region and default retention from current Mistral documentation
  and account terms; do not infer a country from the API hostname alone.
- Confirm that ZDR applies to the exact endpoint/model configuration in use.
- Recheck current model availability and pricing in the provider's pricing page before making
  cost claims. No fixed price, multiplier, or per-letter cost is asserted here.
- Test output quality with approved synthetic documents before customer traffic. Do not use
  real personal documents as a QA fixture without the required lawful basis and safeguards.
