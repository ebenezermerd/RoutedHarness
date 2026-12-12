// Signals read from the run itself. They only ever raise or hold a tier, never lower a floor.
export class Signals {
  failedCommands = 0; failingTests = 0; noProgressTurns = 0; cleanTurns = 0;
  editCounts = new Map<string, number>(); sensitive = new Set<string>();
  private turnHadProgress = false; private turnHadSignal = false;
  constructor(private floors: { name: string; path_regex: string }[], private cfg: any) {}

  noteText(text: string) { this.scanPaths(text); }
  private scanPaths(s: string) {
    for (const f of this.floors) if (new RegExp(f.path_regex, "i").test(s)) this.sensitive.add(f.name);
  }
  onToolCall(name: string, input: any) {
    const p = input?.path ?? input?.file_path ?? "";
    if (p) this.scanPaths(String(p));
    if (name === "bash" && input?.command) this.scanPaths(String(input.command));
    if (name === "edit" || name === "write") {
      this.turnHadProgress = true;
      const n = (this.editCounts.get(p) ?? 0) + 1; this.editCounts.set(p, n);
    }
  }
  onToolResult(name: string, isError: boolean, text: string) {
    if (name === "bash") {
      if (isError || /exit code:? [1-9]|command not found|Traceback \(most recent/i.test(text)) { this.failedCommands++; this.turnHadSignal = true; }
      if (/(\d+) failed|FAILED|AssertionError|FAIL:|tests? failed/i.test(text)) { this.failingTests++; this.turnHadSignal = true; }
    }
  }
  get repeatedEdits() { let m = 0; for (const v of this.editCounts.values()) m = Math.max(m, v); return m; }
  // Called at turn end. Returns the number of active signals this turn.
  endTurn(): number {
    this.noProgressTurns = this.turnHadProgress ? 0 : this.noProgressTurns + 1;
    let active = 0;
    if (this.cfg.failed_command && this.turnHadSignal && this.failedCommands > 0) active++;
    if (this.cfg.failing_tests && this.turnHadSignal && this.failingTests > 0) active++;
    if (this.repeatedEdits >= this.cfg.same_file_edited_times) active++;
    if (this.noProgressTurns >= this.cfg.no_progress_turns) active++;
    this.cleanTurns = active === 0 ? this.cleanTurns + 1 : 0;
    this.turnHadProgress = false; this.turnHadSignal = false;
    return active;
  }
}
