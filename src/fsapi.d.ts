// Augments TypeScript's built-in DOM lib with File System Access API members
// that are not yet included in the standard lib.

interface FileSystemDirectoryHandle {
  [Symbol.asyncIterator](): AsyncIterableIterator<[string, FileSystemHandle]>
  entries(): AsyncIterableIterator<[string, FileSystemHandle]>
  values(): AsyncIterableIterator<FileSystemHandle>
  keys(): AsyncIterableIterator<string>
  queryPermission(descriptor: { mode: 'read' | 'readwrite' }): Promise<PermissionState>
  requestPermission(descriptor: { mode: 'read' | 'readwrite' }): Promise<PermissionState>
}

interface Window {
  showDirectoryPicker(options?: { mode?: 'read' | 'readwrite'; startIn?: string }): Promise<FileSystemDirectoryHandle>
  showOpenFilePicker(options?: Record<string, unknown>): Promise<FileSystemFileHandle[]>
  showSaveFilePicker(options?: Record<string, unknown>): Promise<FileSystemFileHandle>
}
