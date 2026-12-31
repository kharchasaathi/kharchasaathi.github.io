import fs from "node:fs";
const read = path => fs.readFileSync(new URL(path,import.meta.url), "utf8");
process.stdout.write(read("src/challenges.js") + "\n" +
  read("src/probe.js").replace(/^import .*from "\.\/challenges.js";$/m,""));
