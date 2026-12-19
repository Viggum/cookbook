import { describe, expect, it } from 'vitest';
import { BackupFormatError, readBackupZip, writeBackupZip, type BackupJson } from '../core/backup.ts';
import { imageFilesFor, type ImageFiles } from '../core/images.ts';
import { parseIngredients } from '../core/ingredients.ts';
import type { Recipe } from '../core/recipe.ts';
import { exportBackup, planRestore, runRestore, type RestoreDeps } from './backup.ts';
import { MESSAGES } from './errors.ts';

const U1 = '11111111-1111-4111-8111-111111111111';
const U2 = '22222222-2222-4222-8222-222222222222';
const N1 = '33333333-3333-4333-8333-333333333333';
const N2 = '44444444-4444-4444-8444-444444444444';
const R1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const R2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const R3 = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const IMG1 = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const IMG3 = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const NOW = new Date('2026-12-19T12:00:00Z');

const jpeg = (marker: number): Uint8Array => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, marker]);

function recipe(id: string, image: ImageFiles | null = null, title = `Resepti ${id.slice(0, 4)}`): Recipe {
  return {
    id,
    title,
    servings: 4,
    totalMinutes: 30,
    category: 'keitot',
    ingredients: parseIngredients('2 dl maitoa\nsuolaa'),
    instructions: 'Sekoita.',
    tags: ['arki'],
    source: null,
    image,
    createdBy: U1,
    createdAt: '2026-01-02T10:00:00.123456+00:00',
    updatedBy: U2,
    updatedAt: '2026-03-04T11:00:00.654321+00:00',
  };
}

/**
 * One Supabase project in memory: rows, members, image files and the favourites
 * of the signed-in user (the first member); `log` records writes in order.
 */
function fakeProject(members: Map<string, string>, rows: Recipe[] = [], files = new Map<string, Uint8Array>(), favorites = new Set<string>()) {
  const stored = new Map(rows.map((r) => [r.id, r]));
  const log: string[] = [];
  let failRestoreOf: string | null = null;
  let failFavorites = false;
  const currentUserId = [...members.keys()][0] ?? U1;
  const deps: RestoreDeps = {
    currentUserId,
    favorites: {
      add: async (id) => {
        log.push(`favorite ${id}`);
        if (failFavorites) throw new Error(MESSAGES.unreachable);
        favorites.add(id);
      },
    },
    api: {
      loadAll: async () => [...stored.values()],
      loadMemberNames: async () => members,
      storedImage: async (id) => (stored.has(id) ? { image: stored.get(id)!.image } : null),
      restore: async (r) => {
        log.push(`row ${r.id}`);
        if (r.id === failRestoreOf) throw new Error(MESSAGES.unreachable);
        if (stored.has(r.id)) throw new Error('duplicate key');
        stored.set(r.id, r);
      },
    },
    images: {
      uploadAt: async (f, image) => {
        log.push(`files ${f.imagePath}`);
        files.set(f.imagePath, new Uint8Array(await image.full.arrayBuffer()));
        files.set(f.thumbPath, new Uint8Array(await image.thumb.arrayBuffer()));
      },
      remove: async (list) => {
        for (const f of list) {
          log.push(`remove ${f.imagePath}`);
          files.delete(f.imagePath);
          files.delete(f.thumbPath);
        }
        return true;
      },
    },
  };
  const exportDeps = {
    api: deps.api,
    image: async (path: string) => {
      const bytes = files.get(path);
      if (!bytes) throw new Error(MESSAGES.unreachable);
      return new Blob([bytes as Uint8Array<ArrayBuffer>]);
    },
    appVersion: '0.5.0',
    favorites: { load: async () => [...favorites] },
    currentUserId,
  };
  return {
    deps,
    exportDeps,
    stored,
    files,
    favorites,
    log,
    failRestore: (id: string | null) => (failRestoreOf = id),
    failFavorites: () => (failFavorites = true),
  };
}

/** The original project: two members, three recipes, two of them with an image; Anna (U1) has marked R1 and R2. */
function source() {
  const img1 = imageFilesFor(R1, IMG1);
  const img3 = imageFilesFor(R3, IMG3);
  const files = new Map([
    [img1.imagePath, jpeg(1)],
    [img1.thumbPath, jpeg(2)],
    [img3.imagePath, jpeg(3)],
    [img3.thumbPath, jpeg(4)],
  ]);
  const members = new Map([
    [U1, 'Anna'],
    [U2, 'Ville'],
  ]);
  return fakeProject(members, [recipe(R1, img1), recipe(R2), recipe(R3, img3)], files, new Set([R1, R2]));
}

async function backupOf(project: ReturnType<typeof source>): Promise<Uint8Array> {
  return (await exportBackup(project.exportDeps, NOW, () => undefined)).bytes;
}

describe('exportBackup (VR-18)', () => {
  it('puts every recipe and image file in the file and reports progress', async () => {
    const project = source();
    const progress: string[] = [];
    const result = await exportBackup(project.exportDeps, NOW, (done, total) => progress.push(`${done}/${total}`));
    expect(result).toMatchObject({ recipes: 3, images: 4 });
    expect(progress).toEqual(['0/4', '1/4', '2/4', '3/4', '4/4']);
    const contents = readBackupZip(result.bytes);
    expect(contents.images).toEqual(project.files);
  });

  it('stops when an image cannot be read, instead of making a backup that misses it', async () => {
    const project = source();
    project.files.delete(imageFilesFor(R3, IMG3).thumbPath);
    await expect(exportBackup(project.exportDeps, NOW, () => undefined)).rejects.toThrow(`Reseptin "Resepti dddd" kuvaa ei saatu: ${MESSAGES.unreachable}`);
  });

  it('refuses a signed-in user who is not a member (RLS answers with nothing)', async () => {
    const project = fakeProject(new Map());
    await expect(exportBackup(project.exportDeps, NOW, () => undefined)).rejects.toThrow(MESSAGES.forbidden);
  });
});

describe('restore (VR-18, decision 0007)', () => {
  it('into an empty project gives the same recipes and image files, users matched by name (B6)', async () => {
    const original = source();
    const target = fakeProject(new Map([[N1, 'Anna'], [N2, 'Ville']]));
    const plan = await planRestore(target.deps, await backupOf(original));
    expect(plan).toMatchObject({ total: 3, invalid: 0 });
    const result = await runRestore(target.deps, plan, () => undefined);
    expect(result).toEqual({ restored: 3, withoutImage: 0, favorites: 2, favoritesFailed: 0, error: null });
    const expected = [...original.stored.values()].map((r) => ({ ...r, createdBy: N1, updatedBy: N2 }));
    expect([...target.stored.values()]).toEqual(expected);
    expect(target.files).toEqual(original.files);
  });

  it('adds only the missing recipes and never writes over a stored one', async () => {
    const original = source();
    const bytes = await backupOf(original);
    original.stored.delete(R2);
    original.stored.set(R1, { ...original.stored.get(R1)!, title: 'Muokattu' });
    original.log.length = 0;
    const plan = await planRestore(original.deps, bytes);
    expect(plan.missing.map((r) => r.id)).toEqual([R2]);
    await runRestore(original.deps, plan, () => undefined);
    expect(original.log).toEqual([`row ${R2}`, `favorite ${R2}`]);
    expect(original.stored.get(R1)!.title).toBe('Muokattu');
    expect(original.stored.get(R2)).toEqual(recipe(R2));
  });

  it('stores the image files before the row (EV-01)', async () => {
    const target = fakeProject(new Map([[U1, 'Anna']]));
    await runRestore(target.deps, await planRestore(target.deps, await backupOf(source())), () => undefined);
    expect(target.log).toEqual([`files ${R1}/${IMG1}.jpg`, `row ${R1}`, `favorite ${R1}`, `row ${R2}`, `favorite ${R2}`, `files ${R3}/${IMG3}.jpg`, `row ${R3}`]);
  });

  it('stops at the first failure, removes the files of the failed row, and continues when restored again', async () => {
    const target = fakeProject(new Map([[U1, 'Anna']]));
    const bytes = await backupOf(source());
    target.failRestore(R3);
    const first = await runRestore(target.deps, await planRestore(target.deps, bytes), () => undefined);
    expect(first).toEqual({ restored: 2, withoutImage: 0, favorites: 2, favoritesFailed: 0, error: `"Resepti dddd": ${MESSAGES.unreachable}` });
    expect(target.log.slice(-2)).toEqual([`row ${R3}`, `remove ${R3}/${IMG3}.jpg`]);
    expect([...target.files.keys()].some((path) => path.startsWith(R3))).toBe(false);

    target.failRestore(null);
    const again = await planRestore(target.deps, bytes);
    expect(again.missing.map((r) => r.id)).toEqual([R3]);
    expect(await runRestore(target.deps, again, () => undefined)).toEqual({ restored: 1, withoutImage: 0, favorites: 0, favoritesFailed: 0, error: null });
    expect(target.stored.size).toBe(3);
  });

  it('keeps the files of a failed row that the database says the row uses (lost answer)', async () => {
    const target = fakeProject(new Map([[U1, 'Anna']]));
    const plan = await planRestore(target.deps, await backupOf(source()));
    const restore = target.deps.api.restore;
    target.deps.api.restore = async (r) => {
      await restore(r);
      throw new Error(MESSAGES.unreachable); // written, but the answer was lost
    };
    await runRestore(target.deps, plan, () => undefined);
    expect(target.log).not.toContain(`remove ${R1}/${IMG1}.jpg`);
    expect(target.files.has(`${R1}/${IMG1}.jpg`)).toBe(true);
  });

  it('restores a recipe without its image when the files are missing or not JPEG', async () => {
    const original = source();
    original.files.set(imageFilesFor(R3, IMG3).thumbPath, new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0]));
    const bytes = await backupOf(original);
    const target = fakeProject(new Map([[U1, 'Anna']]));
    const result = await runRestore(target.deps, await planRestore(target.deps, bytes), () => undefined);
    expect(result).toEqual({ restored: 3, withoutImage: 1, favorites: 2, favoritesFailed: 0, error: null });
    expect(target.stored.get(R3)!.image).toBeNull();
    expect(target.stored.get(R1)!.image).toEqual(imageFilesFor(R1, IMG1));
  });

  it('refuses a file that is not a backup before reading the database', async () => {
    const target = fakeProject(new Map([[U1, 'Anna']]));
    await expect(planRestore(target.deps, new Uint8Array([1, 2, 3]))).rejects.toThrow(BackupFormatError);
  });
});

describe('favourites in the backup (VR-24, decision 0012)', () => {
  it('the file holds the favourites of the user who made it, with their user id', async () => {
    const contents = readBackupZip(await backupOf(source()));
    expect(contents.json).toMatchObject({ version: 3, exported_by: U1, favorites: [R1, R2] });
  });

  it('gives the favourites back with the recipes into a new project, to the member with the same name', async () => {
    const target = fakeProject(new Map([[N1, 'Anna'], [N2, 'Ville']]));
    const plan = await planRestore(target.deps, await backupOf(source()));
    expect(plan).toMatchObject({ favorites: new Set([R1, R2]), othersFavorites: false });
    await runRestore(target.deps, plan, () => undefined);
    expect(target.favorites).toEqual(new Set([R1, R2]));
  });

  it('gives back the heart of a deleted recipe, but not of a recipe still stored (its heart is the present choice)', async () => {
    const original = source();
    const bytes = await backupOf(original);
    original.stored.delete(R2);
    original.favorites.clear(); // R1 unmarked since; R2 went with its recipe
    const plan = await planRestore(original.deps, bytes);
    expect(plan.favorites).toEqual(new Set([R2]));
    await runRestore(original.deps, plan, () => undefined);
    expect(original.favorites).toEqual(new Set([R2]));
  });

  it('never gives the other member the favourites of a file someone else made', async () => {
    const target = fakeProject(new Map([[N2, 'Ville'], [N1, 'Anna']])); // Ville restores Anna's file
    const plan = await planRestore(target.deps, await backupOf(source()));
    expect(plan).toMatchObject({ favorites: new Set(), othersFavorites: true });
    const result = await runRestore(target.deps, plan, () => undefined);
    expect(result).toMatchObject({ restored: 3, favorites: 0 });
    expect(target.favorites.size).toBe(0);
    expect(target.log.some((line) => line.startsWith('favorite'))).toBe(false);
  });

  it('restores the recipes although a favourite cannot be stored, and counts it', async () => {
    const target = fakeProject(new Map([[U1, 'Anna']]));
    target.failFavorites();
    const result = await runRestore(target.deps, await planRestore(target.deps, await backupOf(source())), () => undefined);
    expect(result).toEqual({ restored: 3, withoutImage: 0, favorites: 0, favoritesFailed: 2, error: null });
  });

  it('restores a file made before V9 without favourites', async () => {
    const original = source();
    const contents = readBackupZip(await backupOf(original));
    const { exported_by: _by, favorites: _favorites, ...v2 } = contents.json as Record<string, unknown>;
    const target = fakeProject(new Map([[U1, 'Anna']]));
    const plan = await planRestore(target.deps, writeBackupZip({ ...v2, version: 2 } as unknown as BackupJson, contents.images));
    expect(plan).toMatchObject({ favorites: new Set(), othersFavorites: false });
    expect(await runRestore(target.deps, plan, () => undefined)).toMatchObject({ restored: 3, favorites: 0 });
  });
});
