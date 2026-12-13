## [4.7.1](https://github.com/gosms-ge/gosmsge-node/compare/v4.7.0...v4.7.1) (2026-12-13)

### Other Changes

* bump brace-expansion ([00b8d48](https://github.com/gosms-ge/gosmsge-node/commit/00b8d48d4de543b47b61c1518be298f1449d227d))

## [4.7.0](https://github.com/gosms-ge/gosmsge-node/compare/v4.6.3...v4.7.0) (2026-12-13)

### Features

* send SDK User-Agent header ([65a5fb9](https://github.com/gosms-ge/gosmsge-node/commit/65a5fb9ee90526b1f2ce6ba4e26e16060c6f50e2))
* add public blacklist API (check, list, add, remove) ([b646acb](https://github.com/gosms-ge/gosmsge-node/commit/b646acb8a5409c4d86ea57fc8bef7f9d0a9002df))

### Bug Fixes

* validate sparse arrays and blacklistListAll params ([1024012](https://github.com/gosms-ge/gosmsge-node/commit/102401271ef4d9e89dec069866374c7b5b3a443f))

### Other Changes

* remove CircleCI ([a028ff1](https://github.com/gosms-ge/gosmsge-node/commit/a028ff1c5c903fc8740eb0a17e09154ca3adf560))
* add usage for bun, deno and supabase edge functions ([d338629](https://github.com/gosms-ge/gosmsge-node/commit/d338629f217ac5149999384f12b500b1ff2e7c3a))
* list feed returns removed entries only with updatedSince ([4ce23ca](https://github.com/gosms-ge/gosmsge-node/commit/4ce23ca175b39ac3884c424fce51616ab8fcfa17))

## [4.6.3](https://github.com/gosms-ge/gosmsge-node/compare/v4.6.2...v4.6.3) (2026-12-13)

### Other Changes

* npm audit fix and group dependabot security updates ([51dbd76](https://github.com/gosms-ge/gosmsge-node/commit/51dbd768d06ea892ca965460754fc3af5455c3b5))

## [4.6.2](https://github.com/gosms-ge/gosmsge-node/compare/v4.6.1...v4.6.2) (2026-12-13)

### Other Changes

* publish to npm with trusted publishing ([52fd963](https://github.com/gosms-ge/gosmsge-node/commit/52fd963d4eec3d1e6a1b4b9b6cce559adb935040))

## [4.6.1](https://github.com/gosms-ge/gosmsge-node/compare/v4.6.0...v4.6.1) (2026-12-13)

### Other Changes

* add live smoke test against the production API ([0c847cf](https://github.com/gosms-ge/gosmsge-node/commit/0c847cf668cd5e481bc824618b19984c958e64be))

## [4.6.0](https://github.com/gosms-ge/gosmsge-node/compare/v4.4.2...v4.6.0) (2026-03-02)

### Features

* add OTP rate limit support and update README with usage examples ([9390228](https://github.com/gosms-ge/gosmsge-node/commit/9390228d3dbb20d1a81e089c8e2937399fe86ad6))

## [4.5.0](https://github.com/gosms-ge/gosmsge-node/compare/v4.4.1...v4.5.0) (2026-02-27)

### ✨ Features

* add OTP rate limit headers support to `sendOtp()` and `verifyOtp()` responses via `rateLimitInfo` field
* add `RateLimitInfo` interface with `limit`, `remaining`, and `retryAfter` fields
* add `retryAfter` field to `SmsError` interface for rate limit error handling (error codes 109, 110)
* export `RateLimitInfo` type from package

## [4.4.2](https://github.com/gosms-ge/gosmsge-node/compare/v4.4.1...v4.4.2) (2026-02-22)

### Other Changes

* replace semantic-release with tag-based CI/CD pipeline ([0c47d7b](https://github.com/gosms-ge/gosmsge-node/commit/0c47d7bbe26225fd124c3d24d03439e9b99e3fba))
* replace semantic-release with tag-based CI/CD pipeline ([185161c](https://github.com/gosms-ge/gosmsge-node/commit/185161c2488d3313c7b22eaf7634b4ad1a14356e))

## [4.4.1](https://github.com/gosms-ge/gosmsge-node/compare/v4.4.0...v4.4.1) (2026-02-22)

### 🔧 Chores

* add chore type to release rules in .releaserc.json ([4b688f9](https://github.com/gosms-ge/gosmsge-node/commit/4b688f99871f9547af8eb9f9c9e49039c030d8b9))
* bump version to 4.4.2 in package.json ([3ec674e](https://github.com/gosms-ge/gosmsge-node/commit/3ec674e0476b3194095c24e70c951d8e7fa92d11))

## [4.4.0](https://github.com/gosms-ge/gosmsge-node/compare/v4.3.0...v4.4.0) (2026-02-22)

### ✨ Features

* update npm-publish.yml for Node.js version 22.x and enhance README with bulk SMS functionality ([a911c67](https://github.com/gosms-ge/gosmsge-node/commit/a911c6799e299eaedd58b8fa45ae145b903009f2))
* update npm-publish.yml to add permissions for contents, issues, and pull-requests ([f66a9a5](https://github.com/gosms-ge/gosmsge-node/commit/f66a9a5995cff191a55af391b7e5e850cb587802))

### 🔧 Chores

* **release:** 4.4.0 [skip ci] ([fc18910](https://github.com/gosms-ge/gosmsge-node/commit/fc189100ce5aafc8b751803dbaedf3f37733ca61))

## [4.4.0](https://github.com/gosms-ge/gosmsge-node/compare/v4.3.0...v4.4.0) (2026-02-22)

### ✨ Features

* update npm-publish.yml to add permissions for contents, issues, and pull-requests ([f66a9a5](https://github.com/gosms-ge/gosmsge-node/commit/f66a9a5995cff191a55af391b7e5e850cb587802))

## [4.3.0](https://github.com/gosms-ge/gosmsge-node/compare/v4.2.2...v4.3.0) (2026-02-22)

### ✨ Features

* add bulk SMS sending functionality and related types ([bce2aad](https://github.com/gosms-ge/gosmsge-node/commit/bce2aadf055e66eb1543ba2679cee851ce006370))

## [4.2.2](https://github.com/gosms-ge/gosmsge-node/compare/v4.2.1...v4.2.2) (2025-10-14)

### ♻️ Code Refactoring

* standardize `phoneNumber` parameter formatting and update validation rules ([33a6c9e](https://github.com/gosms-ge/gosmsge-node/commit/33a6c9e04f4a21694176dd08af9d898d49fbca8a))

## [4.2.1](https://github.com/gosms-ge/gosmsge-node/compare/v4.2.0...v4.2.1) (2025-10-11)

### 🐛 Bug Fixes

* update response interfaces to remove SmsError dependency ([53ee1c4](https://github.com/gosms-ge/gosmsge-node/commit/53ee1c410e4f31b0137fadb979024c3146a97323))

## [4.2.0](https://github.com/gosms-ge/gosmsge-node/compare/v4.1.0...v4.2.0) (2025-10-11)

### ✨ Features

* update response interfaces to extend SmsError ([327d6e0](https://github.com/gosms-ge/gosmsge-node/commit/327d6e0576cb61cc391592cf16f854f8c012b761))

## [4.1.0](https://github.com/gosms-ge/gosmsge-node/compare/v4.0.0...v4.1.0) (2025-10-10)

### ✨ Features

* bump package version to 4.1.0 ([1bd03c1](https://github.com/gosms-ge/gosmsge-node/commit/1bd03c10d2d31a9954f22595e9d72b0ab75c923a))

## [1.3.0](https://github.com/gosms-ge/gosmsge-node/compare/v1.2.0...v1.3.0) (2025-10-10)

### ✨ Features

* bump package version to 4.4.0 ([0bddf57](https://github.com/gosms-ge/gosmsge-node/commit/0bddf57e31620d1137536df50312d329bb02b478))

## [1.2.0](https://github.com/gosms-ge/gosmsge-node/compare/v1.1.0...v1.2.0) (2025-10-10)

### ✨ Features

* bump package version to 4.4.0 ([08b8d8f](https://github.com/gosms-ge/gosmsge-node/commit/08b8d8f1ae810047d3bfa988e51d64195ad9af89))

## [1.1.0](https://github.com/gosms-ge/gosmsge-node/compare/v1.0.0...v1.1.0) (2025-10-10)

### ✨ Features

* release version 4.0.0 ([267a4c0](https://github.com/gosms-ge/gosmsge-node/commit/267a4c07bc918eb4cdff142f39569398f386f8f5))

### 🔧 Chores

* bump package version to 4.0.0 ([69a65b8](https://github.com/gosms-ge/gosmsge-node/commit/69a65b893c105e811af04b3b33f3f357ba64a17c))
* set publishConfig for public npm registry ([1bb8d1d](https://github.com/gosms-ge/gosmsge-node/commit/1bb8d1d2aceab0b5eb5621cd34e2f8e8f828db79))

## 1.0.0 (2025-10-10)

### ✨ Features

* add OTP SMS send and OTO SMS verification ([43531c1](https://github.com/gosms-ge/gosmsge-node/commit/43531c101784d57adb5ff0f0761547cbaba9d4d2))
* add type Definition ([073b8f5](https://github.com/gosms-ge/gosmsge-node/commit/073b8f5f15abd9763237d661119970089cc545f9))
* **API-endpoint:** change endpoint ([5e0c9fb](https://github.com/gosms-ge/gosmsge-node/commit/5e0c9fb5340c072c076b254aebceae5133fd43f8))

### 🐛 Bug Fixes

* create interfaces ([7f5fe4e](https://github.com/gosms-ge/gosmsge-node/commit/7f5fe4e91ea244c97ad85f83e9c50d9e05647e29))
* create interfaces ([7f542f3](https://github.com/gosms-ge/gosmsge-node/commit/7f542f3f0ad376a31682c3972b21f426a5e2805e))
* endpoint encode ([8c79147](https://github.com/gosms-ge/gosmsge-node/commit/8c79147387b2d0cd4e871e9781f90ee5a6613971))
* endpoint encode ([7c16311](https://github.com/gosms-ge/gosmsge-node/commit/7c1631114d626fdcf68748ac61f840816e7fb294))
* error interface ([4a978d3](https://github.com/gosms-ge/gosmsge-node/commit/4a978d39c4cacf3c13c87348531342ab44831e54))
* publish ([eafd1f8](https://github.com/gosms-ge/gosmsge-node/commit/eafd1f87b5f799a978fea4f21b180d0f1d7d2f29))
* publish ([e2307cc](https://github.com/gosms-ge/gosmsge-node/commit/e2307ccb270fa194f7af929de54171f2870d1e8a))
* publish ([1137560](https://github.com/gosms-ge/gosmsge-node/commit/1137560b63b9a1ea8ccd61b26bc16067abd85de2))
* publish ([87f3dc5](https://github.com/gosms-ge/gosmsge-node/commit/87f3dc5d511a368384e6a90e9f7c9443e33b0403))
* type Definition ([bec8267](https://github.com/gosms-ge/gosmsge-node/commit/bec82670b61c0abfd59aa648bd2ac9aec4fb3237))
* type Definition ([5711232](https://github.com/gosms-ge/gosmsge-node/commit/5711232b7b9df01b63d9c79577938aab86ecf77e))
* type Definition ([b617601](https://github.com/gosms-ge/gosmsge-node/commit/b6176018609db2f7566c70eb6b75c0b2a6cd73e6))
* type Definition ([c10935d](https://github.com/gosms-ge/gosmsge-node/commit/c10935d481081a9c788f118bccb9cbd8aef2fea7))

### ♻️ Code Refactoring

* add code quality tools, tests, and comprehensive documentation ([80ca480](https://github.com/gosms-ge/gosmsge-node/commit/80ca48068c9392c86f5df76deed82727840417f6))
