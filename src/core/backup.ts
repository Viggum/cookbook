/**
 * The backup file (VR-18, decision 0007) as pure functions: one ZIP file with
 * recipes.json (the recipe rows exactly as stored, plain JSON, and the
 * favourites of the user who made it) and the JPEG files under images/ by
 * their stored paths. A file read back is untrusted input: every recipe is
 * checked before anything is written.
 */
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { formatKilobytes, UPLOAD_MAX_BYTES } from './images.ts';
import { recipeFromRow, recipeToStoredRow, SERVINGS_MAX, SERVINGS_MIN, TITLE_MAX, type Recipe } from './recipe.ts';

export const BACKUP_FORMAT = 'cookbook-backup';
/**
 * 2 (V8) adds total_minutes and category to the rows (decision 0011); 3 (V9) adds
 * exported_by and the favourites of that user (decision 0012). Older files are still read.
 */
export const BACKUP_VERSION = 3;
const READABLE_VERSIONS: readonly unknown[] = [1, 2, 3];
export const RECIPES_FILE = 'recipes.json';
const IMAGES_DIR = 'images/';

export interface BackupJson {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exported_at: string;
  app_version: string;
  /** Who created and edited what: the user ids of the recipes with their display names. */
  members: { user_id: string; display_name: string }[];
  /** The user who made the backup: the favourites are theirs (the database shows no one else's). */
  exported_by: string;
  /** The ids of that user's favourite recipes in this file. */
  favorites: string[];
  recipes: Record<string, unknown>[];
}

/** The user who makes or made a backup and their favourite recipe ids. */
export interface BackupOwner {
  userId: string;
  favorites: ReadonlySet<string>;
}

/** A file that is not a backup of this app, with the Finnish message to show. */
export class BackupFormatError extends Error {
  constructor(message = 'Tiedosto ei ole reseptikirjan varmuuskopio.') {
    super(message);
    this.name = 'BackupFormatError';
  }
}

export function backupJson(
  recipes: readonly Recipe[],
  members: ReadonlyMap<string, string>,
  exportedAt: Date,
  appVersion: string,
  owner: BackupOwner,
): BackupJson {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exported_at: exportedAt.toISOString(),
    app_version: appVersion,
    members: [...members].map(([user_id, display_name]) => ({ user_id, display_name })),
    exported_by: owner.userId,
    // Only recipes in the file: the favourites were read a moment apart from the recipes.
    favorites: recipes.filter((r) => owner.favorites.has(r.id)).map((r) => r.id),
    recipes: recipes.map(recipeToStoredRow),
  };
}

/** The image files the backup holds, by stored path. */
export function backupImagePaths(recipes: readonly Recipe[]): string[] {
  return recipes.flatMap((r) => (r.image ? [r.image.imagePath, r.image.thumbPath] : []));
}

/** JPEGs are stored as they are (already compressed); the JSON is compressed. */
export function writeBackupZip(json: BackupJson, images: ReadonlyMap<string, Uint8Array>): Uint8Array {
  const files: Zippable = { [RECIPES_FILE]: [strToU8(JSON.stringify(json, null, 1)), { level: 9 }] };
  for (const [path, bytes] of images) files[IMAGES_DIR + path] = [bytes, { level: 0 }];
  return zipSync(files);
}

export interface BackupContents {
  json: unknown;
  /** Image files by stored path. */
  images: Map<string, Uint8Array>;
}

/** Reads the ZIP; files other than recipes.json and images no larger than the bucket allows are not unpacked. */
export function readBackupZip(bytes: Uint8Array): BackupContents {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (file) =>
        file.name === RECIPES_FILE || (file.name.startsWith(IMAGES_DIR) && file.name.endsWith('.jpg') && file.originalSize <= UPLOAD_MAX_BYTES),
    });
  } catch {
    throw new BackupFormatError();
  }
  const text = files[RECIPES_FILE];
  if (!text) throw new BackupFormatError();
  let json: unknown;
  try {
    json = JSON.parse(strFromU8(text));
  } catch {
    throw new BackupFormatError();
  }
  const images = new Map<string, Uint8Array>();
  for (const [name, data] of Object.entries(files)) {
    if (name.startsWith(IMAGES_DIR)) images.set(name.slice(IMAGES_DIR.length), data);
  }
  return { json, images };
}

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const isUuid = (value: string): boolean => new RegExp(`^${UUID}$`, 'i').test(value);
/** As Postgres gives timestamptz in JSON, e.g. 2026-12-19T10:00:00.123456+00:00 (any ISO 8601 offset). */
const isTimestamp = (value: string): boolean =>
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}(:?\d{2})?)$/.test(value) && !Number.isNaN(Date.parse(value));

/** A recipe the database will accept and whose image files are in the recipe's own folder (B3). */
function validRecipe(row: unknown): Recipe | null {
  let recipe: Recipe;
  try {
    recipe = recipeFromRow(row);
  } catch {
    return null;
  }
  const servings = (row as Record<string, unknown>).servings;
  if (typeof servings !== 'number' || !Number.isInteger(servings) || servings < SERVINGS_MIN || servings > SERVINGS_MAX) return null;
  if (recipe.title.length < 1 || recipe.title.length > TITLE_MAX) return null;
  if (![recipe.id, recipe.createdBy, recipe.updatedBy].every(isUuid)) return null;
  if (!isTimestamp(recipe.createdAt) || !isTimestamp(recipe.updatedAt)) return null;
  if (recipe.image) {
    const match = new RegExp(`^${recipe.id}/(${UUID})\\.jpg$`, 'i').exec(recipe.image.imagePath);
    if (!match || recipe.image.thumbPath !== `${recipe.id}/${match[1]}_thumb.jpg`) return null;
  }
  return recipe;
}

export interface ParsedBackup {
  recipes: Recipe[];
  /** Display names by user id, as they were when the backup was made. */
  members: Map<string, string>;
  /** Recipes in the file that cannot be restored (damaged or edited by hand). */
  invalid: number;
  /** Who made the file and their favourites among its valid recipes; null before version 3 (no favourites). */
  owner: { userId: string; favorites: Set<string> } | null;
}

export function parseBackup(json: unknown): ParsedBackup {
  if (typeof json !== 'object' || json === null) throw new BackupFormatError();
  const file = json as Record<string, unknown>;
  if (file.format !== BACKUP_FORMAT || !Array.isArray(file.recipes)) throw new BackupFormatError();
  if (!READABLE_VERSIONS.includes(file.version)) {
    throw new BackupFormatError('Varmuuskopio on tehty uudemmalla sovelluksen versiolla. Päivitä sovellus asetuksista ja yritä uudelleen.');
  }
  const members = new Map<string, string>();
  for (const member of Array.isArray(file.members) ? file.members : []) {
    const { user_id: id, display_name: name } = (member ?? {}) as Record<string, unknown>;
    if (typeof id === 'string' && typeof name === 'string') members.set(id, name);
  }
  const recipes = new Map<string, Recipe>();
  let invalid = 0;
  for (const row of file.recipes) {
    const recipe = validRecipe(row);
    if (recipe === null || recipes.has(recipe.id)) invalid += 1;
    else recipes.set(recipe.id, recipe);
  }
  return { recipes: [...recipes.values()], members, invalid, owner: ownerOf(file, recipes) };
}

/** A favourite counts only for a valid recipe of the file; anything else in the list is ignored. */
function ownerOf(file: Record<string, unknown>, recipes: ReadonlyMap<string, Recipe>): ParsedBackup['owner'] {
  const { exported_by: userId, favorites } = file;
  if (typeof userId !== 'string' || !isUuid(userId)) return null;
  const ids = Array.isArray(favorites) ? favorites.filter((id): id is string => typeof id === 'string' && recipes.has(id)) : [];
  return { userId, favorites: new Set(ids) };
}

/**
 * The favourites of a backup are restored only to the user who made it
 * (decision 0012): the same user id, or in another project the only member
 * with the same display name. Never by falling back to the user who restores,
 * so a member never gets the other member's favourites.
 */
export function isBackupOwner(
  ownerId: string,
  backupMembers: ReadonlyMap<string, string>,
  members: ReadonlyMap<string, string>,
  currentUserId: string,
): boolean {
  if (ownerId === currentUserId) return true;
  if (members.has(ownerId)) return false; // the other member of this project
  const name = backupMembers.get(ownerId);
  const named = [...members].filter(([, display]) => display === name);
  return name !== undefined && named.length === 1 && named[0]![0] === currentUserId;
}

/**
 * Restoring adds only what is missing (decision 0007): a recipe whose id is
 * stored already is never written, so restoring is safe to repeat.
 */
export function missingRecipes(backup: readonly Recipe[], storedIds: ReadonlySet<string>): Recipe[] {
  return backup.filter((r) => !storedIds.has(r.id));
}

/**
 * The creator and editor of a restored recipe must be users of this project
 * (created_by references auth.users). An id that is a member here is kept;
 * otherwise the member with the same display name; otherwise the user who restores.
 */
export function mapUserId(
  backupMembers: ReadonlyMap<string, string>,
  members: ReadonlyMap<string, string>,
  currentUserId: string,
): (id: string) => string {
  const byName = new Map<string, string | null>();
  for (const [id, name] of members) byName.set(name, byName.has(name) ? null : id); // a shared name matches no one
  return (id) => {
    if (members.has(id)) return id;
    const name = backupMembers.get(id);
    return (name !== undefined ? byName.get(name) : undefined) ?? currentUserId;
  };
}

/** The first bytes of every JPEG file. */
export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/** "reseptikirja-2026-12-19.zip", by the phone's own date. */
export function backupFileName(date: Date): string {
  const two = (n: number): string => String(n).padStart(2, '0');
  return `reseptikirja-${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}.zip`;
}

/** "3,4 Mt" or "85 kt" for the status line (1 Mt = 1 000 000 bytes, as kt in EV-04). */
export function formatFileSize(bytes: number): string {
  return bytes < 1_000_000 ? formatKilobytes(bytes) : `${(bytes / 1_000_000).toFixed(1).replace('.', ',')} Mt`;
}
