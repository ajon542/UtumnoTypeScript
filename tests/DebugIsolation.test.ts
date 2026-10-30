declare const require: (name: string) => any;
declare const __dirname: string;

const fs = require("fs");
const path = require("path");

const sourceRoot = path.resolve(__dirname, "../src");

function getTypeScriptFiles(directory: string): string[] {
    return fs.readdirSync(directory, { withFileTypes: true }).flatMap(
        (entry: { name: string; isDirectory(): boolean; isFile(): boolean }) => {
            const fullPath = path.join(directory, entry.name);

            if (entry.isDirectory()) {
                return getTypeScriptFiles(fullPath);
            }

            return entry.isFile() && entry.name.endsWith(".ts")
                ? [fullPath]
                : [];
        }
    );
}

describe("Debug architecture isolation", () => {
    const productionFiles = getTypeScriptFiles(sourceRoot).filter(
        file => !file.startsWith(path.join(sourceRoot, "debug") + path.sep)
    );

    test("production modules do not statically import debug modules", () => {
        for (const file of productionFiles) {
            const source = fs.readFileSync(file, "utf8");

            if (path.basename(file) === "index.ts") {
                continue;
            }

            expect(source).not.toMatch(/from\s*["'][^"']*debug\//);
            expect(source).not.toMatch(/require\s*\(\s*["'][^"']*debug\//);
        }
    });

    test("debug code is isolated to the debug directory", () => {
        for (const file of productionFiles) {
            if (path.basename(file) === "index.ts") {
                continue;
            }

            const source = fs.readFileSync(file, "utf8");
            expect(source).not.toMatch(/DeveloperToolkit|DebugPanel|GameAdapter/);
        }
    });

    test("the debug toolkit has its own module directory", () => {
        expect(fs.existsSync(path.join(sourceRoot, "debug"))).toBe(true);
    });
});
