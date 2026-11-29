# syntax.json

**Version** 1 (`manifestVersion: 1`). **Source** `packages/api/src/manifest.ts`. **Decisions** 3, 4 (revised), 5 (revised), 50; spec 05 section 3.2. **Test** `packages/api/test/contracts.test.mjs` ("a valid syntax.json parses", "every manifest problem gets its own catalogued code").

The one manifest. The same file sits in the project root and at the root of the `.syntax` package, copied byte for byte. It holds no build-computed fields.

- `parseManifest(textOrValue)` is the only parser. The host uses it on install, and `syntax check` uses it in the project. It returns every problem at once, each with a catalogued code (`MANIFEST_*`), so a person or agent fixes them in one pass.
- Unknown top-level keys are an error with a "did you mean" hint, because a typo such as `require` would otherwise drop a dependency silently.
- `supportsSyntaxVersion(manifest, API_VERSION)` decides compatibility with npm semver, prereleases included. During alpha the range is `^0.1.0`.
- `manifestSchema` is the zod schema; its JSON Schema is what editors autocomplete.
- The package file name is `packageFileName(manifest)`: `<id>-<version>.syntax`.
