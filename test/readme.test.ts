import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { OPERATIONS } from '../src/operations';
import { METHODS } from './methods';
import { compileSnippets, fencedBlocks } from './snippets';

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const snippets = fencedBlocks(readme, 'ts');

describe('README', () => {
  it('has TypeScript snippets', () => {
    expect(snippets.length).toBeGreaterThanOrEqual(4);
  });

  it('every ts snippet compiles against the package source', () => {
    const files = new Map(snippets.map((code, i) => [`readme-snippet-${i}`, code]));
    expect(compileSnippets(files)).toEqual([]);
  }, 60_000);

  it('lists exactly the calls the API takes an Idempotency-Key on', () => {
    const start = readme.indexOf('the calls the API takes an `Idempotency-Key` on:');
    const end = readme.indexOf('The client sends a key with each', start);
    expect(start).toBeGreaterThan(0);
    const listed = [...readme.slice(start, end).matchAll(/`([a-zA-Z.]+)`/g)]
      .map((m) => m[1])
      .filter((name) => name !== 'Idempotency-Key');
    // Methods that send a keyed operation the method map names under another method
    // (an upload is the same operation as its JSON set).
    const aliases: Record<string, string> = { 'buildVariables.upload': 'create_build_env_var' };
    const keyed = Object.values(OPERATIONS)
      .filter((op) => op.idempotencyKey)
      .map((op) => METHODS[op.id]![0]);
    expect([...listed].sort()).toEqual([...keyed, ...Object.keys(aliases)].sort());
    for (const [method, id] of Object.entries(aliases)) {
      expect(OPERATIONS[id as keyof typeof OPERATIONS].idempotencyKey, method).toBe(true);
    }
  });
});
