# Prompted text AI first: no RAG, no fine-tuning, no voice at launch

Companion Chat uses a hosted LLM API whose context is a Therapist-approved system prompt (what it may and may not say, when to give helplines), a short summary of the Patient Record, and recent messages, so there is no vector database and no fine-tuned model. Crisis detection does not trust the chat model: every message is first checked by a Therapist-approved keyword list (English, Hindi, Hinglish) and a separate risk-classification call, and either one triggers the Crisis Response. Voice AI is deferred until paying Members ask for it, because it costs roughly 10–30× more per hour than text and would make the 40-hour Membership allowance unprofitable.

## Consequences

Add retrieval only when Therapist-approved material outgrows the prompt (roughly 50+ pages); add voice behind the existing STT adapter.
