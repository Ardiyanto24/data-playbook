import { z } from "zod";

export const DOMAINS = [
  "ingestion",
  "warehouse",
  "serving",
  "consumption",
  "orchestration",
  "observability",
  "git",
  "ops",
] as const;
export const DomainSchema = z.enum(DOMAINS);
export type Domain = z.infer<typeof DomainSchema>;

export const SPEC_DOMAINS = [
  "ingestion",
  "warehouse",
  "serving",
  "consumption",
  "orchestration",
  "observability",
] as const;
export const SpecDomainSchema = z.enum(SPEC_DOMAINS);
export type SpecDomain = z.infer<typeof SpecDomainSchema>;

export const MODULE_DOMAINS = [...DOMAINS, "bridge"] as const;
export const ModuleDomainSchema = z.enum(MODULE_DOMAINS);
export type ModuleDomain = z.infer<typeof ModuleDomainSchema>;

export const PROJECT_SPEC_FILENAME = "PROJECT_SPEC.md";

export const DOMAIN_GUIDE_FILES: Readonly<Record<Domain, string>> = {
  ingestion: "INGESTION_GUIDE.md",
  warehouse: "WAREHOUSE_GUIDE.md",
  serving: "SERVING_GUIDE.md",
  consumption: "CONSUMPTION_GUIDE.md",
  orchestration: "ORCHESTRATION_GUIDE.md",
  observability: "OBSERVABILITY_GUIDE.md",
  git: "GIT_GUIDE.md",
  ops: "OPS_GUIDE.md",
};

export const DOMAIN_SPEC_FILES: Readonly<Record<SpecDomain, string>> = {
  ingestion: "INGESTION_SPEC.md",
  warehouse: "WAREHOUSE_SPEC.md",
  serving: "SERVING_SPEC.md",
  consumption: "CONSUMPTION_SPEC.md",
  orchestration: "ORCHESTRATION_SPEC.md",
  observability: "OBSERVABILITY_SPEC.md",
};

const SPEC_DOMAIN_SET = new Set<string>(SPEC_DOMAINS);

export function isSpecDomain(domain: Domain): domain is SpecDomain {
  return SPEC_DOMAIN_SET.has(domain);
}

export function getGuideFilename(domain: Domain): string {
  return DOMAIN_GUIDE_FILES[domain];
}

export function getSpecFilename(domain: SpecDomain): string {
  return DOMAIN_SPEC_FILES[domain];
}

const ModuleIdSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9][a-z0-9/_-]*$/, "Module ID must use lowercase letters, numbers, '/', '_', or '-'");

const TagOrIdSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9][a-z0-9/:_-]*$/, "Reference must be a valid module ID or capability tag");

const SlugSchema = z
  .string()
  .min(1)
  .regex(/^[a-z0-9][a-z0-9_-]*$/, "Identifier must use lowercase letters, numbers, '_' or '-'");

export const ModuleFrontmatterSchema = z
  .object({
    id: ModuleIdSchema,
    domain: ModuleDomainSchema,
    group: z.string().min(1),
    title: z.string().min(1),
    description: z.string().min(1),
    order: z.number().int().min(0),
    provides: z.array(TagOrIdSchema).default([]),
    requires: z.array(TagOrIdSchema).default([]),
    conflicts: z.array(TagOrIdSchema).default([]),
    auto_include: z.array(ModuleIdSchema).default([]),
  })
  .strict();

export type ModuleFrontmatter = z.infer<typeof ModuleFrontmatterSchema>;

const UniqueDomainsSchema = z
  .array(DomainSchema)
  .min(1)
  .refine((items) => new Set(items).size === items.length, {
    message: "Domains must not contain duplicates",
  });

export const PresetSchema = z
  .object({
    id: SlugSchema,
    title: z.string().min(1),
    description: z.string().min(1),
    domains: UniqueDomainsSchema,
    modules: z.array(ModuleIdSchema).min(1),
  })
  .strict();

export type PresetConfig = z.infer<typeof PresetSchema>;

export const GuidesManifestSchema = z
  .object({
    schemaVersion: z.literal(1),
    catalogVersion: z.string().min(1),
    outDir: z.string().min(1),
    specDir: z.string().min(1).default("docs/spec"),
    domains: UniqueDomainsSchema,
    preset: SlugSchema.nullable(),
    selected: z.array(ModuleIdSchema),
    resolved: z.array(ModuleIdSchema).min(1),
  })
  .strict();

export type GuidesManifest = z.infer<typeof GuidesManifestSchema>;
