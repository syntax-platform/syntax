export {
  compareSemver,
  parseRequirementSpec,
  parseSemver,
  satisfiesRange,
  type RequirementSpec,
  type Semver,
} from './semver'

export {
  resolveExtensionDependencies,
  type DependencyIssue,
  type DependencyIssueKind,
  type DependencyResolution,
  type ExtensionDependencyMap,
  type ExtensionDescriptor,
} from './dependencies'

export {
  activateExtension,
  defineExtension,
  getActiveExtensionIds,
  getActiveExtensionVersion,
  getProvidedValue,
  isValidExtensionDefinition,
  resetExtensionRegistry,
  unloadExtension,
  type ActivateExtensionResult,
  type ExtensionDefinition,
  type ExtensionKit,
} from './registry'

export {
  EXT_CACHE_NAME,
  INSTALLED_EXTENSIONS_STORAGE_KEY,
  canUseServiceWorkerCache,
  clearInstalledExtensionsStore,
  ensureExtensionServiceWorker,
  installSyntaxPackage,
  listInstalledExtensions,
  readBlobPackage,
  removeInstalledExtension,
  setInstalledExtensionEnabled,
  unpackSyntaxArchive,
  upsertInstalledExtension,
  validateExtensionManifest,
  type ExtensionManifest,
  type InstalledExtensionRecord,
} from './packageStore'

export {
  bootInstalledExtensions,
  fetchManifestFromUrl,
  installExtensionFromUrl,
  loadExtensionFromUrl,
  unloadAllExtensions,
  type BootExtensionsResult,
  type LoadedExtensionHandle,
  type ModuleImporter,
} from './loader'
