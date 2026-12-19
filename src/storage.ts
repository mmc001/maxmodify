import type { Project, Mode } from "./model";
const db = new Promise<IDBDatabase>((resolve, reject) => {
  const req = indexedDB.open("MaxModify", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("projects");
  req.onerror = () => reject(req.error);
  req.onsuccess = () => resolve(req.result);
});
export async function store(mode: Mode, data?: Project) {
  const tx = (await db).transaction(
    "projects",
    data ? "readwrite" : "readonly",
  );
  const table = tx.objectStore("projects");
  const req = data ? table.put(data, mode) : table.get(mode);
  return new Promise<Project | undefined>((ok, fail) => {
    tx.oncomplete = () => ok(data ? undefined : req.result);
    tx.onabort = () => fail(tx.error);
  });
}
export function download(blob: Blob, file: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
