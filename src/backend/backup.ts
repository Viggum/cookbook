/**
 * Backup export and restore against Supabase (VR-18, decision 0007). The file
 * format is in src/core/backup.ts; this module reads and writes the data.
 */
import {
  backupImagePaths,
  backupJson,
  isBackupOwner,
  isJpeg,
  mapUserId,
  missingRecipes,
  parseBackup,
  readBackupZip,
  writeBackupZip,
  type ParsedBackup,
} from '../core/backup.ts';
import type { ImageFiles } from '../core/images.ts';
import type { Recipe } from '../core/recipe.ts';
import { MESSAGES } from './errors.ts';
import type { FavoriteApi } from './favorites.ts';
import type { ImageApi } from './images.ts';
import { rowDoesNotUse, type RecipeApi } from './recipes.ts';

export type Progress = (done: number, total: number) => void;

export interface ExportDeps {
  api: Pick<RecipeApi, 'loadAll' | 'loadMemberNames'>;
  /** The signed-in user's favourites go into the file with their user id (decision 0012). */
  favorites: Pick<FavoriteApi, 'load'>;
  currentUserId: string;
  /** An image file: from the device cache when it is there (EV-05), otherwise downloaded. */
  image: (path: string) => Promise<Blob>;
  appVersion: string;
}

export interface ExportResult {
  bytes: Uint8Array;
  recipes: number;
  images: number;
}

/**
 * Reads every recipe again from the database (not from memory) and every image
 * file. Any failure stops the export: a backup that looks complete but is
 * missing files would be worse than none.
 */
export async function exportBackup(deps: ExportDeps, now: Date, onProgress: Progress): Promise<ExportResult> {
  const [recipes, names, favorites] = await Promise.all([deps.api.loadAll(), deps.api.loadMemberNames(), deps.favorites.load()]);
  // RLS answers a signed-in user who is not a member with empty results, not an error.
  if (names.size === 0) throw new Error(MESSAGES.forbidden);
  const paths = backupImagePaths(recipes);
  const images = new Map<string, Uint8Array>();
  onProgress(0, paths.length);
  for (const recipe of recipes) {
    for (const path of backupImagePaths([recipe])) {
      try {
        images.set(path, new Uint8Array(await (await deps.image(path)).arrayBuffer()));
      } catch (error) {
        // Named, so a missing file can be fixed (e.g. by removing the image from that recipe).
        throw new Error(`Reseptin "${recipe.title}" kuvaa ei saatu: ${error instanceof Error ? error.message : String(error)}`);
      }
      onProgress(images.size, paths.length);
    }
  }
  const owner = { userId: deps.currentUserId, favorites: new Set(favorites) };
  const bytes = writeBackupZip(backupJson(recipes, names, now, deps.appVersion, owner), images);
  return { bytes, recipes: recipes.length, images: images.size };
}

export interface RestoreDeps {
  api: Pick<RecipeApi, 'loadAll' | 'loadMemberNames' | 'restore' | 'storedImage'>;
  images: Pick<ImageApi, 'uploadAt' | 'remove'>;
  favorites: Pick<FavoriteApi, 'add'>;
  currentUserId: string;
}

/** A read backup and what restoring it would add (asked from the user before anything is written). */
export interface RestorePlan {
  /** All valid recipes in the file. */
  total: number;
  invalid: number;
  /** In the file but not stored: these are restored. */
  missing: Recipe[];
  backup: ParsedBackup;
  images: Map<string, Uint8Array>;
  members: Map<string, string>;
  /** The favourites to give back with the restored recipes: the file's, when the user restoring made it (decision 0012). */
  favorites: ReadonlySet<string>;
  /** The file has favourites of another user; they are not restored. */
  othersFavorites: boolean;
}

/** Reads the file and compares it with the database; writes nothing. Throws BackupFormatError for a wrong file. */
export async function planRestore(deps: Pick<RestoreDeps, 'api' | 'currentUserId'>, file: Uint8Array): Promise<RestorePlan> {
  const contents = readBackupZip(file);
  const backup = parseBackup(contents.json);
  const [stored, members] = await Promise.all([deps.api.loadAll(), deps.api.loadMemberNames()]);
  if (members.size === 0) throw new Error(MESSAGES.forbidden);
  const missing = missingRecipes(backup.recipes, new Set(stored.map((r) => r.id)));
  const owner = backup.owner;
  const own = owner !== null && isBackupOwner(owner.userId, backup.members, members, deps.currentUserId);
  // Only with the recipes restored now: the favourites of recipes already stored are the user's present choice.
  const fileFavorites = missing.filter((r) => owner?.favorites.has(r.id));
  return {
    total: backup.recipes.length,
    invalid: backup.invalid,
    missing,
    backup,
    images: contents.images,
    members,
    favorites: new Set(own ? fileFavorites.map((r) => r.id) : []),
    othersFavorites: !own && fileFavorites.length > 0,
  };
}

export interface RestoreResult {
  restored: number;
  /** Restored without the image, because its files were missing from the backup or were not JPEG. */
  withoutImage: number;
  /** Favourites given back with the restored recipes. */
  favorites: number;
  /** Favourites that could not be stored; their recipes are restored all the same. */
  favoritesFailed: number;
  /** The message of the failure that stopped the restore; null when all were restored. */
  error: string | null;
}

/**
 * Restores the missing recipes one at a time, each as a save (EV-01): its
 * image files first, the row after them; if the row fails, the files are
 * removed when the database confirms the row does not use them. The first
 * failure stops the restore; restoring the same file again continues, because
 * the recipes restored already are then stored and skipped.
 */
export async function runRestore(deps: RestoreDeps, plan: RestorePlan, onProgress: Progress): Promise<RestoreResult> {
  const userId = mapUserId(plan.backup.members, plan.members, deps.currentUserId);
  const result: RestoreResult = { restored: 0, withoutImage: 0, favorites: 0, favoritesFailed: 0, error: null };
  onProgress(0, plan.missing.length);
  for (const recipe of plan.missing) {
    const image = imageOf(recipe, plan.images);
    if (recipe.image && image === null) result.withoutImage += 1;
    try {
      await restoreOne(deps, { ...recipe, image: image?.files ?? null, createdBy: userId(recipe.createdBy), updatedBy: userId(recipe.updatedBy) }, image);
    } catch (error) {
      result.error = `"${recipe.title}": ${error instanceof Error ? error.message : String(error)}`;
      return result;
    }
    result.restored += 1;
    if (plan.favorites.has(recipe.id)) {
      // A missing heart does not stop the restore: the recipe is there, and the heart can be tapped again.
      try {
        await deps.favorites.add(recipe.id);
        result.favorites += 1;
      } catch {
        result.favoritesFailed += 1;
      }
    }
    onProgress(result.restored, plan.missing.length);
  }
  return result;
}

interface BackupImage {
  files: ImageFiles;
  full: Blob;
  thumb: Blob;
}

function imageOf(recipe: Recipe, images: ReadonlyMap<string, Uint8Array>): BackupImage | null {
  if (!recipe.image) return null;
  const full = images.get(recipe.image.imagePath);
  const thumb = images.get(recipe.image.thumbPath);
  if (!full || !thumb || !isJpeg(full) || !isJpeg(thumb)) return null;
  // fflate unpacks into plain ArrayBuffers.
  const blob = (bytes: Uint8Array): Blob => new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' });
  return { files: recipe.image, full: blob(full), thumb: blob(thumb) };
}

async function restoreOne(deps: RestoreDeps, recipe: Recipe, image: BackupImage | null): Promise<void> {
  if (image) await deps.images.uploadAt(image.files, { full: image.full, thumb: image.thumb });
  try {
    await deps.api.restore(recipe);
  } catch (error) {
    if (image && (await rowDoesNotUse(deps.api, recipe.id, image.files))) await deps.images.remove([image.files]);
    throw error;
  }
}
