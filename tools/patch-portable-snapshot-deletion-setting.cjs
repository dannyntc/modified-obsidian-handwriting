const fs = require("node:fs");
const vm = require("node:vm");

const bundlePath = "main.js";
let bundle = fs.readFileSync(bundlePath, "utf8");

function replaceOnce(before, after, label) {
  const beforeCount = bundle.split(before).length - 1;
  const afterCount = bundle.split(after).length - 1;
  if (afterCount === 1) return;
  if (beforeCount !== 1 || afterCount !== 0) {
    throw new Error(`${label}: expected one unpatched or one patched match, found before=${beforeCount}, after=${afterCount}`);
  }
  bundle = bundle.replace(before, after);
}

replaceOnce(
  'inkFolder:re};',
  'inkFolder:re,portableSnapshotDeletion:"permanent"};',
  "portable snapshot deletion default",
);
replaceOnce(
  'inkFolder:yu(e?.inkFolder),lastSeenVersion:',
  'inkFolder:yu(e?.inkFolder),portableSnapshotDeletion:e?.portableSnapshotDeletion==="trash"?"trash":"permanent",lastSeenVersion:',
  "portable snapshot deletion settings parser",
);
replaceOnce(
  'case"toolbarCorner":{ui(ss(o));return}',
  'case"portableSnapshotDeletion":r.portableSnapshotDeletion=o==="trash"?"trash":"permanent";break;case"toolbarCorner":{ui(ss(o));return}',
  "portable snapshot deletion settings handler",
);
replaceOnce(
  '{type:"group",heading:"Storage",items:[{name:"Compatibility with Obsidian Sync, iCloud and Dropbox",desc:gf',
  '{type:"group",heading:"Storage",items:[{name:"Automatic snapshot deletion",desc:"Choose what happens to portable SVG snapshots removed by automatic cleanup. Permanent deletion cannot be recovered from the trash. Global setting. Default permanent deletion.",control:{type:"dropdown",key:"portableSnapshotDeletion",options:{permanent:"Permanently delete",trash:"Move to trash"}}},{name:"Compatibility with Obsidian Sync, iCloud and Dropbox",desc:gf',
  "portable snapshot deletion settings row",
);

new vm.Script(bundle, { filename: bundlePath });

if (process.argv.includes("--check")) {
  for (const text of [
    'portableSnapshotDeletion:"permanent"',
    'portableSnapshotDeletion:e?.portableSnapshotDeletion==="trash"?"trash":"permanent"',
    'key:"portableSnapshotDeletion"',
    'case"portableSnapshotDeletion":r.portableSnapshotDeletion=o==="trash"?"trash":"permanent"',
    'this.portableSnapshots.setDeletionMode?.(()=>this.settings.portableSnapshotDeletion)',
  ]) {
    if (!bundle.includes(text)) throw new Error(`portable snapshot deletion setting is missing ${text}`);
  }
  console.log("PASS: portable snapshot deletion setting bundle is valid");
} else {
  fs.writeFileSync(bundlePath, bundle);
  console.log("Updated main.js with portable snapshot deletion setting");
}
