import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSchema } from '../types.js';

export class JsonDatabase {
  private readonly filePath: string;
  private readonly seedFactory: () => DatabaseSchema;
  private writeQueue: Promise<unknown> = Promise.resolve();

  constructor(filePath: string, seedFactory: () => DatabaseSchema) {
    this.filePath = filePath;
    this.seedFactory = seedFactory;
    this.ensureInitialized();
  }

  private ensureInitialized(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.filePath)) {
      this.writeAtomic(this.seedFactory());
    }
  }

  private readSync(): DatabaseSchema {
    this.ensureInitialized();
    const raw = fs.readFileSync(this.filePath, 'utf-8');
    return JSON.parse(raw) as DatabaseSchema;
  }

  private writeAtomic(data: DatabaseSchema): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    data.meta.updatedAt = new Date().toISOString();
    const tmpPath = `${this.filePath}.tmp-${process.pid}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;
    const serialized = JSON.stringify(data, null, 2);
    fs.writeFileSync(tmpPath, serialized, 'utf-8');
    fs.renameSync(tmpPath, this.filePath);
  }

  async read(): Promise<DatabaseSchema> {
    await this.writeQueue;
    return this.readSync();
  }

  async mutate<T>(updater: (db: DatabaseSchema) => T | Promise<T>): Promise<T> {
    const run = async (): Promise<T> => {
      const current = this.readSync();
      const result = await updater(current);
      this.writeAtomic(current);
      return result;
    };

    const next = this.writeQueue.then(run, run);
    this.writeQueue = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }
}
