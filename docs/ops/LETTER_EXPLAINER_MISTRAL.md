# Letter explanation provider (Mistral, EU)

Code: `lib/letters/explainer-ai.ts`, route `app/api/documents/explain/route.ts`.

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

## Before the first real letter (owner)
1. Create the key: console.mistral.ai, API Keys, New key. Use a paid (pay-as-you-go) account:
   Mistral's free mode may use inputs and outputs for training.
2. Accept the Data Processing Addendum in the account terms and keep a copy.
3. Request Zero Data Retention (Help Center, "Can I activate Zero Data Retention"). It is
   granted by Mistral on request and shows in Admin, Privacy once approved. It covers
   `/v1/chat/completions`, which is what this code uses.
4. Only then: `fly secrets set MISTRAL_API_KEY=... -a vzgplatform`.
5. Update the privacy page: the AI processor for letter explanation is Mistral AI (EU
   endpoint), not Groq. This code change does not edit legal texts.

## Not verified
- Mistral's exact data-centre country (docs say "EU and EFTA countries") and the default
  retention without ZDR.
- Output quality in Bulgarian on real letters: test with a few real photos before launch.
- Regional EU inference is billed at 1.1x the list price (Mistral Small 4: about $0.15 in /
  $0.60 out per million tokens, list). A letter costs a fraction of a cent.
