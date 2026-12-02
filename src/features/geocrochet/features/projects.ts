const databaseName = 'fontex-geocrochet'
const storeName = 'projects'

export interface SavedProject<Settings extends object = object> {
  id: string
  name: string
  settings: Settings
  updatedAt: string
}

export interface ProjectInput<Settings extends object = object> {
  id?: string
  name: string
  settings: Settings
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(storeName, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir el almacenamiento de GeoCrochet.'))
  })
}

async function accessStore<Result>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<Result>,
): Promise<Result> {
  const database = await openDatabase()
  try {
    return await new Promise<Result>((resolve, reject) => {
      const transaction = database.transaction(storeName, mode)
      const request = operation(transaction.objectStore(storeName))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error ?? request.error ?? new Error('Se canceló la operación de almacenamiento.'))
    })
  } finally {
    database.close()
  }
}

export async function saveProject<Settings extends object>(
  input: ProjectInput<Settings>,
): Promise<SavedProject<Settings>> {
  const name = input.name.trim()
  if (!name) throw new Error('Escribe un nombre para el proyecto.')

  const project: SavedProject<Settings> = {
    id: input.id ?? crypto.randomUUID(),
    name,
    settings: input.settings,
    updatedAt: new Date().toISOString(),
  }
  await accessStore('readwrite', store => store.put(project))
  return project
}

export async function listProjects<Settings extends object = object>(): Promise<SavedProject<Settings>[]> {
  const projects: SavedProject<Settings>[] = await accessStore('readonly', store => store.getAll() as IDBRequest<SavedProject<Settings>[]>)
  return projects.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
}

export async function loadProject<Settings extends object = object>(id: string): Promise<SavedProject<Settings> | undefined> {
  return accessStore('readonly', store => store.get(id) as IDBRequest<SavedProject<Settings> | undefined>)
}

export async function deleteProject(id: string): Promise<void> {
  await accessStore('readwrite', store => store.delete(id))
}

export interface ProjectDocument<Settings extends object = object> {
  format: 'fontex-geocrochet'
  version: 1
  name: string
  settings: Settings
}

export function parseProject(text: string): ProjectDocument {
  const parsed: unknown = JSON.parse(text)
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed) ||
      !('format' in parsed) || parsed.format !== 'fontex-geocrochet' ||
      !('version' in parsed) || parsed.version !== 1 ||
      !('name' in parsed) || typeof parsed.name !== 'string' || !parsed.name.trim() ||
      !('settings' in parsed) || typeof parsed.settings !== 'object' || parsed.settings === null || Array.isArray(parsed.settings)) {
    throw new Error('El archivo no corresponde a un proyecto Fontex GeoCrochet compatible.')
  }
  return { format: parsed.format, version: parsed.version, name: parsed.name, settings: parsed.settings }
}
