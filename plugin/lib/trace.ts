import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export class Trace {
  dir: string; file: string;
  constructor(dir: string, public session: string) {
    this.dir = dir; mkdirSync(dir, { recursive: true });
    this.file = join(dir, "trace.jsonl");
  }
  write(rec: any) { appendFileSync(this.file, JSON.stringify({ ts: new Date().toISOString(), session: this.session, ...rec }) + "\n"); }
  json(name: string, obj: any) { writeFileSync(join(this.dir, name), JSON.stringify(obj, null, 2) + "\n"); }
}
