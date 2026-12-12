import { describe, expect, it } from "vitest";
import { parseModuleContent } from "../src/core/parser.js";

describe("parser", () => {
  it("parses single-target module and ignores directives inside code fences", () => {
    const raw = `---
id: ingestion/engine/test
domain: ingestion
group: engine
title: Test Engine
description: Deskripsi uji
order: 10
---

## Contoh Fenced Directive
\`\`\`md
<!-- target: ops -->
<!-- checklist -->
- [ ] Bukan checklist
\`\`\`

<!-- checklist -->
- [ ] Item checklist pertama
- [ ] Item checklist kedua
`;
    const parsed = parseModuleContent(raw, "test.md");
    expect(parsed.fragments).toHaveLength(1);
    expect(parsed.fragments[0]?.target).toBe("ingestion");
    expect(parsed.fragments[0]?.body).toContain("<!-- target: ops -->");
    expect(parsed.fragments[0]?.checklist).toEqual([
      "Item checklist pertama",
      "Item checklist kedua",
    ]);
  });

  it("parses multi-target bridge modules and rejects bridge without targets", () => {
    const bridge = `---
id: bridges/quality/test
domain: bridge
group: quality
title: Test Bridge
description: Bridge uji
order: 10
---

<!-- target: ingestion -->
## Cek Ingestion
Isi ingestion.

<!-- checklist -->
- [ ] Cek A

<!-- target: warehouse -->
## Cek Warehouse
Isi warehouse.

<!-- checklist -->
- [ ] Cek B
`;
    const parsed = parseModuleContent(bridge, "bridge.md");
    expect(parsed.fragments.map((f) => f.target)).toEqual(["ingestion", "warehouse"]);

    const invalidBridge = `---
id: bridges/quality/bad
domain: bridge
group: quality
title: Bad Bridge
description: Tanpa target
order: 10
---

## Konten Tanpa Target
`;
    expect(() => parseModuleContent(invalidBridge, "bad.md")).toThrow(/must declare at least one/);
  });

  it("rejects unknown target domain or duplicate target", () => {
    const badTarget = `---
id: ingestion/test
domain: ingestion
group: test
title: Bad
description: Bad
order: 10
---
<!-- target: frontend -->
## Wrong Domain
`;
    expect(() => parseModuleContent(badTarget, "bad-target.md")).toThrow(/Unknown target domain/);
  });
});
