import { readFileSync } from "node:fs";
import matter from "gray-matter";
import {
  DomainSchema,
  ModuleFrontmatterSchema,
  type Domain,
  type ModuleFrontmatter,
} from "./schema.js";

export interface TargetFragment {
  target: Domain;
  body: string;
  checklist: string[];
}

export interface ParsedModule {
  filePath: string;
  frontmatter: ModuleFrontmatter;
  fragments: TargetFragment[];
}

const TARGET_DIRECTIVE_RE = /^<!--\s*target:\s*([^\s>]+)\s*-->$/;
const CHECKLIST_DIRECTIVE_RE = /^<!--\s*checklist\s*-->$/;
const CHECKLIST_ITEM_RE = /^[-*]\s+(?:\[[ xX]\]\s+)?(.+)$/;
const FENCE_RE = /^(`{3,}|~{3,})/;

function updateFenceState(line: string, activeFence: string | null): string | null {
  const trimmed = line.trimStart();
  const match = FENCE_RE.exec(trimmed);
  if (!match) {
    return activeFence;
  }
  const marker = match[1]!;
  if (activeFence === null) {
    return marker;
  }
  if (trimmed.startsWith(activeFence[0]!.repeat(activeFence.length)) && trimmed.trim() === marker) {
    return null;
  }
  return activeFence;
}

function splitBodyAndChecklist(
  content: string,
  filePath: string,
  target: Domain,
): TargetFragment {
  const lines = content.split("\n");
  const bodyLines: string[] = [];
  const checklist: string[] = [];

  let activeFence: string | null = null;
  let inChecklist = false;

  for (const line of lines) {
    const trimmed = line.trim();

    if (!inChecklist) {
      activeFence = updateFenceState(line, activeFence);
      if (activeFence === null && CHECKLIST_DIRECTIVE_RE.test(trimmed)) {
        inChecklist = true;
        continue;
      }
      bodyLines.push(line);
      continue;
    }

    if (trimmed === "") {
      continue;
    }
    const itemMatch = CHECKLIST_ITEM_RE.exec(trimmed);
    if (!itemMatch) {
      throw new Error(
        `Invalid checklist line in ${filePath} (target: ${target}): "${trimmed}"`,
      );
    }
    checklist.push(itemMatch[1]!.trim());
  }

  const body = bodyLines.join("\n").trim();
  if (body.length === 0) {
    throw new Error(`Empty content block in ${filePath} (target: ${target})`);
  }

  return { target, body, checklist };
}

function splitTargetSections(
  content: string,
  filePath: string,
): Array<{ target: Domain; raw: string }> {
  const lines = content.split("\n");
  const sections: Array<{ target: Domain; lines: string[] }> = [];
  const seenTargets = new Set<Domain>();
  const preambleLines: string[] = [];

  let activeFence: string | null = null;
  let current: { target: Domain; lines: string[] } | null = null;

  for (const line of lines) {
    activeFence = updateFenceState(line, activeFence);
    const targetMatch = activeFence === null ? TARGET_DIRECTIVE_RE.exec(line.trim()) : null;

    if (targetMatch) {
      const rawTarget = targetMatch[1]!;
      const parsedTarget = DomainSchema.safeParse(rawTarget);
      if (!parsedTarget.success) {
        throw new Error(`Unknown target domain "${rawTarget}" in ${filePath}`);
      }
      const target = parsedTarget.data;
      if (seenTargets.has(target)) {
        throw new Error(`Duplicate target block "${target}" in ${filePath}`);
      }
      seenTargets.add(target);
      current = { target, lines: [] };
      sections.push(current);
      continue;
    }

    if (current) {
      current.lines.push(line);
    } else {
      preambleLines.push(line);
    }
  }

  if (sections.length > 0 && preambleLines.join("\n").trim().length > 0) {
    throw new Error(`Unexpected content before first <!-- target: ... --> block in ${filePath}`);
  }

  return sections.map((section) => ({
    target: section.target,
    raw: section.lines.join("\n"),
  }));
}

export function parseModuleContent(rawContent: string, filePath: string): ParsedModule {
  const normalized = rawContent.replace(/\r\n/g, "\n");
  let parsedMatter: matter.GrayMatterFile<string>;

  try {
    parsedMatter = matter(normalized);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse YAML frontmatter in ${filePath}: ${message}`);
  }

  const frontmatterResult = ModuleFrontmatterSchema.safeParse(parsedMatter.data);
  if (!frontmatterResult.success) {
    const details = frontmatterResult.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid frontmatter in ${filePath}: ${details}`);
  }

  const frontmatter = frontmatterResult.data;
  const targetSections = splitTargetSections(parsedMatter.content, filePath);

  if (targetSections.length === 0) {
    if (frontmatter.domain === "bridge") {
      throw new Error(
        `Bridge module ${filePath} must declare at least one <!-- target: ... --> block`,
      );
    }
    return {
      filePath,
      frontmatter,
      fragments: [splitBodyAndChecklist(parsedMatter.content, filePath, frontmatter.domain)],
    };
  }

  return {
    filePath,
    frontmatter,
    fragments: targetSections.map((section) =>
      splitBodyAndChecklist(section.raw, filePath, section.target),
    ),
  };
}

export function parseModuleFile(filePath: string): ParsedModule {
  return parseModuleContent(readFileSync(filePath, "utf8"), filePath);
}
