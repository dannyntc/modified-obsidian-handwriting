const fs = require("node:fs");

const source = fs.readFileSync("tools/portable-snapshot-source.js", "utf8");
const bundle = fs.readFileSync("main.js", "utf8");

for (const text of [
  'this.deletionMode=typeof options.deletionMode==="function"?options.deletionMode:()=>options.deletionMode',
  'setDeletionMode(value){this.deletionMode=typeof value==="function"?value:()=>value}',
  'snapshotDeletionMode(){return this.deletionMode?.()==="trash"?"trash":"permanent"}',
  'Vault cannot move snapshot to trash',
  'Vault cannot permanently delete snapshot',
  'async removeInternalFile(file,operation="remove internal file",contextPath=null)',
]) {
  if (!source.includes(text)) throw new Error(`portable snapshot source is missing ${text}`);
}

for (const text of [
  'portableSnapshotDeletion:"permanent"',
  'portableSnapshotDeletion:e?.portableSnapshotDeletion==="trash"?"trash":"permanent"',
  'key:"portableSnapshotDeletion"',
  'options:{permanent:"Permanently delete",trash:"Move to trash"}',
  'this.portableSnapshots.setDeletionMode?.(()=>this.settings.portableSnapshotDeletion)',
]) {
  if (!bundle.includes(text)) throw new Error(`bundle is missing ${text}`);
}

console.log("PASS: permanent automatic snapshot deletion is integrated with settings and startup");
