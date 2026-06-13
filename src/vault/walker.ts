export async function* walkVault(
  dir: FileSystemDirectoryHandle,
  prefix = '',
): AsyncGenerator<{ handle: FileSystemFileHandle; relativePath: string }> {
  for await (const [name, entry] of dir) {
    const path = prefix ? `${prefix}/${name}` : name
    if (entry.kind === 'directory') {
      yield* walkVault(entry as FileSystemDirectoryHandle, path)
    } else if (entry.kind === 'file' && name.endsWith('.md')) {
      yield { handle: entry as FileSystemFileHandle, relativePath: path }
    }
  }
}
