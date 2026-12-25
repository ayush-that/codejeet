import fs from "fs/promises";
import path from "path";

/** Skip the write when the bytes already match so watchers do not reparse the file. */
export async function writeIfChanged(filePath: string, contents: string): Promise<boolean> {
  try {
    if ((await fs.readFile(filePath, "utf8")) === contents) return false;
  } catch {
    // The file is not there yet.
  }
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, contents);
  return true;
}
