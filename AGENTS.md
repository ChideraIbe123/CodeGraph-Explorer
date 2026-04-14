# CodeGraph Explorer Agent Notes

- Vanilla TypeScript only, no framework runtime.
- Keep public interactions smooth and cinematic.
- Prefer typed module boundaries over monolithic files.
- Favor graceful degradation over hard failure:
  - no WebGPU -> fallback visuals
  - no grammar WASM -> heuristic parsing
  - no OpenAI key -> local explanations
  - GitHub rate limits -> clear retry guidance
