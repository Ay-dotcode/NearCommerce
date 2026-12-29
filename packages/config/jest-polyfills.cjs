const { TextDecoder, TextEncoder } = require("node:util");

// jsdom does not expose WHATWG TextEncoder/TextDecoder, which react-router v7 requires.
Object.assign(globalThis, { TextEncoder, TextDecoder });
