import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PACKAGE_NAME = "data-playbook";

export interface PackagePaths {
  root: string;
  modulesDir: string;
  presetsDir: string;
  templatesDir: string;
  specTemplatesDir: string;
  packageJsonPath: string;
}

function isDataPlaybookRoot(dir: string): boolean {
  const pkgPath = join(dir, "package.json");
  if (!existsSync(pkgPath)) {
    return false;
  }

  try {
    const parsed = JSON.parse(readFileSync(pkgPath, "utf8")) as { name?: unknown };
    return parsed.name === PACKAGE_NAME;
  } catch {
    return false;
  }
}

export function resolvePackageRoot(fromUrl: string = import.meta.url): string {
  let current = dirname(fileURLToPath(fromUrl));

  while (true) {
    if (isDataPlaybookRoot(current)) {
      return current;
    }

    const parent = resolve(current, "..");
    if (parent === current) {
      throw new Error(`Could not locate ${PACKAGE_NAME} package root from ${fromUrl}`);
    }
    current = parent;
  }
}

export function getPackagePaths(rootDir: string = resolvePackageRoot()): PackagePaths {
  const root = resolve(rootDir);
  const templatesDir = join(root, "templates");
  return {
    root,
    modulesDir: join(root, "modules"),
    presetsDir: join(root, "presets"),
    templatesDir,
    specTemplatesDir: join(templatesDir, "spec"),
    packageJsonPath: join(root, "package.json"),
  };
}
