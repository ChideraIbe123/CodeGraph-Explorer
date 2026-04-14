# CodeGraph Explorer Spec

This repository implements the CodeGraph Explorer concept described for the OpenAI Codex Creator Challenge:

- WebGPU-accelerated 3D graph visualization
- In-browser parsing via Tree-sitter
- GitHub URL and ZIP ingestion
- AI-assisted node explanations and natural-language graph traversal
- Static deployment target for Vercel

The current implementation focuses on:

1. A polished, cinematic competition demo flow.
2. A strict TypeScript architecture matching the planned module layout.
3. Working fallbacks so the app stays usable even when WebGPU, Tree-sitter grammars, or API keys are unavailable.

See the source tree for the detailed module breakdown.
