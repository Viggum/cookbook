import { describe, expect, it } from 'vitest';
import { emptyForm } from '../core/recipe.ts';
import { listDrafts, loadDraft, NEW_RECIPE, removeDraft, saveDraft, type Draft, type KeyValueStore } from './drafts.ts';

function memoryStore(failWrites = false): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      if (failWrites) throw new DOMException('full', 'QuotaExceededError');
      data.set(key, value);
    },
    removeItem: (key) => void data.delete(key),
    key: (i) => [...data.keys()][i] ?? null,
    get length() {
      return data.size;
    },
  };
}

const draft = (recipeId: string, savedAt: string, title = 'Keitto'): Draft => ({
  recipeId,
  form: { ...emptyForm(), title, tags: ['arki'] },
  baseUpdatedAt: recipeId === NEW_RECIPE ? null : '2026-12-19T10:00:00.123456+00:00',
  savedAt,
});

describe('drafts (VR-16)', () => {
  it('stores and restores a draft under a cookbook-prefixed key (TS-07)', () => {
    const store = memoryStore();
    expect(saveDraft(store, draft('r1', '2026-12-19T10:00:00Z'))).toBe(true);
    expect([...store.data.keys()]).toEqual(['cookbook:draft:r1']);
    expect(loadDraft(store, 'r1')).toEqual(draft('r1', '2026-12-19T10:00:00Z'));
    expect(loadDraft(store, 'r2')).toBeNull();
  });

  it('removes a draft', () => {
    const store = memoryStore();
    saveDraft(store, draft(NEW_RECIPE, '2026-12-19T10:00:00Z'));
    removeDraft(store, NEW_RECIPE);
    expect(loadDraft(store, NEW_RECIPE)).toBeNull();
  });

  it('lists drafts newest first and ignores other keys and broken values', () => {
    const store = memoryStore();
    saveDraft(store, draft('r1', '2026-12-19T10:00:00Z', 'Vanha'));
    saveDraft(store, draft(NEW_RECIPE, '2026-12-19T12:00:00Z', 'Uusi'));
    store.data.set('cookbook:auth', '{}');
    store.data.set('cookbook:draft:broken', '{not json');
    store.data.set('cookbook:draft:wrong', JSON.stringify({ recipeId: 'x', form: { title: 1 }, savedAt: 'x' }));
    expect(listDrafts(store).map((d) => d.form.title)).toEqual(['Uusi', 'Vanha']);
  });

  it('keeps the image choice, and reads a draft written before V3 as keeping the image', () => {
    const store = memoryStore();
    const withImage = { ...draft('r1', '2026-12-19T10:00:00Z'), form: { ...emptyForm(), image: 'new' as const } };
    saveDraft(store, withImage);
    expect(loadDraft(store, 'r1')?.form.image).toBe('new');

    const { image: _dropped, ...oldForm } = emptyForm();
    store.data.set('cookbook:draft:r2', JSON.stringify({ ...draft('r2', '2026-12-19T10:00:00Z'), form: oldForm }));
    expect(loadDraft(store, 'r2')?.form.image).toBe('keep');

    store.data.set('cookbook:draft:r3', JSON.stringify({ ...draft('r3', '2026-12-19T10:00:00Z'), form: { ...emptyForm(), image: 'x' } }));
    expect(loadDraft(store, 'r3')).toBeNull();
  });

  it('keeps the time and category, and reads a draft written before V8 as having neither', () => {
    const store = memoryStore();
    const filled = { ...draft('r1', '2026-12-19T10:00:00Z'), form: { ...emptyForm(), time: '1 h 30 min', category: 'keitot' } };
    saveDraft(store, filled);
    expect(loadDraft(store, 'r1')?.form).toMatchObject({ time: '1 h 30 min', category: 'keitot' });

    const { time: _time, category: _category, ...v7Form } = emptyForm();
    store.data.set('cookbook:draft:r2', JSON.stringify({ ...draft('r2', '2026-12-19T10:00:00Z'), form: { ...v7Form, title: 'Vanha' } }));
    expect(loadDraft(store, 'r2')?.form).toMatchObject({ title: 'Vanha', time: '', category: '' });

    store.data.set('cookbook:draft:r3', JSON.stringify({ ...draft('r3', '2026-12-19T10:00:00Z'), form: { ...emptyForm(), time: 90 } }));
    expect(loadDraft(store, 'r3')).toBeNull();
  });

  it('reports a refused write instead of throwing', () => {
    expect(saveDraft(memoryStore(true), draft('r1', '2026-12-19T10:00:00Z'))).toBe(false);
  });
});
