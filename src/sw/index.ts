import type { Entry } from './policy'

export interface CacheIndex {
  get(url: string): Promise<Entry | undefined>
  list(cache: string): Promise<Entry[]>
  put(entry: Entry): Promise<void>
  delete(url: string): Promise<void>
}

export function openIndex(): CacheIndex {
  let db: Promise<IDBDatabase> | undefined
  async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
    db ??= new Promise((resolve, reject) => {
      const request = indexedDB.open('idiomas-sw', 1)
      request.onupgradeneeded = () => {
        request.result.createObjectStore('lru', { keyPath: 'url' }).createIndex('cache', 'cache')
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const connection = await db
    return new Promise<T>((resolve, reject) => {
      const transaction = connection.transaction('lru', mode)
      const request = action(transaction.objectStore('lru'))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error)
    })
  }

  return {
    get: url => run('readonly', store => store.get(url)),
    list: cache => run('readonly', store => store.index('cache').getAll(cache)),
    put: async entry => { await run('readwrite', store => store.put(entry)) },
    delete: async url => { await run('readwrite', store => store.delete(url)) },
  }
}
