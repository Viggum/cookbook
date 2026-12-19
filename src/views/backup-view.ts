/**
 * The backup part of the settings view (VR-18, decision 0007). Making the file
 * and saving it are two taps: iOS lets the share sheet open only right after a
 * tap, and downloading the images takes longer than that.
 */
import { exportBackup, planRestore, runRestore, type ExportDeps, type RestoreDeps, type RestoreResult } from '../backend/backup.ts';
import { backupFileName, formatFileSize } from '../core/backup.ts';
import { ask, byId } from './dom.ts';

export interface BackupViewDeps {
  /** null when no one is signed in. */
  exportDeps: () => ExportDeps | null;
  restoreDeps: () => RestoreDeps | null;
  /** Loads the list again after a restore. */
  refresh: () => void;
}

const recipesText = (n: number): string => (n === 1 ? '1 resepti' : `${n} reseptiä`);
const imagesText = (n: number): string => (n === 1 ? '1 kuva' : `${n} kuvaa`);
const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** The status line after a restore; othersFavorites: the file holds another user's favourites (not restored, decision 0012). */
export function restoreResultText(result: RestoreResult, total: number, othersFavorites = false): string {
  const parts = [result.error === null ? `Palautettiin ${recipesText(result.restored)}.` : `Palautettiin ${result.restored}/${total} reseptiä.`];
  if (result.withoutImage > 0) parts.push(`${recipesText(result.withoutImage)} palautettiin ilman kuvaa, koska kuva puuttui tiedostosta.`);
  if (result.favorites > 0) parts.push(`Suosikkeihisi palautettiin ${recipesText(result.favorites)}.`);
  if (result.favoritesFailed > 0) {
    parts.push(
      result.favoritesFailed === 1
        ? '1 suosikki jäi palauttamatta; merkitse se uudelleen sydämellä.'
        : `${result.favoritesFailed} suosikkia jäi palauttamatta; merkitse ne uudelleen sydämellä.`,
    );
  }
  if (othersFavorites) parts.push('Tiedoston suosikit ovat sen tehneen käyttäjän, joten niitä ei palautettu sinulle.');
  if (result.error !== null) parts.push(`Palautus keskeytyi: ${result.error} Palauta sama tiedosto uudelleen; jo palautetut ohitetaan.`);
  return parts.join(' ');
}

/** Shares the file (iOS: "Tallenna tiedostoihin"), or downloads it where sharing files is not offered. */
async function saveFile(file: File): Promise<void> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if ((error as Error).name !== 'AbortError') throw error; // AbortError: the user closed the sheet
    }
    return;
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

let reset: () => void = () => undefined;

/** Forgets the made file and any running work, e.g. when the user signs out. */
export function resetBackup(): void {
  reset();
}

export function setupBackup(deps: BackupViewDeps): void {
  const make = byId<HTMLButtonElement>('backup-make');
  const save = byId<HTMLButtonElement>('backup-save');
  const status = byId('backup-status');
  const restoreInput = byId<HTMLInputElement>('backup-restore-input');
  let file: File | null = null;
  /** Bumped by reset: the answer of work started before it is dropped. */
  let generation = 0;

  const setBusy = (busy: boolean): void => {
    make.disabled = busy;
    save.disabled = busy;
    restoreInput.disabled = busy;
  };

  reset = () => {
    generation += 1;
    file = null;
    save.hidden = true;
    status.textContent = '';
    setBusy(false);
  };

  make.addEventListener('click', () => {
    const exportDeps = deps.exportDeps();
    if (exportDeps === null) return;
    const started = ++generation;
    file = null;
    save.hidden = true;
    setBusy(true);
    status.textContent = 'Luetaan reseptejä…';
    const now = new Date();
    exportBackup(exportDeps, now, (done, total) => {
      if (started === generation && total > 0) status.textContent = `Haetaan kuvia ${done}/${total}…`;
    })
      .then((result) => {
        if (started !== generation) return;
        file = new File([result.bytes as Uint8Array<ArrayBuffer>], backupFileName(now), { type: 'application/zip' });
        status.textContent = `Varmuuskopio on valmis: ${recipesText(result.recipes)}, ${imagesText(result.images)}, ${formatFileSize(file.size)}. Tallenna se seuraavaksi.`;
        save.hidden = false;
      })
      .catch((error: unknown) => {
        if (started === generation) status.textContent = `Varmuuskopiota ei tehty: ${messageOf(error)}`;
      })
      .finally(() => {
        if (started === generation) setBusy(false);
      });
  });

  save.addEventListener('click', () => {
    if (file === null) return;
    saveFile(file).catch((error: unknown) => (status.textContent = `Tallennus ei onnistunut: ${messageOf(error)}`));
  });

  restoreInput.addEventListener('change', () => {
    const chosen = restoreInput.files?.[0];
    restoreInput.value = ''; // the same file can be chosen again (to continue an interrupted restore)
    const restoreDeps = deps.restoreDeps();
    if (!chosen || restoreDeps === null) return;
    const started = ++generation;
    const current = (): boolean => started === generation;
    setBusy(true);
    status.textContent = 'Luetaan varmuuskopiota…';
    void (async () => {
      try {
        const plan = await planRestore(restoreDeps, new Uint8Array(await chosen.arrayBuffer()));
        if (!current()) return;
        const invalid = plan.invalid > 0 ? ` ${recipesText(plan.invalid)} on vioittunut, eikä niitä voi palauttaa.` : '';
        if (plan.missing.length === 0) {
          status.textContent = `Kaikki tiedoston ${recipesText(plan.total)} ovat jo reseptikirjassa. Mitään ei palautettu.${invalid}`;
          return;
        }
        const question =
          `Tiedostossa on ${recipesText(plan.total)}, joista ${plan.missing.length} puuttuu reseptikirjasta.${invalid} ` +
          `Palautetaanko puuttuvat? Reseptikirjassa jo olevia reseptejä ei muuteta.`;
        status.textContent = '';
        if (!(await ask(question, `Palauta ${recipesText(plan.missing.length)}`, 'Peruuta')) || !current()) return;
        const result = await runRestore(restoreDeps, plan, (done, total) => {
          if (current()) status.textContent = `Palautetaan ${done}/${total}…`;
        });
        if (!current()) return;
        status.textContent = restoreResultText(result, plan.missing.length, plan.othersFavorites);
        if (result.restored > 0) deps.refresh();
      } catch (error) {
        if (current()) status.textContent = `Palautus ei onnistunut: ${messageOf(error)}`;
      } finally {
        if (current()) setBusy(false);
      }
    })();
  });
}
