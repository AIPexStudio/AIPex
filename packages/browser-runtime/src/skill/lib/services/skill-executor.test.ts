import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listSkills: vi.fn(),
  readFile: vi.fn(),
  execute: vi.fn(),
}));

vi.mock("../storage/skill-storage", () => ({
  skillStorage: { listSkills: mocks.listSkills },
}));
vi.mock("../../../lib/vm/migration", () => ({ autoMigrate: vi.fn() }));
vi.mock("../../../lib/vm/quickjs-manager", () => ({
  quickjs: { initialize: vi.fn(), execute: mocks.execute },
}));
vi.mock("../../../lib/vm/skill-api", () => ({
  createSkillAPIBridge: () => ({}),
}));
vi.mock("../../../lib/vm/zenfs-manager", () => ({
  zenfs: {
    initialize: vi.fn(),
    getSkillPath: (id: string) => `/skills/${id}`,
    readFile: mocks.readFile,
  },
}));

import { SkillExecutor } from "./skill-executor";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.readFile.mockResolvedValue("example code");
  mocks.execute.mockResolvedValue("report");
});

it("honors disable and re-enable during the same session before reading scripts", async () => {
  const executor = new SkillExecutor();
  const skill = { id: "report", name: "report" };
  mocks.listSkills
    .mockResolvedValueOnce([{ ...skill, enabled: true }])
    .mockResolvedValueOnce([{ ...skill, enabled: false }])
    .mockResolvedValueOnce([{ ...skill, enabled: true }]);

  const run = () => executor.executeScript("report", "scripts/run.js");
  await expect(run()).resolves.toBe("report");
  await expect(run()).rejects.toThrow("Skill is disabled: report");
  expect(mocks.readFile).toHaveBeenCalledTimes(1);
  expect(mocks.execute).toHaveBeenCalledTimes(1);
  await expect(run()).resolves.toBe("report");
  expect(mocks.execute).toHaveBeenCalledTimes(2);
});

it("preserves script paths and arguments for legacy records without an enabled flag", async () => {
  mocks.listSkills.mockResolvedValue([{ name: "report", id: "old-id" }]);
  const executor = new SkillExecutor();
  await executor.executeScript("report", "scripts/run.js", { count: 2 });
  expect(mocks.readFile).toHaveBeenCalledWith(
    "/skills/old-id/scripts/run.js",
    "utf8",
  );
  expect(mocks.execute).toHaveBeenCalledWith(
    "example code",
    {
      skillId: "old-id",
      workingDir: "/skills/old-id",
      args: { count: 2 },
    },
    {},
  );
});
