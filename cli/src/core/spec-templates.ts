import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { DOMAIN_META } from "./groups.js";
import { getPackagePaths } from "./paths.js";
import {
  PROJECT_SPEC_FILENAME,
  SPEC_DOMAINS,
  getSpecFilename,
  isSpecDomain,
  type Domain,
  type SpecDomain,
} from "./schema.js";

export interface WriteSpecTemplatesOptions {
  projectRoot: string;
  specDir?: string;
  outDir?: string;
  domains?: readonly Domain[];
  projectName?: string;
  force?: boolean;
  templatesDir?: string;
}

export interface SpecTemplateWriteResult {
  specDirPath: string;
  created: string[];
  overwritten: string[];
  skipped: string[];
}

export function normalizeSpecDir(specDir?: string): string {
  const posix = (specDir ?? "docs/spec")
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/\/+$/, "");
  return posix.length > 0 ? posix : "docs/spec";
}

function normalizeOutDirForTemplate(outDir?: string): string {
  const posix = (outDir ?? "docs/guide")
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/\/+$/, "");
  return posix.length > 0 ? posix : "docs/guide";
}

function renderTemplate(raw: string, replacements: Record<string, string>): string {
  let rendered = raw.replace(/\r\n/g, "\n");
  for (const [token, value] of Object.entries(replacements)) {
    rendered = rendered.split(token).join(value);
  }
  return rendered.endsWith("\n") ? rendered : `${rendered}\n`;
}

export function resolveActiveSpecDomains(domains?: readonly Domain[]): SpecDomain[] {
  if (!domains || domains.length === 0) {
    return [...SPEC_DOMAINS];
  }
  const activeSet = new Set<Domain>(domains);
  return SPEC_DOMAINS.filter((d) => activeSet.has(d) && isSpecDomain(d));
}

export function writeSpecTemplates(options: WriteSpecTemplatesOptions): SpecTemplateWriteResult {
  const resolvedRoot = resolve(options.projectRoot);
  const specDir = normalizeSpecDir(options.specDir);
  const outDir = normalizeOutDirForTemplate(options.outDir);
  const specDirPath = resolve(resolvedRoot, specDir);
  const projectName = options.projectName ?? basename(resolvedRoot);
  const specTemplatesDir = options.templatesDir
    ? join(resolve(options.templatesDir), "spec")
    : getPackagePaths().specTemplatesDir;

  const activeSpecDomains = resolveActiveSpecDomains(options.domains);
  const specIndexLinks = activeSpecDomains
    .map((domain) => {
      const specFile = getSpecFilename(domain);
      const guideFile = DOMAIN_META[domain].guideFile;
      return `- [${specFile}](./${specFile}) <-> \`${outDir}/${guideFile}\` (${DOMAIN_META[domain].label})`;
    })
    .join("\n");

  const replacements: Record<string, string> = {
    "{{PROJECT_NAME}}": projectName,
    "{{OUT_DIR}}": outDir,
    "{{SPEC_DIR}}": specDir,
    "{{SPEC_INDEX_LINKS}}":
      specIndexLinks.length > 0
        ? specIndexLinks
        : "- *(tidak ada domain data inti aktif — hanya panduan aturan)*",
  };

  mkdirSync(specDirPath, { recursive: true });

  const filesToWrite: Array<{ templateName: string; targetName: string }> = [
    { templateName: `${PROJECT_SPEC_FILENAME}.tmpl`, targetName: PROJECT_SPEC_FILENAME },
    ...activeSpecDomains.map((domain) => {
      const filename = getSpecFilename(domain);
      return { templateName: `${filename}.tmpl`, targetName: filename };
    }),
  ];

  const created: string[] = [];
  const overwritten: string[] = [];
  const skipped: string[] = [];

  for (const item of filesToWrite) {
    const targetPath = join(specDirPath, item.targetName);
    const existed = existsSync(targetPath);
    if (existed && !options.force) {
      skipped.push(targetPath);
      continue;
    }

    const templatePath = join(specTemplatesDir, item.templateName);
    const raw = readFileSync(templatePath, "utf8");
    const content = renderTemplate(raw, replacements);
    writeFileSync(targetPath, content, "utf8");

    if (existed) {
      overwritten.push(targetPath);
    } else {
      created.push(targetPath);
    }
  }

  return { specDirPath, created, overwritten, skipped };
}
