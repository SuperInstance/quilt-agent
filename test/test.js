// test/test.js — Tests for the quilt-agent example sheet.
//
// The agent is a YAML sheet: memory is value cells, tools are API cells,
// reasoning is program cells, goals are listener cells. These tests check
// that examples/research-agent.yaml really is that shape.
//
// Run with: node test/test.js

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const sheetPath = path.join(here, '..', 'examples', 'research-agent.yaml');
const source = fs.readFileSync(sheetPath, 'utf8');

/**
 * Parse the sheet header and the cell blocks. A cell starts at a "- id:" line
 * and runs until the next one; the raw text of the block is kept so that a
 * cell's fields can be checked.
 */
function parseSheet(text) {
  const sheet = { id: null, title: null, version: null, cells: [] };
  let current = null;
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\r$/, '');
    const header = line.match(/^(id|title|version):\s*(.+?)\s*$/);
    if (header) {
      sheet[header[1]] = header[2];
      continue;
    }
    const cellId = line.match(/^\s*-\s+id:\s*(\S+)\s*$/);
    if (cellId) {
      current = { id: cellId[1], text: '' };
      sheet.cells.push(current);
      continue;
    }
    if (current) current.text += line + '\n';
  }
  return sheet;
}

const sheet = parseSheet(source);
const byId = new Map(sheet.cells.map((c) => [c.id, c]));

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (e) {
    console.log(`  ✗ ${name}: ${e.message}`);
    failed++;
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

function cellText(id) {
  const cell = byId.get(id);
  assert(cell, `cell ${id} must exist`);
  return cell.text;
}

test('the sheet declares an id, a title and a version', () => {
  assert(sheet.id === 'research-agent', `sheet id was ${sheet.id}`);
  assert(sheet.title, 'the sheet must have a title');
  assert(sheet.version, 'the sheet must have a version');
});

test('every cell declares a kind', () => {
  for (const cell of sheet.cells) {
    assert(/^\s+kind:\s*\S+\s*$/m.test(cell.text), `cell ${cell.id} must declare a kind`);
  }
});

test('cell ids are unique', () => {
  const ids = sheet.cells.map((c) => c.id);
  assert(new Set(ids).size === ids.length, 'cell ids must be unique');
});

test('the agent has value, api, formula, program and listener cells', () => {
  const kinds = new Set(sheet.cells.map((c) => (/^\s+kind:\s*(\S+)\s*$/m.exec(c.text) || [])[1]));
  for (const kind of ['value', 'api', 'formula', 'program', 'listener']) {
    assert(kinds.has(kind), `the agent must have a ${kind} cell`);
  }
});

test('memory and input are value cells', () => {
  assert(/^\s+kind:\s*value\s*$/m.test(cellText('input.topic')));
  assert(/^\s+kind:\s*value\s*$/m.test(cellText('memory.recent')));
  assert(/^\s+kind:\s*value\s*$/m.test(cellText('memory.findings')));
});

test('the tools are api cells with an endpoint and a method', () => {
  for (const id of ['tool.search', 'tool.llm']) {
    const text = cellText(id);
    assert(/^\s+kind:\s*api\s*$/m.test(text), `${id} must be an api cell`);
    assert(/^\s+endpoint:\s*\S+\s*$/m.test(text), `${id} must declare an endpoint`);
    assert(/^\s+method:\s*POST\s*$/m.test(text), `${id} must declare a method`);
  }
});

test('the reasoning chain calls the tools and feeds the output cell', () => {
  assert(cellText('reasoning.prompt').includes('input.topic'), 'the prompt must read the topic');
  assert(cellText('reasoning.next_query').includes("runtime.call('tool.search'"), 'the search step must call tool.search');
  assert(cellText('reasoning.summarize').includes("runtime.call('tool.llm'"), 'the summarize step must call tool.llm');
  assert(cellText('output.report').includes("runtime.get('reasoning.summarize')"), 'the report must read the summary');
});

test('the goal listener watches the output cell', () => {
  const text = cellText('goal.done');
  assert(/^\s+watch:\s*output\.report\s*$/m.test(text), 'the goal must watch output.report');
  assert(/^\s+condition:\s*\S/m.test(text), 'the goal must declare a condition');
});

console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
