# LLM module

This module is the app's LLM interface. `GeminiService` is the only provider today, but treat the module as generic: keep cross-cutting concerns (throttling, contracts, route naming) provider-agnostic and add future providers behind the same service boundary.
