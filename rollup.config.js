import { cpSync } from "node:fs";
import deckyPlugin from "@decky/rollup";
const config = deckyPlugin();
config.output.sourcemap = false;
config.plugins.push({ name: "expressions", writeBundle() { cpSync("assets", "dist/assets", { recursive: true }); } });
export default config;
