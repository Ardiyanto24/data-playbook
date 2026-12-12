import { resolvePackageRoot } from "../core/paths.js";
import { validateCatalog } from "../core/validator.js";
import {
  defaultIO,
  error,
  formatValidationIssues,
  heading,
  success,
  warn,
  type CommandIO,
} from "../ui/format.js";

export interface ValidateCommandOptions {
  catalogDir?: string;
  json?: boolean;
  io?: CommandIO;
}

export function runValidate(options: ValidateCommandOptions = {}): number {
  const io = options.io ?? defaultIO;
  const catalogDir =
    options.catalogDir ??
    process.env.DATA_PLAYBOOK_CATALOG ??
    resolvePackageRoot();
  const report = validateCatalog(catalogDir);

  if (options.json) {
    io.stdout(JSON.stringify(report, null, 2));
    return report.ok ? 0 : 1;
  }

  const lines: string[] = [
    heading("Catalog Validation"),
    `  Root: ${report.rootDir}`,
    `  Modules: ${report.moduleCount} | Presets: ${report.presetCount}`,
  ];

  if (report.warnings.length > 0) {
    lines.push("", warn(`${report.warnings.length} warning(s):`));
    lines.push(formatValidationIssues(report.warnings));
  }

  if (report.errors.length > 0) {
    lines.push("", error(`${report.errors.length} error(s):`));
    lines.push(formatValidationIssues(report.errors));
    io.stderr(lines.join("\n"));
    return 1;
  }

  lines.push("", success("Catalog is valid with 0 errors."));
  io.stdout(lines.join("\n"));
  return 0;
}
