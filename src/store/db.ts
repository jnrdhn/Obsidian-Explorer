import { openDB, type IDBPDatabase } from 'idb'
import type { AppSettings } from '../types'

const DB_NAME = 'thoughtwalker'
const DB_VERSION = 1

interface ThoughtWalkerDB {
  vaultHandles: {
    key: string
    value: FileSystemDirectoryHandle
  }
  settings: {
    key: string
    value: AppSettings
  }
}

let dbPromise: Promise<IDBPDatabase<ThoughtWalkerDB>> | null = null

function getDB(): Promise<IDBPDatabase<ThoughtWalkerDB>> {
  if (!dbPromise) {
    dbPromise = openDB<ThoughtWalkerDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        db.createObjectStore('vaultHandles')
        db.createObjectStore('settings')
      },
    })
  }
  return dbPromise
}

export async function saveVaultHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  const db = await getDB()
  await db.put('vaultHandles', handle, 'primary')
}

export async function loadVaultHandle(): Promise<FileSystemDirectoryHandle | null> {
  const db = await getDB()
  return (await db.get('vaultHandles', 'primary')) ?? null
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await getDB()
  await db.put('settings', settings, 'app')
}

export async function loadSettings(): Promise<AppSettings | null> {
  const db = await getDB()
  return (await db.get('settings', 'app')) ?? null
}
