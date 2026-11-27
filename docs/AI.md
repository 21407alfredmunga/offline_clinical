# Local AI and retrieval

Status: proposed integration. Official documentation was reviewed during planning on 27 November 2026; no runtime or clinical evaluation has been performed in this repository.

## Separate responsibilities

| Component | Responsibility | Boundary |
| --- | --- | --- |
| `google/medgemma-1.5-4b-it` | Short grounded medical-text drafts | No dosing, triage or test-selection authority |
| `Qwen/Qwen3-Embedding-0.6B` | Passage/query vectors | Does not route intents or execute tools |
| `Qwen/Qwen3-1.7B` | Bounded intent proposal in non-thinking mode | Does not authorize actions or act as a clinical expert |
| Local LangGraph | Typed workflow, budgets, checkpoints and tool policy | Not a replacement for application authorization or audit |

Google documents MedGemma 1.5 as a 4B multimodal instruction-tuned model and notes that multi-turn applications are not optimized/evaluated. The MVP uses fresh text-only requests. [Google model card](https://developers.google.com/health-ai-developer-foundations/medgemma/model-card).

The official MedGemma repository documents Transformers execution. Qwen3 requires a compatible Transformers version (the card warns against versions below 4.51.0), and documents non-thinking/tool-use support. The official embedding GGUF card documents Q8_0, up to 1,024 dimensions and llama.cpp last-token pooling. These facts do not establish performance on the clinic device. [MedGemma runtime](https://huggingface.co/google/medgemma-1.5-4b-it), [Qwen router](https://huggingface.co/Qwen/Qwen3-1.7B), [Qwen embeddings](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B-GGUF).

## Week-one compatibility gate

Benchmark pinned llama.cpp artifacts against the reference runtime. Verify tokenizer/chat template, text-only execution, schema-constrained routing, embedding dimensions/pooling/normalization and quantization drift. Record model revision, runtime commit, conversion tool, checksum, license, prompt version and evaluation report. Q4 for generation is a candidate, not an approved artifact. Qwen Q8_0 embeddings are a candidate supported by the published card.

Verify model access and redistribution terms before bundling weights. Do not commit weights or automatically send requests to a cloud service. If compatibility fails, preserve rules and lexical retrieval while the blocker is resolved.

## Retrieval

- Ingest only approved documents using the [clinical-content process](CLINICAL_CONTENT.md).
- Start with 300–500-token passages, preserving tables/warnings and source metadata.
- Precompute normalized document vectors during pack creation; embed queries at the clinic.
- Combine SQLite FTS5 and cosine similarity through reciprocal-rank fusion after scope filters; start with five passages.
- Use the prescribed query instruction and consistent pooling/normalization. A model revision requires reindexing.
- A 10,000 × 1,024 float32 matrix occupies about 39 MiB before metadata; benchmark exact search before adding a vector database.

## Restricted graph

Explicit UI action or bounded intent → authorize encounter/version → read minimum necessary facts → retrieve evidence → generate optional draft → validate evidence/citation IDs → show draft → separate staff-confirmed amendment.

Initial route enum: `protocol_search`, `explain_evidence`, `summarize_encounter`, `show_tb_status`, `unsupported`. Allow at most one schema repair, then offer a menu/source search. Reject arbitrary tools, SQL, code, shell commands and URLs. The model cannot sign orders, release reports, send messages or mutate clinical records.

Recheck authorization and resource versions when resuming a checkpoint. Persist minimal run/context references, evidence IDs and review state; do not retain hidden reasoning or unrestricted prompts. Clear/expire context on patient switch and sign-out. Treat retrieved text as untrusted input. [LangGraph persistence](https://docs.langchain.com/oss/python/langgraph/persistence).

## Failure and evaluation

Missing/conflicting evidence produces abstention or source-only output. Timeout returns available passages. Citation existence does not prove entailment; clinician review and held-out evaluation remain required. Measure retrieval, route selection, unsupported claims, abstention, patient isolation, prohibited tools, quantization effects and latency separately. English is the initial scope; multilingual model capability is not proof of local-language clinical validity. See [testing gates](TESTING.md).
