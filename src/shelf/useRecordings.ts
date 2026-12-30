import { useCallback, useEffect, useState } from 'react';
import { pickRecording } from '../core/recordings';
import { deleteRecording, listRecordings, saveRecording, type SavedRecording } from './recordings';

/** The voices recorded for one story. `ready` turns true once they are known. */
export function useRecordings(story: string) {
  const [all, setAll] = useState<SavedRecording[] | null>(null);

  useEffect(() => {
    let mounted = true;
    listRecordings(story).catch(e => {
      console.warn('Could not read the recordings', e);
      return [];
    }).then(found => { if (mounted) setAll(found); });
    return () => { mounted = false; };
  }, [story]);

  const find = useCallback((line: string, language: string) => pickRecording(all ?? [], line, language), [all]);

  const drop = async (old: SavedRecording[]) => {
    for (const r of old) await deleteRecording(r).catch(e => console.warn('Could not delete a recording', e));
  };

  const save = useCallback(async (line: string, scope: string, source: string) => {
    const fresh = await saveRecording(story, { line, scope, stamp: Date.now() }, source);
    const old = (all ?? []).filter(r => r.line === line && r.scope === scope);
    setAll([...(all ?? []).filter(r => !old.includes(r)), fresh]);
    await drop(old);
  }, [all, story]);

  const remove = useCallback(async (recording: SavedRecording) => {
    const old = (all ?? []).filter(r => r.line === recording.line && r.scope === recording.scope);
    setAll((all ?? []).filter(r => !old.includes(r)));
    await drop(old);
  }, [all]);

  return { ready: all !== null, find, save, remove };
}

export type Recordings = ReturnType<typeof useRecordings>;
