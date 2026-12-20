import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { imageFilesFor, type ImageFiles } from '../core/images.ts';
import { recipeToStoredRow, type Recipe, type RecipeInput } from '../core/recipe.ts';
import { MESSAGES } from './errors.ts';
import type { ImageApi } from './images.ts';
import { createRecipeApi, deleteRecipe, saveRecipe, type ImageChange, type RecipeApi, type SaveDeps } from './recipes.ts';

const input: RecipeInput = { title: 'Keitto', servings: 4, totalMinutes: null, category: null, ingredients: [], instructions: '', tags: [], source: null };
const OLD = imageFilesFor('r1', 'old');
const KEEP: ImageChange = { kind: 'keep' };
const REMOVE: ImageChange = { kind: 'remove' };
const NEW: ImageChange = { kind: 'new', image: { full: new Blob(['full']), thumb: new Blob(['thumb']) } };

function recipe(id: string, updatedAt = '2026-12-19T12:00:00.000001+00:00', image: ImageFiles | null = null): Recipe {
  return { id, ...input, image, createdBy: 'u1', createdAt: updatedAt, updatedBy: 'u1', updatedAt };
}

/** A database and a bucket in memory; `log` records every call in order. */
function fakeBackend(stored: Map<string, Recipe>) {
  const log: string[] = [];
  const files = new Set<string>(
    [...stored.values()].flatMap((r) => (r.image ? [r.image.imagePath, r.image.thumbPath] : [])),
  );
  let time = 0;
  const write = (id: string, row: RecipeInput, base?: Recipe): Recipe => {
    const image = row.image === undefined ? (base?.image ?? null) : row.image;
    const next = { ...recipe(id, `2026-12-19T13:00:00.00000${++time}+00:00`, image), title: row.title };
    stored.set(id, next);
    return next;
  };
  const api: RecipeApi = {
    loadAll: async () => [...stored.values()],
    loadMemberNames: async () => new Map(),
    insert: async (id, row) => {
      log.push(`insert ${id}`);
      return write(id, row);
    },
    updateIfUnchanged: async (id, row, base) => {
      log.push('updateIfUnchanged');
      const current = stored.get(id);
      if (!current || current.updatedAt !== base) return null;
      return write(id, row, current);
    },
    overwrite: async (id, row) => {
      log.push('overwrite');
      const current = stored.get(id);
      return current ? write(id, row, current) : null;
    },
    storedImage: async (id) => {
      log.push('storedImage');
      const current = stored.get(id);
      return current ? { image: current.image } : null;
    },
    remove: async (id) => {
      log.push(`remove ${id}`);
      const current = stored.get(id);
      stored.delete(id);
      return current?.image ?? null;
    },
    restore: async () => {
      throw new Error('not used here');
    },
    removeTag: async () => {
      throw new Error('not used here');
    },
  };
  let uploads = 0;
  const images: ImageApi = {
    upload: async (recipeId) => {
      const uploaded = imageFilesFor(recipeId, `new${++uploads}`);
      log.push(`upload ${uploaded.imagePath}`);
      files.add(uploaded.imagePath).add(uploaded.thumbPath);
      return uploaded;
    },
    uploadAt: async () => {
      throw new Error('not used here');
    },
    download: async () => new Blob(),
    remove: async (list) => {
      for (const f of list) {
        log.push(`delete ${f.imagePath}`);
        files.delete(f.imagePath);
        files.delete(f.thumbPath);
      }
      return true;
    },
  };
  const deps: SaveDeps = { api, images, newId: () => 'fresh' };
  return { deps, log, files, stored };
}

const BASE = '2026-12-19T10:00:00.123456+00:00';
const yes = async () => true;

describe('saveRecipe', () => {
  it('inserts a new recipe under an id made on the phone', async () => {
    const { deps, log } = fakeBackend(new Map());
    const outcome = await saveRecipe(deps, null, input, KEEP, yes);
    expect(outcome).toMatchObject({ status: 'saved', recipe: { id: 'fresh', image: null } });
    expect(log).toEqual(['insert fresh']);
  });

  it('saves an edit when nobody saved in between, without asking', async () => {
    const { deps, log } = fakeBackend(new Map([['r1', recipe('r1', BASE)]]));
    const ask = vi.fn(yes);
    const outcome = await saveRecipe(deps, { id: 'r1', baseUpdatedAt: BASE }, input, KEEP, ask);
    expect(outcome.status).toBe('saved');
    expect(ask).not.toHaveBeenCalled();
    expect(log).toEqual(['updateIfUnchanged']);
  });

  it('asks when someone else saved after editing began, and overwrites on yes (VR-15)', async () => {
    const { deps, log } = fakeBackend(new Map([['r1', recipe('r1', '2026-12-19T11:00:00.999999+00:00')]]));
    const ask = vi.fn(yes);
    const outcome = await saveRecipe(deps, { id: 'r1', baseUpdatedAt: BASE }, input, KEEP, ask);
    expect(ask).toHaveBeenCalledOnce();
    expect(outcome).toMatchObject({ status: 'saved', recipe: { id: 'r1' } });
    expect(log).toEqual(['updateIfUnchanged', 'overwrite']);
  });

  it('saves nothing when the user cancels (VR-15)', async () => {
    const other = recipe('r1', '2026-12-19T11:00:00.999999+00:00');
    const { deps, stored } = fakeBackend(new Map([['r1', other]]));
    const outcome = await saveRecipe(deps, { id: 'r1', baseUpdatedAt: BASE }, input, KEEP, async () => false);
    expect(outcome).toEqual({ status: 'cancelled' });
    expect(stored.get('r1')).toBe(other);
  });

  it('a millisecond-rounded time does not count as unchanged (VR-15: updated_at kept as text)', async () => {
    const { deps } = fakeBackend(new Map([['r1', recipe('r1', BASE)]]));
    const ask = vi.fn(async () => false);
    await saveRecipe(deps, { id: 'r1', baseUpdatedAt: new Date(BASE).toISOString() }, input, KEEP, ask);
    expect(ask).toHaveBeenCalledOnce();
  });

  it('saves again under the same id if the other user deleted it meanwhile, so nothing is lost', async () => {
    const { deps, log } = fakeBackend(new Map());
    const outcome = await saveRecipe(deps, { id: 'r1', baseUpdatedAt: BASE }, input, KEEP, yes);
    expect(outcome).toMatchObject({ status: 'saved', recipe: { id: 'r1' } });
    expect(log).toEqual(['updateIfUnchanged', 'overwrite', 'insert r1']);
  });

  it('passes a failure on: nothing is reported saved (EV-01)', async () => {
    const { deps } = fakeBackend(new Map());
    deps.api.insert = async () => {
      throw new Error('Palvelu ei vastaa.');
    };
    await expect(saveRecipe(deps, null, input, KEEP, yes)).rejects.toThrow('Palvelu ei vastaa.');
  });
});

describe('saveRecipe with images (EV-01, VR-13)', () => {
  it('uploads a new recipe’s image first, under the recipe id, and the row after it', async () => {
    const { deps, log } = fakeBackend(new Map());
    const outcome = await saveRecipe(deps, null, input, NEW, yes);
    expect(log).toEqual(['upload fresh/new1.jpg', 'insert fresh']);
    expect(outcome).toMatchObject({ status: 'saved', recipe: { image: imageFilesFor('fresh', 'new1') } });
  });

  it('replaces an image: new files first, row next, old files removed only after the save', async () => {
    const { deps, log, files } = fakeBackend(new Map([['r1', recipe('r1', BASE, OLD)]]));
    const outcome = await saveRecipe(deps, { id: 'r1', baseUpdatedAt: BASE }, input, NEW, yes);
    expect(log).toEqual(['upload r1/new1.jpg', 'storedImage', 'updateIfUnchanged', 'delete r1/old.jpg']);
    expect(outcome).toMatchObject({ recipe: { image: imageFilesFor('r1', 'new1') } });
    expect([...files].sort()).toEqual(['r1/new1.jpg', 'r1/new1_thumb.jpg']);
  });

  it('removes an image: the row first, the files after it', async () => {
    const { deps, log, files } = fakeBackend(new Map([['r1', recipe('r1', BASE, OLD)]]));
    const outcome = await saveRecipe(deps, { id: 'r1', baseUpdatedAt: BASE }, input, REMOVE, yes);
    expect(log).toEqual(['storedImage', 'updateIfUnchanged', 'delete r1/old.jpg']);
    expect(outcome).toMatchObject({ recipe: { image: null } });
    expect(files.size).toBe(0);
  });

  it('keeps the image untouched when only the text changes', async () => {
    const { deps, log, files } = fakeBackend(new Map([['r1', recipe('r1', BASE, OLD)]]));
    const outcome = await saveRecipe(deps, { id: 'r1', baseUpdatedAt: BASE }, input, KEEP, yes);
    expect(log).toEqual(['updateIfUnchanged']);
    expect(outcome).toMatchObject({ recipe: { image: OLD } });
    expect(files.size).toBe(2);
  });

  it('removes the just-uploaded files when the row is not saved, and keeps the old ones', async () => {
    const { deps, log, files } = fakeBackend(new Map([['r1', recipe('r1', BASE, OLD)]]));
    deps.api.updateIfUnchanged = async () => {
      log.push('updateIfUnchanged');
      throw new Error('Palvelu ei vastaa.');
    };
    await expect(saveRecipe(deps, { id: 'r1', baseUpdatedAt: BASE }, input, NEW, yes)).rejects.toThrow('Palvelu ei vastaa.');
    expect(log).toEqual(['upload r1/new1.jpg', 'storedImage', 'updateIfUnchanged', 'storedImage', 'delete r1/new1.jpg']);
    expect([...files].sort()).toEqual(['r1/old.jpg', 'r1/old_thumb.jpg']);
  });

  it('keeps the uploaded files when the edit was written but its answer was lost', async () => {
    const { deps, files, stored } = fakeBackend(new Map([['r1', recipe('r1', BASE, OLD)]]));
    const write = deps.api.updateIfUnchanged;
    deps.api.updateIfUnchanged = async (...args) => {
      await write(...args); // the database saved it…
      throw new Error('Palvelu ei vastaa.'); // …but the connection dropped before the answer
    };
    await expect(saveRecipe(deps, { id: 'r1', baseUpdatedAt: BASE }, input, NEW, yes)).rejects.toThrow();
    const image = stored.get('r1')!.image!;
    expect(files.has(image.imagePath) && files.has(image.thumbPath)).toBe(true);
  });

  it('keeps the uploaded files of a new recipe whose insert was written but its answer was lost', async () => {
    const { deps, files, stored } = fakeBackend(new Map());
    const write = deps.api.insert;
    deps.api.insert = async (...args) => {
      await write(...args);
      throw new Error('Palvelu ei vastaa.');
    };
    await expect(saveRecipe(deps, null, input, NEW, yes)).rejects.toThrow();
    const image = stored.get('fresh')!.image!;
    expect(files.has(image.imagePath) && files.has(image.thumbPath)).toBe(true);
  });

  it('keeps the uploaded files when it cannot be checked whether the row uses them', async () => {
    const { deps, files } = fakeBackend(new Map());
    deps.api.insert = async () => {
      throw new Error('Palvelu ei vastaa.');
    };
    deps.api.storedImage = async () => {
      throw new Error('Palvelu ei vastaa.');
    };
    await expect(saveRecipe(deps, null, input, NEW, yes)).rejects.toThrow();
    expect([...files]).toEqual(['fresh/new1.jpg', 'fresh/new1_thumb.jpg']);
  });

  it('removes the just-uploaded files when the user cancels a conflict (VR-15)', async () => {
    const other = recipe('r1', '2026-12-19T11:00:00.999999+00:00', OLD);
    const { deps, files, stored } = fakeBackend(new Map([['r1', other]]));
    const outcome = await saveRecipe(deps, { id: 'r1', baseUpdatedAt: BASE }, input, NEW, async () => false);
    expect(outcome).toEqual({ status: 'cancelled' });
    expect(stored.get('r1')).toBe(other);
    expect([...files].sort()).toEqual(['r1/old.jpg', 'r1/old_thumb.jpg']);
  });

  it('on overwrite removes the files the row has at that moment, not the ones it had when editing began', async () => {
    const theirs = imageFilesFor('r1', 'theirs');
    const { deps, log, files } = fakeBackend(new Map([['r1', recipe('r1', '2026-12-19T11:00:00.999999+00:00', theirs)]]));
    const outcome = await saveRecipe(deps, { id: 'r1', baseUpdatedAt: BASE }, input, NEW, yes);
    expect(log).toEqual(['upload r1/new1.jpg', 'storedImage', 'updateIfUnchanged', 'storedImage', 'overwrite', 'delete r1/theirs.jpg']);
    expect(outcome).toMatchObject({ recipe: { image: imageFilesFor('r1', 'new1') } });
    expect([...files].sort()).toEqual(['r1/new1.jpg', 'r1/new1_thumb.jpg']);
  });

  it('removes the image the other user saved while the conflict question was open, not the earlier one', async () => {
    const theirs = imageFilesFor('r1', 'theirs');
    const later = imageFilesFor('r1', 'later');
    const { deps, log, stored } = fakeBackend(new Map([['r1', recipe('r1', '2026-12-19T11:00:00.999999+00:00', theirs)]]));
    const ask = async () => {
      stored.set('r1', recipe('r1', '2026-12-19T11:30:00.000001+00:00', later)); // saved meanwhile
      return true;
    };
    await saveRecipe(deps, { id: 'r1', baseUpdatedAt: BASE }, input, NEW, ask);
    expect(log.filter((line) => line.startsWith('delete'))).toEqual(['delete r1/later.jpg']);
  });

  it('an overwrite that keeps the image does not write the image columns: the other user’s new image stays', async () => {
    const theirs = imageFilesFor('r1', 'theirs');
    const { deps, stored } = fakeBackend(new Map([['r1', recipe('r1', '2026-12-19T11:00:00.999999+00:00', theirs)]]));
    await saveRecipe(deps, { id: 'r1', baseUpdatedAt: BASE }, input, KEEP, yes);
    expect(stored.get('r1')?.image).toEqual(theirs);
  });

  it('a failed removal of the old files does not turn a confirmed save into a failure', async () => {
    const { deps } = fakeBackend(new Map([['r1', recipe('r1', BASE, OLD)]]));
    deps.images.remove = async () => false;
    const outcome = await saveRecipe(deps, { id: 'r1', baseUpdatedAt: BASE }, input, REMOVE, yes);
    expect(outcome.status).toBe('saved');
  });

  it('a failed upload saves nothing', async () => {
    const { deps, log } = fakeBackend(new Map());
    deps.images.upload = async () => {
      throw new Error('Palvelu ei vastaa.');
    };
    await expect(saveRecipe(deps, null, input, NEW, yes)).rejects.toThrow('Palvelu ei vastaa.');
    expect(log).toEqual([]);
  });
});

describe('deleteRecipe (VR-13, VR-14)', () => {
  it('deletes the row first and then the image files it had', async () => {
    const { deps, log, files } = fakeBackend(new Map([['r1', recipe('r1', BASE, OLD)]]));
    await deleteRecipe(deps, 'r1');
    expect(log).toEqual(['remove r1', 'delete r1/old.jpg']);
    expect(files.size).toBe(0);
  });

  it('keeps the files when the row could not be deleted', async () => {
    const { deps, files } = fakeBackend(new Map([['r1', recipe('r1', BASE, OLD)]]));
    deps.api.remove = async () => {
      throw new Error('Palvelu ei vastaa.');
    };
    await expect(deleteRecipe(deps, 'r1')).rejects.toThrow();
    expect(files.size).toBe(2);
  });
});

describe('removing a tag from every recipe (VR-17, SQL 006)', () => {
  type Answer = { data: unknown; error: { code?: string; message?: string } | null; status: number };
  function rpcClient(answer: Answer) {
    const calls: string[] = [];
    const client = { rpc: async (name: string, args: unknown) => (calls.push(`${name} ${JSON.stringify(args)}`), answer) };
    return { api: createRecipeApi(client as unknown as SupabaseClient), calls };
  }

  it('calls the database function once and returns the changed recipes', async () => {
    const changed = { ...recipe('r1'), tags: ['arki'] };
    const { api, calls } = rpcClient({ data: [recipeToStoredRow(changed)], error: null, status: 200 });
    expect(await api.removeTag('pasta')).toEqual([changed]);
    expect(calls).toEqual(['remove_tag {"tag_name":"pasta"}']);
  });

  it('a refusal is an error with the Finnish message (VR-19)', async () => {
    const { api } = rpcClient({ data: null, error: { code: '42501', message: 'not a member' }, status: 403 });
    await expect(api.removeTag('pasta')).rejects.toThrow(MESSAGES.forbidden);
  });
});
