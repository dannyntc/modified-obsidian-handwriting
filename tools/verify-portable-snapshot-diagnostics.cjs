const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("tools/portable-snapshot-source.js", "utf8");
const bundle = fs.readFileSync("main.js", "utf8");

class TFile {
  constructor(path, content = "") {
    this.path = path;
    this.extension = path.split(".").pop();
    this.content = content;
    this.stat = { mtime: 0 };
  }
}

const notices = [];
const context = {
  S: { TFile, Notice: message => notices.push(message) },
  I: {
    pageIdOf: () => "page-123",
    inkPresence: () => "ink",
    ensureLoaded: async () => {},
    generation: () => 1,
    strokes: () => [],
  },
  EE: () => "",
  window: {},
  requestAnimationFrame: callback => callback(),
  btoa: value => Buffer.from(value, "binary").toString("base64"),
  setTimeout,
  clearTimeout,
  console,
};

vm.runInNewContext(`${source}\nthis.PortableSnapshots=HandwritingPortableSnapshots;`, context);

const file = new TFile("folder/Meeting notes.md", "# Meeting notes\nPrivate note text");
const vault = {
  getAbstractFileByPath: path => path === file.path ? file : null,
  getFiles: () => [file],
  getMarkdownFiles: () => [file],
  cachedRead: async target => target.content,
};

(async () => {
  const manager = new context.PortableSnapshots({ vault }, { now: () => 123456 });
  manager.capture = async () => {
    throw new Error("renderer unavailable on iPad");
  };

  await manager.run(file.path, "open").catch(() => {});

  const report = manager.latestErrorText();
  if (!report) throw new Error("a failed snapshot update did not retain a report");
  if (!report.includes("stage: render")) throw new Error(`report did not identify render stage: ${report}`);
  if (!report.includes("reason: open")) throw new Error(`report did not identify trigger: ${report}`);
  if (!report.includes("renderer unavailable on iPad")) throw new Error(`report omitted the actual error: ${report}`);
  if (!report.includes("Meeting notes.md")) throw new Error(`report omitted the note path: ${report}`);
  if (report.includes("Private note text")) throw new Error("report leaked note contents");
  if (report.length > 7000) throw new Error(`report is not bounded: ${report.length} characters`);
  if (notices.length !== 0) throw new Error(`the low-level run should not display a notice: ${notices.join(", ")}`);

  const originalEnsureLoaded = context.I.ensureLoaded;
  const originalCachedRead = vault.cachedRead;
  const assertStage = async (stage, setup) => {
    context.I.ensureLoaded = async () => {};
    vault.cachedRead = async target => target.content;
    const stagedManager = new context.PortableSnapshots({ vault }, { now: () => 123456 });
    stagedManager.capture = async () => ({ svg: "<svg/>", generation: 1 });
    setup(stagedManager);
    await stagedManager.run(file.path, stage).catch(() => {});
    const stagedReport = stagedManager.latestErrorText();
    if (!stagedReport?.includes(`stage: ${stage}`)) {
      throw new Error(`failure was recorded at the wrong stage (${stage}): ${stagedReport}`);
    }
  };

  try {
    await assertStage("load", () => {
      context.I.ensureLoaded = async () => { throw new Error("sidecar load failed"); };
    });
    await assertStage("read", () => {
      vault.cachedRead = async () => { throw new Error("note read failed"); };
    });
    for (const stage of ["create", "update", "cleanup"]) {
      await assertStage(stage, manager => {
        manager.publish = async (...args) => {
          args[3](stage);
          throw new Error(`${stage} failed`);
        };
      });
    }
  } finally {
    context.I.ensureLoaded = originalEnsureLoaded;
    vault.cachedRead = originalCachedRead;
  }

  const oldSnapshot = new TFile("Handwriting snapshots/page-123/snapshot-1-0-1.svg");
  const previousSnapshot = new TFile("Handwriting snapshots/page-123/snapshot-1-1-2.svg");
  const currentSnapshot = new TFile("Handwriting snapshots/page-123/snapshot-1-2-3.svg");
  const frozenCollision = Object.freeze(new Error("File already exists."));
  const cleanupVault = {
    getAbstractFileByPath: path => path === file.path ? file : path === oldSnapshot.path ? oldSnapshot : path === previousSnapshot.path ? previousSnapshot : path === currentSnapshot.path ? currentSnapshot : null,
    getFiles: () => [file, oldSnapshot, previousSnapshot, currentSnapshot],
    getMarkdownFiles: () => [file],
    cachedRead: async target => target.content,
    trash: async () => { throw frozenCollision; },
  };
  const cleanupManager = new context.PortableSnapshots({ vault: cleanupVault }, { now: () => 30 * 24 * 60 * 60 * 1000 + 1, version: "test-version" });
  cleanupManager.capture = async () => ({ svg: "<svg/>", generation: 1 });
  cleanupManager.publish = async (...args) => {
    args[3]("cleanup");
    await cleanupManager.cleanupPage("page-123", new Set(), true);
  };
  await cleanupManager.run(file.path, "open").catch(() => {});
  const cleanupReport = cleanupManager.latestErrorText();
  if (!cleanupReport?.includes("operation: remove superseded snapshot")) {
    throw new Error(`cleanup operation was not reported: ${cleanupReport}`);
  }
  if (!cleanupReport.includes(`file: ${oldSnapshot.path}`)) {
    throw new Error(`cleanup file was not reported: ${cleanupReport}`);
  }
  if (!cleanupReport.includes("File already exists.")) {
    throw new Error(`cleanup exception was not retained: ${cleanupReport}`);
  }
  if (!cleanupReport.includes("version: test-version") || !cleanupReport.includes("diagnostic: portable-snapshot-diagnostics-2")) {
    throw new Error(`diagnostic identity was not retained: ${cleanupReport}`);
  }

  const publishedFile = new TFile("folder/Published note.md", "# Published note");
  const stalePublishedSnapshot = new TFile("Handwriting snapshots/page-123/snapshot-1-0-2.svg");
  const olderPublishedSnapshot = new TFile("Handwriting snapshots/page-123/snapshot-1-0-1.svg");
  const publicationFiles = new Map([[publishedFile.path, publishedFile], [olderPublishedSnapshot.path, olderPublishedSnapshot], [stalePublishedSnapshot.path, stalePublishedSnapshot]]);
  const publicationFolders = new Set();
  const publicationVault = {
    getAbstractFileByPath: path => publicationFiles.get(path) ?? (publicationFolders.has(path) ? {} : null),
    getFiles: () => [...publicationFiles.values()],
    getMarkdownFiles: () => [publishedFile],
    cachedRead: async target => target.content,
    async createFolder(path) { publicationFolders.add(path); },
    async create(path, content) {
      const created = new TFile(path, content);
      publicationFiles.set(path, created);
      return created;
    },
    async process(target, callback) {
      target.content = callback(target.content);
      return target;
    },
    trash: async () => { throw frozenCollision; },
  };
  const publicationManager = new context.PortableSnapshots({ vault: publicationVault }, { now: () => 30 * 24 * 60 * 60 * 1000 + 1, version: "test-version" });
  publicationManager.capture = async () => ({ svg: "<svg/>", generation: 1 });
  await publicationManager.run(publishedFile.path, "open").catch(() => {});
  const publicationReport = publicationManager.latestErrorText();
  if (!publicationReport?.includes("operation: remove superseded snapshot")) {
    throw new Error(`publication cleanup operation was not reported: ${publicationReport}`);
  }
  if (!publicationReport.includes("publication: attachment created; note link updated")) {
    throw new Error(`publication outcome was not reported: ${publicationReport}`);
  }

  const deletionMarker = new TFile("Handwriting snapshots/page-123/.handwriting-snapshot-deleted.json");
  const markerVault = {
    getAbstractFileByPath: path => path === deletionMarker.path ? deletionMarker : null,
    getFiles: () => [deletionMarker],
    getMarkdownFiles: () => [],
    cachedRead: async target => target.content,
    trash: async () => { throw new Error("File already exists."); },
  };
  const markerManager = new context.PortableSnapshots({ vault: markerVault }, { now: () => 1 });
  await markerManager.clearDeleted("page-123").catch(error => markerManager.recordError(file.path, error, "cleanup", "open"));
  const markerReport = markerManager.latestErrorText();
  if (!markerReport?.includes("operation: clear deletion marker")) {
    throw new Error(`deletion-marker cleanup was not reported: ${markerReport}`);
  }
  if (!markerReport.includes(`file: ${deletionMarker.path}`)) {
    throw new Error(`deletion-marker path was not reported: ${markerReport}`);
  }

  if (!bundle.includes('id:"handwriting-show-portable-snapshot-error"')) {
    throw new Error("the iPad-accessible portable snapshot error command is missing from the bundle");
  }
  if (!bundle.includes('new HandwritingPortableSnapshots(this.app,{version:this.manifest.version})')) {
    throw new Error("portable snapshot diagnostics are not tied to the running plugin version");
  }

  console.log("PASS: portable snapshot failure diagnostics retain bounded stage information");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
