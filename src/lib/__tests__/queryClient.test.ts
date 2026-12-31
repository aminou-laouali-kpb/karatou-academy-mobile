import { persistQueryClientRestore, persistQueryClientSubscribe } from '@tanstack/react-query-persist-client';
import { AppState } from 'react-native';

import {
  eraseQueryCache,
  flushQueryCache,
  PERSIST_MAX_AGE,
  PERSIST_THROTTLE_MS,
  queryClient,
  queryPersister,
  shouldPersistQuery,
} from '../queryClient';
import { storage } from '../storage';

const KEY = 'REACT_QUERY_OFFLINE_CACHE';
const options = {
  queryClient,
  persister: queryPersister,
  buster: 'v1',
  dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery },
};
const saved = () => storage.getString(KEY) ?? '';

let stop: () => void = () => undefined;
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  stop();
  queryClient.clear();
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
  storage.remove(KEY);
});

describe('cache persisté', () => {
  it('sans modification en attente, n’écrase pas le cache du téléphone (app pas encore relue)', () => {
    storage.set(KEY, 'cache précédent');
    flushQueryCache();
    expect(saved()).toBe('cache précédent');
  });

  it('espace les écritures', () => {
    const set = jest.spyOn(storage, 'set');
    stop = persistQueryClientSubscribe(options);
    for (let n = 0; n < 10; n += 1) queryClient.setQueryData(['progress', 'u1'], [n]);
    jest.advanceTimersByTime(PERSIST_THROTTLE_MS - 1);
    expect(set).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(set).toHaveBeenCalledTimes(1);
    expect(saved()).toContain('[9]');
    set.mockRestore();
  });

  it('une leçon téléchargée est écrite tout de suite et se rouvre au lancement suivant, hors ligne', async () => {
    stop = persistQueryClientSubscribe(options);
    const body = { body: { title: 'Leçon' }, bodyLang: 'fr' };
    queryClient.setQueryData(['lesson', 'l1', 'fr'], body);
    flushQueryCache();
    expect(saved()).toContain('Leçon');

    // App tuée avant l'écriture différée, puis relancée.
    stop();
    queryClient.getQueryCache().clear();
    await persistQueryClientRestore({ ...options, maxAge: Infinity });
    expect(queryClient.getQueryData(['lesson', 'l1', 'fr'])).toEqual(body);
  });
});

it('une leçon téléchargée s’ouvre encore après deux mois sans lancer l’app', async () => {
  stop = persistQueryClientSubscribe(options);
  queryClient.setQueryData(['lesson', 'l1', 'fr'], { bodyLang: 'fr' });
  flushQueryCache();
  stop();
  queryClient.getQueryCache().clear();
  jest.setSystemTime(Date.now() + 60 * 24 * 60 * 60 * 1000);
  await persistQueryClientRestore({ ...options, maxAge: PERSIST_MAX_AGE });
  expect(queryClient.getQueryData(['lesson', 'l1', 'fr'])).toEqual({ bodyLang: 'fr' });
});

it('effacer le cache : un enregistrement en attente ne ramène pas l’ancien contenu', () => {
  stop = persistQueryClientSubscribe(options);
  queryClient.setQueryData(['lesson', 'l1', 'fr'], { titre: 'Illisible' });
  // Écran d'erreur affiché : plus rien n'écoute le cache.
  stop();
  eraseQueryCache();
  jest.advanceTimersByTime(PERSIST_THROTTLE_MS);
  expect(saved()).not.toContain('Illisible');
  expect(queryClient.getQueryCache().getAll()).toEqual([]);
});

describe('passage en arrière-plan', () => {
  it('écrit ce qui attend : l’app peut être tuée ensuite', () => {
    const handlers: ((state: string) => void)[] = [];
    const add = jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, handler) => {
      handlers.push(handler as (state: string) => void);
      return { remove: jest.fn() } as never;
    });
    jest.isolateModules(() => {
      // Module neuf, même AppState : on capte l'écouteur posé au chargement.
      jest.doMock('react-native', () => ({ AppState, Platform: { OS: 'android' } }));
      const fresh = jest.requireActual<typeof import('../queryClient')>('../queryClient');
      const { storage: disk } = jest.requireActual<typeof import('../storage')>('../storage');
      void fresh.queryPersister.persistClient({
        buster: 'v1',
        timestamp: 1,
        clientState: { mutations: [], queries: [] },
      });
      handlers.forEach((handler) => handler('inactive'));
      expect(disk.getString(KEY)).toBeUndefined();
      handlers.forEach((handler) => handler('background'));
      expect(disk.getString(KEY)).toContain('"buster":"v1"');
    });
    jest.dontMock('react-native');
    add.mockRestore();
  });
});
