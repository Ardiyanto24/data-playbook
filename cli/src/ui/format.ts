import pc from "picocolors";
import type { ResolutionError } from "../core/resolver.js";
import type { ValidationIssue } from "../core/validator.js";

export interface CommandIO {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

export const defaultIO: CommandIO = {
  stdout: (text) => process.stdout.write(`${text}\n`),
  stderr: (text) => process.stderr.write(`${text}\n`),
};

export function heading(title: string): string {
  return pc.bold(pc.cyan(title));
}

export function subheading(title: string): string {
  return pc.bold(title);
}

export function success(text: string): string {
  return `${pc.green("✓")} ${text}`;
}

export function info(text: string): string {
  return `${pc.blue("i")} ${text}`;
}

export function warn(text: string): string {
  return `${pc.yellow("!")} ${text}`;
}

export function error(text: string): string {
  return `${pc.red("✗")} ${text}`;
}

export function dim(text: string): string {
  return pc.dim(text);
}

export function formatResolutionErrors(errors: readonly ResolutionError[]): string {
  return errors.map((e) => `  ${pc.red("•")} [${e.code}] ${e.message}`).join("\n");
}

export function formatValidationIssues(issues: readonly ValidationIssue[]): string {
  return issues
    .map((issue) => {
      const badge = issue.severity === "error" ? pc.red("ERROR") : pc.yellow("WARN");
      return `  ${badge} [${issue.code}] ${issue.filePath}\n    ${issue.message}`;
    })
    .join("\n");
}
