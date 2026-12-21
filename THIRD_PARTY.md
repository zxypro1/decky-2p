# Third-party components

The compiled interface includes the Decky Loader bridge from [@decky/api 1.2.0](https://www.npmjs.com/package/@decky/api/v/1.2.0) under LGPL-2.1. Its license is included in the install archive under licenses/decky-api.txt. The build resolves the bridge from npm. To replace or inspect it, run npm ci, make changes in node_modules/@decky/api, then run npm run package.

Steam and Decky provide React, the JSX runtime and @decky/ui on the device. Build-only packages and Python test tools are excluded from the install archive. The six 2P expression images are original generated assets from this project. No Pi code, weights, provider binaries or model credentials are bundled.

ChatGPT sign-in invokes the system OpenSSL executable to verify OpenAI's RS256 identity signatures. OpenSSL is not distributed in the plugin ZIP.
