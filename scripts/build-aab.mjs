// Builds the Google Play bundle: `expo prebuild --platform android`, then `gradlew bundleRelease`
// signed with the publisher's upload key (README, "Building for production"). The key never
// enters the repository or android/: the keystore path and password come from the environment
// and reach the Android Gradle Plugin as its injected signing properties
// (android.injected.signing.*, passed as ORG_GRADLE_PROJECT_* variables, not on the command line).
//   SILO_UPLOAD_KEYSTORE           path to the upload keystore (PKCS12, made with keytool)
//   SILO_UPLOAD_KEYSTORE_PASSWORD  its password (also the key password, as in every PKCS12 store)
//   SILO_UPLOAD_KEY_ALIAS          the key alias, default "upload"
//   SILO_ANDROID_CMAKE_DIR         optional: written to android/local.properties as cmake.dir
//                                  (Windows: a CMake that copes with long paths)
// Arguments are passed on to Gradle, for example -PreactNativeArchitectures=arm64-v8a.
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const android = resolve(root, "android");
const windows = process.platform === "win32";

/** @param {string} name */
const env = (name) => process.env[name]?.trim() || undefined;

function fail(message) {
  console.error(`build-aab: ${message}`);
  process.exit(1);
}

const keystore = env("SILO_UPLOAD_KEYSTORE") && resolve(env("SILO_UPLOAD_KEYSTORE"));
const password = process.env.SILO_UPLOAD_KEYSTORE_PASSWORD;
const alias = env("SILO_UPLOAD_KEY_ALIAS") ?? "upload";
if (!keystore || !password) {
  fail(
    "set SILO_UPLOAD_KEYSTORE and SILO_UPLOAD_KEYSTORE_PASSWORD; without the upload key the bundle " +
      "would be signed with the debug key, which Google Play rejects",
  );
}
if (!existsSync(keystore)) fail(`SILO_UPLOAD_KEYSTORE points to a missing file: ${keystore}`);
for (const name of ["SILO_GOOGLE_SERVICES_JSON", "SILO_EAS_PROJECT_ID"]) {
  if (!env(name))
    console.warn(`build-aab: ${name} is not set, the bundle has no push notifications`);
}

/** Runs a command and stops on failure. */
function run(command, args, options) {
  const result = spawnSync(command, args, { stdio: "inherit", shell: windows, ...options });
  if (result.status !== 0) fail(`${command} ${args.join(" ")} failed`);
}

run("npx", ["expo", "prebuild", "--platform", "android"], { cwd: root });

const cmake = env("SILO_ANDROID_CMAKE_DIR");
if (cmake) {
  // .properties escaping: backslash and colon
  const value = resolve(cmake).replace(/\\/g, "\\\\").replace(/:/g, "\\:");
  writeFileSync(resolve(android, "local.properties"), `cmake.dir=${value}\n`);
}

const p = "ORG_GRADLE_PROJECT_android.injected.signing";
// an absolute path: cmd.exe may not look in the working directory (NoDefaultCurrentDirectoryInExePath)
const gradlew = resolve(android, windows ? "gradlew.bat" : "gradlew");
run(windows ? `"${gradlew}"` : gradlew, ["bundleRelease", ...process.argv.slice(2)], {
  cwd: android,
  env: {
    ...process.env,
    [`${p}.store.file`]: keystore,
    [`${p}.store.password`]: password,
    [`${p}.key.alias`]: alias,
    [`${p}.key.password`]: password,
  },
});

console.log(
  `build-aab: ${resolve(android, "app/build/outputs/bundle/release/app-release.aab")} (signed with "${alias}" from ${keystore})`,
);
