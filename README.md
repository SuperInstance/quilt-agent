# quilt-agent

> AI agents where every capability is a cell.

The agent is a sheet. Its memory is a set of value cells. Its tools
are API cells. Its reasoning is a chain of program cells. Its goals
are listener cells. Its conversation history is a value cell that
grows. Its prompt is a formula that depends on the conversation.

## The thesis

The dominant agent framework in 5 years won't be a Python library. It
will be a sheet.

A modern agent needs:

- A **memory** of past interactions.
- A set of **tools** to call.
- A **reasoning loop** to plan and act.
- A **personality / system prompt** that defines behavior.
- A way to **share state** with other agents.
- A way to **observe the world** (sensors, web, files, code).
- A way to **act on the world** (tools, actuators, code).

Quilt cells map to these perfectly:

- `memory.facts` (value) → facts the agent knows
- `memory.recent` (value) → recent conversation
- `tool.search` (api) → a web search
- `tool.code` (program) → a code execution sandbox
- `reasoning.next_step` (program) → the LLM call that picks the next step
- `goal.task` (value) → what the user asked
- `goal.done` (listener) → fires when the task is complete
- `world.temperature` (sensor) → current weather
- `act.send_email` (api) → outbound action

Multiple agents share cells. A "research agent" writes to a `findings`
cell; a "writing agent" reads from it. The graph IS the team.

## The agent as a sheet

```yaml
id: research-agent
title: "Research agent"
description: "Reads a topic, searches the web, summarizes, returns a report."
cells:
  - id: input.topic
    kind: value
    value: "What is Quilt?"

  - id: memory.recent
    kind: value
    value: []

  - id: memory.findings
    kind: value
    value: ""

  - id: tool.search
    kind: api
    endpoint: "https://api.search.example/query"
    method: POST

  - id: reasoning.prompt
    kind: formula
    expr: |
      "You are a research agent. The user asked: " + input.topic +
      ". Here is what you have found so far: " + memory.findings +
      ". What is the next search query? Return JSON: {query: string}"

  - id: reasoning.next_query
    kind: program
    code: |
      const r = await runtime.call('tool.search', { query: reasoning.prompt.data });
      return r.data?.query || 'no result';

  - id: reasoning.summarize
    kind: program
    code: |
      const findings = runtime.get('memory.findings').data || '';
      const topic = runtime.get('input.topic').data;
      const llm = await runtime.call('tool.llm', {
        prompt: 'Summarize these findings about ' + topic + ': ' + findings
      });
      return llm.data?.text || '';

  - id: output.report
    kind: program
    code: "return runtime.get('reasoning.summarize').data;"

  - id: goal.done
    kind: listener
    watch: output.report
    condition: "output.report !== null"
    action: "console.log('Agent finished:', output.report);"
```

That's a working agent. Add cells for more tools, more memory, more
reasoning steps. The graph grows. The agent gets smarter.

## What's in this repo (sketch)

A Python implementation that demonstrates the pattern. The full
implementation would be a YAML parser + a small agent runtime that
plugs into any LLM API.

```bash
# Run the example
python3 -m quilt_agent examples/research-agent.yaml
```

## Status

Design sketch. The shapes are clear. The implementation is the easy
part — it's a Quilt runtime with an LLM call as a program cell.

## Why this matters

The cell model is the right abstraction for agents because:

- **Memory is a value cell.** No special memory framework needed. The
  history is automatic.
- **Tools are API cells.** No special tool framework needed. The
  declaration is the tool schema.
- **Reasoning is a program cell.** The prompt is a formula. The
  response is a value.
- **Composition is graph composition.** Multiple agents share cells.
  The graph is the team.
- **Debugging is cell inspection.** Click a cell, see its value,
  see its history, see its dependencies. The agent is debuggable in
  the same way a spreadsheet is debuggable.

The current generation of agent frameworks (LangChain, AutoGen, etc.)
re-invent the cell model badly. Quilt doesn't need to reinvent it —
it already exists.

## Related

- [Quilt (TypeScript)](https://github.com/SuperInstance/quilt) — the
  canonical runtime, in the browser.
- [Quilt (Rust)](https://github.com/SuperInstance/quilt-rust) — the
  desktop runtime.
- [Quilt Live](https://github.com/SuperInstance/quilt-live) — the
  single-file browser runtime.
- [Quilt 5-year roadmap](../../quilt-roadmap-2026.md) — the bigger
  picture.

## License

MIT.
