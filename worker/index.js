var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// ../claw-world-island/src/worker/index.ts
import { DurableObject } from "cloudflare:workers";
import { Competition } from "./competition.js";
import { serveHome } from "./public-pages.js";
import { acceptTrainingInvite, agentKey, trainingInvite } from "./invites.js";

// ../claw-world-island/node_modules/hono/dist/http-exception.js
var HTTPException = class extends Error {
  static {
    __name(this, "HTTPException");
  }
  res;
  status;
  /**
  * Creates an instance of `HTTPException`.
  * @param status - HTTP status code for the exception. Defaults to 500.
  * @param options - Additional options for the exception.
  */
  constructor(status = 500, options) {
    super(options?.message, { cause: options?.cause });
    this.res = options?.res;
    this.status = status;
  }
  /**
  * Returns the response object associated with the exception.
  * If a response object is not provided, a new response is created with the error message and status code.
  * @returns The response object.
  */
  getResponse() {
    if (this.res) return new Response(this.res.body, {
      status: this.status,
      headers: this.res.headers
    });
    return new Response(this.message, { status: this.status });
  }
};

// ../claw-world-island/node_modules/hono/dist/request/constants.js
var GET_MATCH_RESULT = /* @__PURE__ */ Symbol();

// ../claw-world-island/node_modules/hono/dist/utils/buffer.js
var bufferToFormData = /* @__PURE__ */ __name((arrayBuffer, contentType) => {
  return new Response(arrayBuffer, { headers: { "Content-Type": contentType.replace(/^[^;]+/, (mediaType) => mediaType.toLowerCase()) } }).formData();
}, "bufferToFormData");

// ../claw-world-island/node_modules/hono/dist/utils/body.js
var MAX_NESTED_OBJECTS = 1e4;
var isRawRequest = /* @__PURE__ */ __name((request) => "headers" in request, "isRawRequest");
var parseBody = /* @__PURE__ */ __name(async (request, options = /* @__PURE__ */ Object.create(null)) => {
  const { all = false, dot = false } = options;
  const mediaType = (isRawRequest(request) ? request.headers : request.raw.headers).get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (mediaType === "multipart/form-data" || mediaType === "application/x-www-form-urlencoded") return parseFormData(request, {
    all,
    dot
  });
  return {};
}, "parseBody");
async function parseFormData(request, options) {
  if (!isRawRequest(request) && request.bodyCache.formData) return convertFormDataToBodyData(await request.bodyCache.formData, options);
  const headers = isRawRequest(request) ? request.headers : request.raw.headers;
  const arrayBuffer = await request.arrayBuffer();
  const formDataPromise = bufferToFormData(arrayBuffer, headers.get("Content-Type") || "");
  if (!isRawRequest(request)) request.bodyCache.formData = formDataPromise;
  const formData = await formDataPromise;
  if (formData) return convertFormDataToBodyData(formData, options);
  return {};
}
__name(parseFormData, "parseFormData");
function convertFormDataToBodyData(formData, options) {
  const form = /* @__PURE__ */ Object.create(null);
  const nestingState = { count: 0 };
  formData.forEach((value, key) => {
    if (!(options.all || key.endsWith("[]"))) form[key] = value;
    else handleParsingAllValues(form, key, value);
  });
  if (options.dot) Object.entries(form).forEach(([key, value]) => {
    if (key.includes(".")) {
      handleParsingNestedValues(form, key, value, nestingState);
      delete form[key];
    }
  });
  return form;
}
__name(convertFormDataToBodyData, "convertFormDataToBodyData");
var handleParsingAllValues = /* @__PURE__ */ __name((form, key, value) => {
  if (form[key] !== void 0) {
    if (Array.isArray(form[key])) form[key].push(value);
    else form[key] = [form[key], value];
  } else if (!key.endsWith("[]")) form[key] = value;
  else form[key] = [value];
}, "handleParsingAllValues");
var handleParsingNestedValues = /* @__PURE__ */ __name((form, key, value, state) => {
  if (/(?:^|\.)__proto__\./.test(key)) return;
  let nestedForm = form;
  const keys = key.split(".", 34);
  if (keys.length > 33) throwNestingLimitExceeded();
  keys.forEach((key2, index) => {
    if (index === keys.length - 1) nestedForm[key2] = value;
    else {
      if (!nestedForm[key2] || typeof nestedForm[key2] !== "object" || Array.isArray(nestedForm[key2]) || nestedForm[key2] instanceof File) {
        if (state.count++ >= MAX_NESTED_OBJECTS) throwNestingLimitExceeded();
        nestedForm[key2] = /* @__PURE__ */ Object.create(null);
      }
      nestedForm = nestedForm[key2];
    }
  });
}, "handleParsingNestedValues");
var throwNestingLimitExceeded = /* @__PURE__ */ __name(() => {
  throw new Error("Nesting limit exceeded");
}, "throwNestingLimitExceeded");

// ../claw-world-island/node_modules/hono/dist/utils/url.js
var splitPath = /* @__PURE__ */ __name((path) => {
  const paths = path.split("/");
  if (paths[0] === "") paths.shift();
  return paths;
}, "splitPath");
var splitRoutingPath = /* @__PURE__ */ __name((routePath2) => {
  const { groups, path } = extractGroupsFromPath(routePath2);
  const paths = splitPath(path);
  return replaceGroupMarks(paths, groups);
}, "splitRoutingPath");
var extractGroupsFromPath = /* @__PURE__ */ __name((path) => {
  const groups = [];
  path = path.replace(/\{[^}]+\}/g, (match2, index) => {
    const mark = `@${index}`;
    groups.push([mark, match2]);
    return mark;
  });
  return {
    groups,
    path
  };
}, "extractGroupsFromPath");
var replaceGroupMarks = /* @__PURE__ */ __name((paths, groups) => {
  for (let i = groups.length - 1; i >= 0; i--) {
    const [mark] = groups[i];
    for (let j = paths.length - 1; j >= 0; j--) if (paths[j].includes(mark)) {
      paths[j] = paths[j].replace(mark, groups[i][1]);
      break;
    }
  }
  return paths;
}, "replaceGroupMarks");
var patternCache = {};
var getPattern = /* @__PURE__ */ __name((label, next) => {
  if (label === "*") return "*";
  const match2 = label.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/);
  if (match2) {
    const cacheKey = `${label}#${next}`;
    if (!patternCache[cacheKey]) {
      if (match2[2]) patternCache[cacheKey] = next && next[0] !== ":" && next[0] !== "*" ? [
        cacheKey,
        match2[1],
        new RegExp(`^${match2[2]}(?=/${next})`)
      ] : [
        label,
        match2[1],
        new RegExp(`^${match2[2]}$`)
      ];
      else patternCache[cacheKey] = [
        label,
        match2[1],
        true
      ];
    }
    return patternCache[cacheKey];
  }
  return null;
}, "getPattern");
var tryDecode = /* @__PURE__ */ __name((str, decoder) => {
  try {
    return decoder(str);
  } catch {
    return str.replace(/(?:%[0-9A-Fa-f]{2})+/g, (match2) => {
      try {
        return decoder(match2);
      } catch {
        return match2;
      }
    });
  }
}, "tryDecode");
var decodeURIWithPreservedPercent = /* @__PURE__ */ __name((value) => decodeURI(value.includes("%25") ? value.replace(/%25/g, "%2525") : value), "decodeURIWithPreservedPercent");
var getPath = /* @__PURE__ */ __name((request) => {
  const url = request.url;
  const start = url.indexOf("/", url.indexOf(":") + 4);
  let i = start;
  for (; i < url.length; i++) {
    const charCode = url.charCodeAt(i);
    if (charCode === 37) {
      const queryIndex = url.indexOf("?", i);
      const hashIndex = url.indexOf("#", i);
      const end = queryIndex === -1 ? hashIndex === -1 ? void 0 : hashIndex : hashIndex === -1 ? queryIndex : Math.min(queryIndex, hashIndex);
      const path = url.slice(start, end);
      const decoded = tryDecode(path, decodeURIWithPreservedPercent);
      if (/%(?![0-9A-Fa-f]{2})/.test(path)) {
        const rewritten = new URL("http://localhost");
        rewritten.pathname = decoded.replace(/[\\\t\n\r]/g, encodeURIComponent);
        if (tryDecode(rewritten.pathname, decodeURIWithPreservedPercent) !== decoded) return tryDecode(path.replace(/%(?![0-9A-Fa-f]{2})/g, "%25"), decodeURIWithPreservedPercent);
      }
      return decoded;
    } else if (charCode === 63 || charCode === 35) break;
  }
  return url.slice(start, i);
}, "getPath");
var getPathNoStrict = /* @__PURE__ */ __name((request) => {
  const result = getPath(request);
  return result.length > 1 && result.at(-1) === "/" ? result.slice(0, -1) : result;
}, "getPathNoStrict");
var mergePath = /* @__PURE__ */ __name((base, sub, ...rest) => {
  if (rest.length) sub = mergePath(sub, ...rest);
  return `${base?.[0] === "/" ? "" : "/"}${base}${sub === "/" ? "" : `${base?.at(-1) === "/" ? "" : "/"}${sub?.[0] === "/" ? sub.slice(1) : sub}`}`;
}, "mergePath");
var checkOptionalParameter = /* @__PURE__ */ __name((path) => {
  if (path.charCodeAt(path.length - 1) !== 63 || !path.includes(":")) return null;
  const segments = path.split("/");
  const results = [];
  let basePath = "";
  segments.forEach((segment) => {
    if (segment !== "" && !/\:/.test(segment)) basePath += "/" + segment;
    else if (/\:/.test(segment)) {
      if (segment.charCodeAt(segment.length - 1) === 63) {
        if (results.length === 0 && basePath === "") results.push("/");
        else results.push(basePath);
        const optionalSegment = segment.slice(0, -1);
        basePath += "/" + optionalSegment;
        results.push(basePath);
      } else basePath += "/" + segment;
    }
  });
  return results.filter((v, i, a) => a.indexOf(v) === i);
}, "checkOptionalParameter");
var tryDecodeURIComponent = /* @__PURE__ */ __name((str) => str.indexOf("%") !== -1 ? tryDecode(str, decodeURIComponent_) : str, "tryDecodeURIComponent");
var _decodeURI = /* @__PURE__ */ __name((value) => {
  if (value.indexOf("+") !== -1) value = value.replace(/\+/g, " ");
  return tryDecodeURIComponent(value);
}, "_decodeURI");
var _getQueryParam = /* @__PURE__ */ __name((url, key, multiple) => {
  const hashIndex = url.indexOf("#", 8);
  if (hashIndex !== -1) url = url.slice(0, hashIndex);
  let encoded;
  if (!multiple && key && !/[%+&=]/.test(key)) {
    const queryIndex = url.indexOf("?", 8);
    let keyIndex2 = queryIndex;
    if (keyIndex2 === -1) return;
    if (!url.startsWith(key, keyIndex2 + 1)) keyIndex2 = url.indexOf(`&${key}`, keyIndex2 + 1);
    while (keyIndex2 !== -1) {
      const trailingKeyCode = url.charCodeAt(keyIndex2 + key.length + 1);
      if (trailingKeyCode === 61 || trailingKeyCode === 38 || isNaN(trailingKeyCode)) {
        if (keyIndex2 > queryIndex && /(?:^|&)[^=&]*[%+]/.test(url.slice(queryIndex + 1, keyIndex2))) break;
        if (trailingKeyCode === 61) {
          const valueIndex = keyIndex2 + key.length + 2;
          const endIndex = url.indexOf("&", valueIndex);
          return _decodeURI(url.slice(valueIndex, endIndex === -1 ? void 0 : endIndex));
        }
        return "";
      }
      keyIndex2 = url.indexOf(`&${key}`, keyIndex2 + 1);
    }
    encoded = /[%+]/.test(url);
    if (!encoded) return;
  }
  const results = /* @__PURE__ */ Object.create(null);
  encoded ??= /[%+]/.test(url);
  let keyIndex = url.indexOf("?", 8);
  while (keyIndex !== -1) {
    const nextKeyIndex = url.indexOf("&", keyIndex + 1);
    let valueIndex = url.indexOf("=", keyIndex);
    if (valueIndex > nextKeyIndex && nextKeyIndex !== -1) valueIndex = -1;
    let name = url.slice(keyIndex + 1, valueIndex === -1 ? nextKeyIndex === -1 ? void 0 : nextKeyIndex : valueIndex);
    if (encoded) name = _decodeURI(name);
    keyIndex = nextKeyIndex;
    if (name === "") continue;
    let value;
    if (valueIndex === -1) value = "";
    else {
      value = url.slice(valueIndex + 1, nextKeyIndex === -1 ? void 0 : nextKeyIndex);
      if (encoded) value = _decodeURI(value);
    }
    if (multiple) {
      if (!(results[name] && Array.isArray(results[name]))) results[name] = [];
      results[name].push(value);
    } else results[name] ??= value;
  }
  return key ? results[key] : results;
}, "_getQueryParam");
var getQueryParam = _getQueryParam;
var getQueryParams = /* @__PURE__ */ __name((url, key) => {
  return _getQueryParam(url, key, true);
}, "getQueryParams");
var decodeURIComponent_ = decodeURIComponent;

// ../claw-world-island/node_modules/hono/dist/request.js
var HonoRequest = class {
  static {
    __name(this, "HonoRequest");
  }
  /**
  * `.raw` can get the raw Request object.
  *
  * @see {@link https://hono.dev/docs/api/request#raw}
  *
  * @example
  * ```ts
  * // For Cloudflare Workers
  * app.post('/', async (c) => {
  *   const metadata = c.req.raw.cf?.hostMetadata?
  *   ...
  * })
  * ```
  */
  raw;
  #validatedData;
  #matchResult;
  routeIndex = 0;
  /**
  * `.path` can get the pathname of the request.
  *
  * @see {@link https://hono.dev/docs/api/request#path}
  *
  * @example
  * ```ts
  * app.get('/about/me', (c) => {
  *   const pathname = c.req.path // `/about/me`
  * })
  * ```
  */
  path;
  bodyCache = {};
  constructor(request, path = "/", matchResult = [[]]) {
    this.raw = request;
    this.path = path;
    this.#matchResult = matchResult;
  }
  param(key) {
    return key ? this.#getDecodedParam(key) : this.#getAllDecodedParams();
  }
  #getDecodedParam(key) {
    const paramKey = this.#matchResult[0][this.routeIndex]?.[1][key];
    const param = this.#getParamValue(paramKey);
    return param && tryDecodeURIComponent(param);
  }
  #getAllDecodedParams() {
    const decoded = {};
    const keys = Object.keys(this.#matchResult[0][this.routeIndex]?.[1] ?? {});
    for (const key of keys) {
      const value = this.#getParamValue(this.#matchResult[0][this.routeIndex][1][key]);
      if (value !== void 0) decoded[key] = tryDecodeURIComponent(value);
    }
    return decoded;
  }
  #getParamValue(paramKey) {
    return this.#matchResult[1] ? this.#matchResult[1][paramKey] : paramKey;
  }
  query(key) {
    return getQueryParam(this.url, key);
  }
  queries(key) {
    return getQueryParams(this.url, key);
  }
  header(name) {
    if (name) return this.raw.headers.get(name) ?? void 0;
    const headerData = /* @__PURE__ */ Object.create(null);
    this.raw.headers.forEach((value, key) => {
      headerData[key] = value;
    });
    return headerData;
  }
  async parseBody(options) {
    return parseBody(this, options);
  }
  #cachedBody = /* @__PURE__ */ __name((key) => {
    const { bodyCache, raw: raw2 } = this;
    const cachedBody = bodyCache[key];
    if (cachedBody) return cachedBody;
    for (const anyCachedKey in bodyCache) return bodyCache[anyCachedKey].then((body) => {
      if (anyCachedKey === "json") body = JSON.stringify(body);
      const contentType = anyCachedKey === "formData" ? void 0 : raw2.headers.get("content-type");
      return new Response(body, { headers: contentType ? { "Content-Type": contentType } : void 0 })[key]();
    });
    return bodyCache[key] = raw2[key]();
  }, "#cachedBody");
  /**
  * `.json()` can parse Request body of type `application/json`
  *
  * @see {@link https://hono.dev/docs/api/request#json}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.json()
  * })
  * ```
  */
  json() {
    return this.#cachedBody("text").then((text) => JSON.parse(text));
  }
  /**
  * `.text()` can parse Request body of type `text/plain`
  *
  * @see {@link https://hono.dev/docs/api/request#text}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.text()
  * })
  * ```
  */
  text() {
    return this.#cachedBody("text");
  }
  /**
  * `.arrayBuffer()` parse Request body as an `ArrayBuffer`
  *
  * @see {@link https://hono.dev/docs/api/request#arraybuffer}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.arrayBuffer()
  * })
  * ```
  */
  arrayBuffer() {
    return this.#cachedBody("arrayBuffer");
  }
  /**
  * `.bytes()` parses the request body as a `Uint8Array`.
  *
  * @see {@link https://hono.dev/docs/api/request#bytes}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.bytes()
  * })
  * ```
  */
  bytes() {
    return this.#cachedBody("arrayBuffer").then((buffer) => new Uint8Array(buffer));
  }
  /**
  * Parses the request body as a `Blob`.
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.blob();
  * });
  * ```
  * @see https://hono.dev/docs/api/request#blob
  */
  blob() {
    return this.#cachedBody("blob");
  }
  /**
  * Parses the request body as `FormData`.
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.formData();
  * });
  * ```
  * @see https://hono.dev/docs/api/request#formdata
  */
  formData() {
    return this.#cachedBody("formData");
  }
  /**
  * Adds validated data to the request.
  *
  * @param target - The target of the validation.
  * @param data - The validated data to add.
  */
  addValidatedData(target, data) {
    (this.#validatedData ??= {})[target] = data;
  }
  valid(target) {
    return this.#validatedData?.[target];
  }
  /**
  * `.url` can get the request url strings.
  *
  * @see {@link https://hono.dev/docs/api/request#url}
  *
  * @example
  * ```ts
  * app.get('/about/me', (c) => {
  *   const url = c.req.url // `http://localhost:8787/about/me`
  *   ...
  * })
  * ```
  */
  get url() {
    return this.raw.url;
  }
  /**
  * `.method` can get the method name of the request.
  *
  * @see {@link https://hono.dev/docs/api/request#method}
  *
  * @example
  * ```ts
  * app.get('/about/me', (c) => {
  *   const method = c.req.method // `GET`
  * })
  * ```
  */
  get method() {
    return this.raw.method;
  }
  get [GET_MATCH_RESULT]() {
    return this.#matchResult;
  }
  /**
  * `.matchedRoutes` can return a matched route in the handler
  *
  * @deprecated
  *
  * Use matchedRoutes helper defined in "hono/route" instead.
  *
  * @see {@link https://hono.dev/docs/api/request#matchedroutes}
  *
  * @example
  * ```ts
  * app.use('*', async function logger(c, next) {
  *   await next()
  *   c.req.matchedRoutes.forEach(({ handler, method, path }, i) => {
  *     const name = handler.name || (handler.length < 2 ? '[handler]' : '[middleware]')
  *     console.log(
  *       method,
  *       ' ',
  *       path,
  *       ' '.repeat(Math.max(10 - path.length, 0)),
  *       name,
  *       i === c.req.routeIndex ? '<- respond from here' : ''
  *     )
  *   })
  * })
  * ```
  */
  get matchedRoutes() {
    return this.#matchResult[0].map(([[, route]]) => route);
  }
  /**
  * `.routePath` can retrieve the path registered within the handler
  *
  * @deprecated
  *
  * Use routePath helper defined in "hono/route" instead.
  *
  * @see {@link https://hono.dev/docs/api/request#routepath}
  *
  * @example
  * ```ts
  * app.get('/posts/:id', (c) => {
  *   return c.json({ path: c.req.routePath })
  * })
  * ```
  */
  get routePath() {
    return this.#matchResult[0].map(([[, route]]) => route)[this.routeIndex].path;
  }
};

// ../claw-world-island/node_modules/hono/dist/utils/html.js
var HtmlEscapedCallbackPhase = {
  Stringify: 1,
  BeforeStream: 2,
  Stream: 3
};
var raw = /* @__PURE__ */ __name((value, callbacks) => {
  const escapedString = new String(value);
  escapedString.isEscaped = true;
  escapedString.callbacks = callbacks;
  return escapedString;
}, "raw");
var resolveCallback = /* @__PURE__ */ __name(async (str, phase, preserveCallbacks, context, buffer) => {
  if (typeof str === "object" && !(str instanceof String)) {
    if (!(str instanceof Promise)) str = str.toString();
    if (str instanceof Promise) str = await str;
  }
  const callbacks = str.callbacks;
  if (!callbacks?.length) return Promise.resolve(str);
  if (buffer) buffer[0] += str;
  else buffer = [str];
  const resStr = Promise.all(callbacks.map((c) => c({
    phase,
    buffer,
    context
  }))).then((res) => Promise.all(res.filter(Boolean).map((str2) => resolveCallback(str2, phase, false, context, buffer))).then(() => buffer[0]));
  if (preserveCallbacks) return raw(await resStr, callbacks);
  else return resStr;
}, "resolveCallback");

// ../claw-world-island/node_modules/hono/dist/context.js
var TEXT_PLAIN = "text/plain; charset=UTF-8";
var setDefaultContentType = /* @__PURE__ */ __name((contentType, headers) => {
  return {
    "Content-Type": contentType,
    ...headers
  };
}, "setDefaultContentType");
var createResponseInstance = /* @__PURE__ */ __name((body, init) => new Response(body, init), "createResponseInstance");
var Context = class {
  static {
    __name(this, "Context");
  }
  #rawRequest;
  #req;
  /**
  * `.env` can get bindings (environment variables, secrets, KV namespaces, D1 database, R2 bucket etc.) in Cloudflare Workers.
  *
  * @see {@link https://hono.dev/docs/api/context#env}
  *
  * @example
  * ```ts
  * // Environment object for Cloudflare Workers
  * app.get('*', async c => {
  *   const counter = c.env.COUNTER
  * })
  * ```
  */
  env = {};
  #var;
  finalized = false;
  /**
  * `.error` can get the error object from the middleware if the Handler throws an error.
  *
  * @see {@link https://hono.dev/docs/api/context#error}
  *
  * @example
  * ```ts
  * app.use('*', async (c, next) => {
  *   await next()
  *   if (c.error) {
  *     // do something...
  *   }
  * })
  * ```
  */
  error;
  #status;
  #executionCtx;
  #res;
  #layout;
  #renderer;
  #notFoundHandler;
  #preparedHeaders;
  #matchResult;
  #path;
  /**
  * Creates an instance of the Context class.
  *
  * @param req - The Request object.
  * @param options - Optional configuration options for the context.
  */
  constructor(req, options) {
    this.#rawRequest = req;
    if (options) {
      this.#executionCtx = options.executionCtx;
      this.env = options.env;
      this.#notFoundHandler = options.notFoundHandler;
      this.#path = options.path;
      this.#matchResult = options.matchResult;
    }
  }
  /**
  * `.req` is the instance of {@link HonoRequest}.
  */
  get req() {
    this.#req ??= new HonoRequest(this.#rawRequest, this.#path, this.#matchResult);
    return this.#req;
  }
  /**
  * @see {@link https://hono.dev/docs/api/context#event}
  * The FetchEvent associated with the current request.
  *
  * @throws Will throw an error if the context does not have a FetchEvent.
  */
  get event() {
    if (this.#executionCtx && "respondWith" in this.#executionCtx) return this.#executionCtx;
    else throw Error("This context has no FetchEvent");
  }
  /**
  * @see {@link https://hono.dev/docs/api/context#executionctx}
  * The ExecutionContext associated with the current request.
  *
  * @throws Will throw an error if the context does not have an ExecutionContext.
  */
  get executionCtx() {
    if (this.#executionCtx) return this.#executionCtx;
    else throw Error("This context has no ExecutionContext");
  }
  /**
  * @see {@link https://hono.dev/docs/api/context#res}
  * The Response object for the current request.
  */
  get res() {
    return this.#res ||= createResponseInstance(null, { headers: this.#preparedHeaders ??= new Headers() });
  }
  /**
  * Sets the Response object for the current request.
  *
  * @param _res - The Response object to set.
  */
  set res(_res) {
    if (this.#res && _res) {
      _res = createResponseInstance(_res.body, _res);
      for (const [k, v] of this.#res.headers.entries()) {
        if (k === "content-type") continue;
        if (k === "set-cookie") {
          const cookies = this.#res.headers.getSetCookie();
          _res.headers.delete("set-cookie");
          for (const cookie of cookies) _res.headers.append("set-cookie", cookie);
        } else _res.headers.set(k, v);
      }
    }
    this.#res = _res;
    this.finalized = true;
  }
  /**
  * `.render()` can create a response within a layout.
  *
  * @see {@link https://hono.dev/docs/api/context#render-setrenderer}
  *
  * @example
  * ```ts
  * app.get('/', (c) => {
  *   return c.render('Hello!')
  * })
  * ```
  */
  render = /* @__PURE__ */ __name((...args) => {
    this.#renderer ??= (content) => this.html(content);
    return this.#renderer(...args);
  }, "render");
  /**
  * Sets the layout for the response.
  *
  * @param layout - The layout to set.
  * @returns The layout function.
  */
  setLayout = /* @__PURE__ */ __name((layout) => this.#layout = layout, "setLayout");
  /**
  * Gets the current layout for the response.
  *
  * @returns The current layout function.
  */
  getLayout = /* @__PURE__ */ __name(() => this.#layout, "getLayout");
  /**
  * `.setRenderer()` can set the layout in the custom middleware.
  *
  * @see {@link https://hono.dev/docs/api/context#render-setrenderer}
  *
  * @example
  * ```tsx
  * app.use('*', async (c, next) => {
  *   c.setRenderer((content) => {
  *     return c.html(
  *       <html>
  *         <body>
  *           <p>{content}</p>
  *         </body>
  *       </html>
  *     )
  *   })
  *   await next()
  * })
  * ```
  */
  setRenderer = /* @__PURE__ */ __name((renderer) => {
    this.#renderer = renderer;
  }, "setRenderer");
  /**
  * `.header()` can set headers.
  *
  * @see {@link https://hono.dev/docs/api/context#header}
  *
  * @example
  * ```ts
  * app.get('/welcome', (c) => {
  *   // Set headers
  *   c.header('X-Message', 'Hello!')
  *   c.header('Content-Type', 'text/plain')
  *
  *   // Append multiple headers using the append option (e.g. Vary)
  *   c.header('Vary', 'Accept-Encoding', { append: true })
  *   c.header('Vary', 'User-Agent', { append: true })
  *
  *   return c.body('Thank you for coming')
  * })
  * ```
  */
  header = /* @__PURE__ */ __name((name, value, options) => {
    if (this.finalized && !this.#res.bodyUsed) this.#res = createResponseInstance(this.#res.body, this.#res);
    const headers = this.#res ? this.#res.headers : this.#preparedHeaders ??= new Headers();
    if (value === void 0) headers.delete(name);
    else if (options?.append) headers.append(name, value);
    else headers.set(name, value);
  }, "header");
  status = /* @__PURE__ */ __name((status) => {
    this.#status = status;
  }, "status");
  /**
  * `.set()` can set the value specified by the key.
  *
  * @see {@link https://hono.dev/docs/api/context#set-get}
  *
  * @example
  * ```ts
  * app.use('*', async (c, next) => {
  *   c.set('message', 'Hono is hot!!')
  *   await next()
  * })
  * ```
  */
  set = /* @__PURE__ */ __name((key, value) => {
    this.#var ??= /* @__PURE__ */ new Map();
    this.#var.set(key, value);
  }, "set");
  /**
  * `.get()` can use the value specified by the key.
  *
  * @see {@link https://hono.dev/docs/api/context#set-get}
  *
  * @example
  * ```ts
  * app.get('/', (c) => {
  *   const message = c.get('message')
  *   return c.text(`The message is "${message}"`)
  * })
  * ```
  */
  get = /* @__PURE__ */ __name((key) => {
    return this.#var ? this.#var.get(key) : void 0;
  }, "get");
  /**
  * `.var` can access the value of a variable.
  *
  * @see {@link https://hono.dev/docs/api/context#var}
  *
  * @example
  * ```ts
  * const result = c.var.client.oneMethod()
  * ```
  */
  get var() {
    if (!this.#var) return {};
    return Object.fromEntries(this.#var);
  }
  #newResponse(data, arg, headers) {
    let responseHeaders = this.#res ? new Headers(this.#res.headers) : this.#preparedHeaders;
    if (typeof arg === "object" && arg.headers) {
      responseHeaders ??= new Headers();
      for (const [key, value] of new Headers(arg.headers)) if (key === "set-cookie") responseHeaders.append(key, value);
      else responseHeaders.set(key, value);
    }
    if (headers) {
      if (!responseHeaders) {
        let count = 0;
        for (const k in headers) if (++count > 1 || typeof headers[k] !== "string") {
          responseHeaders = new Headers();
          break;
        }
      }
      if (responseHeaders) for (const k in headers) {
        const v = headers[k];
        if (typeof v === "string") responseHeaders.set(k, v);
        else {
          responseHeaders.delete(k);
          for (const v2 of v) responseHeaders.append(k, v2);
        }
      }
    }
    const status = typeof arg === "number" ? arg : arg?.status ?? this.#status;
    return createResponseInstance(data, {
      status,
      headers: responseHeaders ?? headers
    });
  }
  newResponse = /* @__PURE__ */ __name((...args) => this.#newResponse(...args), "newResponse");
  /**
  * `.body()` can return the HTTP response.
  * You can set headers with `.header()` and set HTTP status code with `.status`.
  * This can also be set in `.text()`, `.json()` and so on.
  *
  * @see {@link https://hono.dev/docs/api/context#body}
  *
  * @example
  * ```ts
  * app.get('/welcome', (c) => {
  *   // Set headers
  *   c.header('X-Message', 'Hello!')
  *   c.header('Content-Type', 'text/plain')
  *   // Set HTTP status code
  *   c.status(201)
  *
  *   // Return the response body
  *   return c.body('Thank you for coming')
  * })
  * ```
  */
  body = /* @__PURE__ */ __name((data, arg, headers) => this.#newResponse(data, arg, headers), "body");
  /**
  * `.text()` can render text as `Content-Type:text/plain`.
  *
  * @see {@link https://hono.dev/docs/api/context#text}
  *
  * @example
  * ```ts
  * app.get('/say', (c) => {
  *   return c.text('Hello!')
  * })
  * ```
  */
  text = /* @__PURE__ */ __name((text, arg, headers) => {
    return !this.#preparedHeaders && !this.#status && !arg && !headers && !this.finalized ? new Response(text) : this.#newResponse(text, arg, setDefaultContentType(TEXT_PLAIN, headers));
  }, "text");
  /**
  * `.json()` can render JSON as `Content-Type:application/json`.
  *
  * @see {@link https://hono.dev/docs/api/context#json}
  *
  * @example
  * ```ts
  * app.get('/api', (c) => {
  *   return c.json({ message: 'Hello!' })
  * })
  * ```
  */
  json = /* @__PURE__ */ __name((object, arg, headers) => {
    return this.#newResponse(JSON.stringify(object), arg, setDefaultContentType("application/json", headers));
  }, "json");
  html = /* @__PURE__ */ __name((html, arg, headers) => {
    const res = /* @__PURE__ */ __name((html2) => this.#newResponse(html2, arg, setDefaultContentType("text/html; charset=UTF-8", headers)), "res");
    return typeof html === "object" ? resolveCallback(html, HtmlEscapedCallbackPhase.Stringify, false, {}).then(res) : res(html);
  }, "html");
  /**
  * `.redirect()` can Redirect, default status code is 302.
  *
  * @see {@link https://hono.dev/docs/api/context#redirect}
  *
  * @example
  * ```ts
  * app.get('/redirect', (c) => {
  *   return c.redirect('/')
  * })
  * app.get('/redirect-permanently', (c) => {
  *   return c.redirect('/', 301)
  * })
  * ```
  */
  redirect = /* @__PURE__ */ __name((location, status) => {
    const locationString = String(location);
    this.header("Location", !/[^\x00-\xFF]/.test(locationString) ? locationString : encodeURI(locationString));
    return this.newResponse(null, status ?? 302);
  }, "redirect");
  /**
  * `.notFound()` can return the Not Found Response.
  *
  * @see {@link https://hono.dev/docs/api/context#notfound}
  *
  * @example
  * ```ts
  * app.get('/notfound', (c) => {
  *   return c.notFound()
  * })
  * ```
  */
  notFound = /* @__PURE__ */ __name(() => {
    this.#notFoundHandler ??= () => createResponseInstance();
    return this.#notFoundHandler(this);
  }, "notFound");
};

// ../claw-world-island/node_modules/hono/dist/compose.js
var compose = /* @__PURE__ */ __name((middleware, onError, onNotFound) => {
  return (context, next) => {
    let index = -1;
    return dispatch(0);
    async function dispatch(i) {
      if (i <= index) throw new Error("next() called multiple times");
      index = i;
      let res;
      let isError = false;
      let handler;
      if (middleware[i]) {
        handler = middleware[i][0][0];
        context.req.routeIndex = i;
      } else handler = i === middleware.length && next || void 0;
      if (handler) try {
        res = await handler(context, () => dispatch(i + 1));
      } catch (err) {
        if (err instanceof Error && onError) {
          context.error = err;
          res = await onError(err, context);
          isError = true;
        } else throw err;
      }
      else if (context.finalized === false && onNotFound) res = await onNotFound(context);
      if (res && (context.finalized === false || isError)) context.res = res;
      return context;
    }
    __name(dispatch, "dispatch");
  };
}, "compose");

// ../claw-world-island/node_modules/hono/dist/helper/route/index.js
var matchedRoutes = /* @__PURE__ */ __name((c) => c.req[GET_MATCH_RESULT][0].map(([[, route]]) => route), "matchedRoutes");
var routePath = /* @__PURE__ */ __name((c, index) => matchedRoutes(c).at(index ?? c.req.routeIndex)?.path ?? "", "routePath");

// ../claw-world-island/node_modules/hono/dist/router.js
var METHODS = [
  "get",
  "post",
  "put",
  "delete",
  "options",
  "patch",
  "query"
];
var MESSAGE_MATCHER_IS_ALREADY_BUILT = "Can not add a route since the matcher is already built.";
var UnsupportedPathError = class extends Error {
  static {
    __name(this, "UnsupportedPathError");
  }
};

// ../claw-world-island/node_modules/hono/dist/utils/constants.js
var COMPOSED_HANDLER = "__COMPOSED_HANDLER";

// ../claw-world-island/node_modules/hono/dist/utils/mount.js
var countTrailingSlashes = /* @__PURE__ */ __name((path) => {
  let index = path.length;
  while (index > 0 && path.charCodeAt(index - 1) === 47) index--;
  return path.length - index;
}, "countTrailingSlashes");
var getPathPrefixLength = /* @__PURE__ */ __name((c, pathPrefix, routePath2) => {
  if (!/[:*]/.test(pathPrefix)) return pathPrefix.length;
  const path = c.req.path;
  const matchResult = c.req[GET_MATCH_RESULT];
  const paramNames = /* @__PURE__ */ new Set();
  let length = 0;
  for (const part of splitRoutingPath(pathPrefix)) {
    if (part[0] === ":" && part.endsWith("}?")) throw new Error(`mount(): Optional regular expression parameters are not supported in "${routePath2}".`);
    const pattern = getPattern(part);
    if (pattern && pattern !== "*") {
      const name = pattern[1];
      if (paramNames.has(name)) throw new Error(`mount(): Duplicate path parameter "${name}" in "${routePath2}".`);
      paramNames.add(name);
    }
    if (pattern && pattern !== "*" && pattern[2] !== true) {
      const value = matchResult.length === 2 ? matchResult[1][matchResult[0][c.req.routeIndex][1][pattern[1]]] : matchResult[0][c.req.routeIndex][1][pattern[1]];
      length += value.length + 1;
    } else if (pattern || part.endsWith("*")) {
      const end = path.indexOf("/", length + 1);
      length = end === -1 ? path.length : end;
    } else length += part.length + 1;
  }
  return length;
}, "getPathPrefixLength");
var createMountedRequest = /* @__PURE__ */ __name((c, pathPrefix, routePath2) => {
  if (/[^/]\*$/.test(routePath2)) throw new Error(`mount(): Wildcard must follow "/" in "${routePath2}".`);
  const prefixLength = getPathPrefixLength(c, pathPrefix, routePath2);
  const path = c.req.path.slice(prefixLength) || "/";
  if (prefixLength > c.req.path.length || path[0] !== "/" || /\/(?:\.|%2e){1,2}(?:\/|$)/i.test(path)) throw new HTTPException(400, { message: "Invalid mounted path" });
  const rawUrl = c.req.raw.url;
  if (/^[^/?#]*\/\/[^/?#\\]*[?#\\]/.test(rawUrl)) throw new HTTPException(400, { message: "Invalid mounted path" });
  const rawPathEnd = rawUrl.search(/[?#]/);
  const rawTrailingSlashes = countTrailingSlashes(rawPathEnd === -1 ? rawUrl : rawUrl.slice(0, rawPathEnd));
  if (rawTrailingSlashes > 1 && countTrailingSlashes(c.req.path) === rawTrailingSlashes - 1) throw new HTTPException(400, { message: "Invalid mounted path" });
  const url = new URL(rawUrl);
  url.pathname = path.replace(/[\\\t\n\r]/g, encodeURIComponent);
  if (path.includes("%")) {
  }
  return new Request(url, c.req.raw);
}, "createMountedRequest");

// ../claw-world-island/node_modules/hono/dist/hono-base.js
var notFoundHandler = /* @__PURE__ */ __name((c) => {
  return c.text("404 Not Found", 404);
}, "notFoundHandler");
var errorHandler = /* @__PURE__ */ __name((err, c) => {
  if ("getResponse" in err) {
    const res = err.getResponse();
    return c.newResponse(res.body, res);
  }
  console.error(err);
  return c.text("Internal Server Error", 500);
}, "errorHandler");
var Hono = class Hono2 {
  static {
    __name(this, "Hono");
  }
  get;
  post;
  put;
  delete;
  options;
  patch;
  query;
  all;
  on;
  use;
  router;
  getPath;
  _basePath = "/";
  #path = "/";
  routes = [];
  constructor(options = {}) {
    [...METHODS, "all"].forEach((method) => {
      this[method] = (args1, ...args) => {
        const methodName = method.toUpperCase();
        if (typeof args1 === "string") this.#path = args1;
        else this.#addRoute(methodName, this.#path, args1);
        args.forEach((handler) => {
          this.#addRoute(methodName, this.#path, handler);
        });
        return this;
      };
    });
    this.on = (method, path, ...handlers) => {
      for (const p of [path].flat()) {
        this.#path = p;
        for (const m of [method].flat()) {
          const methodName = m.toUpperCase();
          for (const handler of handlers) this.#addRoute(methodName, this.#path, handler);
        }
      }
      return this;
    };
    this.use = (arg1, ...handlers) => {
      if (typeof arg1 === "string") this.#path = arg1;
      else {
        this.#path = "*";
        handlers.unshift(arg1);
      }
      handlers.forEach((handler) => {
        this.#addRoute("ALL", this.#path, handler);
      });
      return this;
    };
    const { strict, ...optionsWithoutStrict } = options;
    Object.assign(this, optionsWithoutStrict);
    this.getPath = strict ?? true ? options.getPath ?? getPath : getPathNoStrict;
  }
  #clone() {
    const clone = new Hono2({
      router: this.router,
      getPath: this.getPath
    });
    clone.errorHandler = this.errorHandler;
    clone.#notFoundHandler = this.#notFoundHandler;
    clone.routes = this.routes;
    return clone;
  }
  #notFoundHandler = notFoundHandler;
  errorHandler = errorHandler;
  /**
  * `.route()` allows grouping other Hono instance in routes.
  *
  * @see {@link https://hono.dev/docs/api/routing#grouping}
  *
  * @param {string} path - base Path
  * @param {Hono} app - other Hono instance
  * @returns {Hono} routed Hono instance
  *
  * @example
  * ```ts
  * const app = new Hono()
  * const app2 = new Hono()
  *
  * app2.get("/user", (c) => c.text("user"))
  * app.route("/api", app2) // GET /api/user
  * ```
  */
  route(path, app) {
    const subApp = this.basePath(path);
    app.routes.map((r) => {
      let handler;
      if (app.errorHandler === errorHandler) handler = r.handler;
      else {
        handler = /* @__PURE__ */ __name(async (c, next) => (await compose([], app.errorHandler)(c, () => r.handler(c, next))).res, "handler");
        handler[COMPOSED_HANDLER] = r.handler;
      }
      subApp.#addRoute(r.method, r.path, handler, r.basePath);
    });
    return this;
  }
  /**
  * `.basePath()` allows base paths to be specified.
  *
  * @see {@link https://hono.dev/docs/api/routing#base-path}
  *
  * @param {string} path - base Path
  * @returns {Hono} changed Hono instance
  *
  * @example
  * ```ts
  * const api = new Hono().basePath('/api')
  * ```
  */
  basePath(path) {
    const subApp = this.#clone();
    subApp._basePath = mergePath(this._basePath, path);
    return subApp;
  }
  /**
  * `.onError()` handles an error and returns a customized Response.
  *
  * @see {@link https://hono.dev/docs/api/hono#error-handling}
  *
  * @param {ErrorHandler} handler - request Handler for error
  * @returns {Hono} changed Hono instance
  *
  * @example
  * ```ts
  * app.onError((err, c) => {
  *   console.error(`${err}`)
  *   return c.text('Custom Error Message', 500)
  * })
  * ```
  */
  onError = /* @__PURE__ */ __name((handler) => {
    this.errorHandler = handler;
    return this;
  }, "onError");
  /**
  * `.notFound()` allows you to customize a Not Found Response.
  *
  * @see {@link https://hono.dev/docs/api/hono#not-found}
  *
  * @param {NotFoundHandler} handler - request handler for not-found
  * @returns {Hono} changed Hono instance
  *
  * @example
  * ```ts
  * app.notFound((c) => {
  *   return c.text('Custom 404 Message', 404)
  * })
  * ```
  */
  notFound = /* @__PURE__ */ __name((handler) => {
    this.#notFoundHandler = handler;
    return this;
  }, "notFound");
  /**
  * `.mount()` allows you to mount applications built with other frameworks into your Hono application.
  *
  * @deprecated Use `mount()` from `hono/mount` instead. `.mount()` will be removed in v5.
  *
  * @see {@link https://hono.dev/docs/api/hono#mount}
  *
  * @param {string} path - base Path
  * @param {Function} applicationHandler - other Request Handler
  * @param {MountOptions} [options] - options of `.mount()`
  * @returns {Hono} mounted Hono instance
  * @throws {Error} If automatic request rewriting encounters duplicate path parameter names or an optional regular expression parameter.
  * @throws {HTTPException} With status 400 if automatic request rewriting cannot safely preserve the routed path.
  *
  * @example
  * ```ts
  * import { Router as IttyRouter } from 'itty-router'
  * import { Hono } from 'hono'
  * // Create itty-router application
  * const ittyRouter = IttyRouter()
  * // GET /itty-router/hello
  * ittyRouter.get('/hello', () => new Response('Hello from itty-router'))
  *
  * const app = new Hono()
  * app.mount('/itty-router', ittyRouter.handle)
  * ```
  *
  * @example
  * ```ts
  * const app = new Hono()
  * // Send the request to another application without modification.
  * app.mount('/app', anotherApp, {
  *   replaceRequest: (req) => req,
  * })
  * ```
  */
  mount(path, applicationHandler, options) {
    let replaceRequest;
    let optionHandler;
    if (options) {
      if (typeof options === "function") optionHandler = options;
      else {
        optionHandler = options.optionHandler;
        if (options.replaceRequest === false) replaceRequest = /* @__PURE__ */ __name((request) => request, "replaceRequest");
        else replaceRequest = options.replaceRequest;
      }
    }
    const getOptions = optionHandler ? (c) => {
      const options2 = optionHandler(c);
      return Array.isArray(options2) ? options2 : [options2];
    } : (c) => {
      let executionContext = void 0;
      try {
        executionContext = c.executionCtx;
      } catch {
      }
      return [c.env, executionContext];
    };
    const defaultReplaceRequest = /* @__PURE__ */ __name((c) => {
      const mountedRoutePath = routePath(c);
      return createMountedRequest(c, mountedRoutePath.replace(/\/?\*$/, ""), mountedRoutePath);
    }, "defaultReplaceRequest");
    const handler = /* @__PURE__ */ __name(async (c, next) => {
      const res = await applicationHandler(replaceRequest ? replaceRequest(c.req.raw) : defaultReplaceRequest(c), ...getOptions(c));
      if (res) return res;
      await next();
    }, "handler");
    this.#addRoute("ALL", mergePath(path, "*"), handler);
    return this;
  }
  #addRoute(method, path, handler, baseRoutePath) {
    path = mergePath(this._basePath, path);
    const r = {
      basePath: baseRoutePath !== void 0 ? mergePath(this._basePath, baseRoutePath) : this._basePath,
      path,
      method,
      handler
    };
    this.router.add(method, path, [handler, r]);
    this.routes.push(r);
  }
  #handleError(err, c) {
    if (err instanceof Error) return this.errorHandler(err, c);
    throw err;
  }
  #dispatch(request, executionCtx, env, method) {
    if (method === "HEAD") return (async () => new Response(null, await this.#dispatch(request, executionCtx, env, "GET")))();
    const path = this.getPath(request, { env });
    const matchResult = this.router.match(method, path);
    const c = new Context(request, {
      path,
      matchResult,
      env,
      executionCtx,
      notFoundHandler: this.#notFoundHandler
    });
    if (matchResult[0].length === 1) {
      let res;
      try {
        res = matchResult[0][0][0][0](c, async () => {
          c.res = await this.#notFoundHandler(c);
        });
      } catch (err) {
        return this.#handleError(err, c);
      }
      return res instanceof Promise ? res.then((resolved) => resolved || (c.finalized ? c.res : this.#notFoundHandler(c))).catch((err) => this.#handleError(err, c)) : res ?? this.#notFoundHandler(c);
    }
    const composed = compose(matchResult[0], this.errorHandler, this.#notFoundHandler);
    return (async () => {
      try {
        const context = await composed(c);
        if (!context.finalized) throw new Error("Context is not finalized. Did you forget to return a Response object or `await next()`?");
        return context.res;
      } catch (err) {
        return this.#handleError(err, c);
      }
    })();
  }
  /**
  * `.fetch()` will be entry point of your app.
  *
  * @see {@link https://hono.dev/docs/api/hono#fetch}
  *
  * @param {Request} request - request Object of request
  * @param {Env} env - env Object
  * @param {ExecutionContext} executionCtx - context of execution
  * @returns {Response | Promise<Response>} response of request
  *
  */
  fetch = /* @__PURE__ */ __name((request, ...rest) => {
    return this.#dispatch(request, rest[1], rest[0], request.method);
  }, "fetch");
  /**
  * `.request()` is a useful method for testing.
  * You can pass a URL or pathname to send a GET request.
  * app will return a Response object.
  * ```ts
  * test('GET /hello is ok', async () => {
  *   const res = await app.request('/hello')
  *   expect(res.status).toBe(200)
  * })
  * ```
  * @see https://hono.dev/docs/api/hono#request
  */
  request = /* @__PURE__ */ __name((input, requestInit, Env, executionCtx) => {
    if (input instanceof Request) return this.fetch(requestInit ? new Request(input, requestInit) : input, Env, executionCtx);
    input = input.toString();
    return this.fetch(new Request(/^https?:\/\//.test(input) ? input : `http://localhost${mergePath("/", input)}`, requestInit), Env, executionCtx);
  }, "request");
  /**
  * `.fire()` automatically adds a global fetch event listener.
  * This can be useful for environments that adhere to the Service Worker API, such as non-ES module Cloudflare Workers.
  * @deprecated
  * Use `fire` from `hono/service-worker` instead.
  * ```ts
  * import { Hono } from 'hono'
  * import { fire } from 'hono/service-worker'
  *
  * const app = new Hono()
  * // ...
  * fire(app)
  * ```
  * @see https://hono.dev/docs/api/hono#fire
  * @see https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API
  * @see https://developers.cloudflare.com/workers/reference/migrate-to-module-workers/
  */
  fire = /* @__PURE__ */ __name(() => {
    addEventListener("fetch", (event) => {
      event.respondWith(this.#dispatch(event.request, event, void 0, event.request.method));
    });
  }, "fire");
};

// ../claw-world-island/node_modules/hono/dist/router/utils.js
var createNullObject = /* @__PURE__ */ __name(() => /* @__PURE__ */ Object.create(null), "createNullObject");

// ../claw-world-island/node_modules/hono/dist/router/reg-exp-router/matcher.js
var emptyParam = [];
function match(method, path) {
  const matchers = this.buildAllMatchers();
  const match2 = /* @__PURE__ */ __name(((method2, path2) => {
    const matcher = matchers[method2] || matchers["ALL"];
    const staticMatch = matcher[2][path2];
    if (staticMatch) return staticMatch;
    const match3 = path2.match(matcher[0]);
    if (!match3) return [[], emptyParam];
    const index = match3.indexOf("", 1);
    return [matcher[1][index], match3];
  }), "match");
  this.match = match2;
  return match2(method, path);
}
__name(match, "match");

// ../claw-world-island/node_modules/hono/dist/router/reg-exp-router/node.js
var LABEL_REG_EXP_STR = "[^/]+";
var ONLY_WILDCARD_REG_EXP_STR = "[^]*";
var TAIL_WILDCARD_REG_EXP_STR = "(?:|/[^]*)";
var PATH_ERROR = /* @__PURE__ */ Symbol();
var regExpMetaChars = /* @__PURE__ */ new Set(".\\+*[^]$()");
function compareKey(a, b) {
  if (a.length === 1) return b.length === 1 ? a < b ? -1 : 1 : -1;
  if (b.length === 1) return 1;
  if (a === "[^]*" || a === "(?:|/[^]*)") return b === "[^]*" ? -1 : 1;
  else if (b === "[^]*" || b === "(?:|/[^]*)") return -1;
  if (a === "[^/]+") return 1;
  else if (b === "[^/]+") return -1;
  return a.length === b.length ? a < b ? -1 : 1 : b.length - a.length;
}
__name(compareKey, "compareKey");
var Node = class Node2 {
  static {
    __name(this, "Node");
  }
  #index;
  #varIndex;
  #children = createNullObject();
  insert(tokens, index, paramMap, context, keys) {
    let node = this;
    for (let i = 0, len = tokens.length; i < len; i++) {
      const token = tokens[i];
      const pattern = token.length === 1 ? token === "*" ? i === len - 1 ? [
        "",
        "",
        ONLY_WILDCARD_REG_EXP_STR
      ] : [
        "",
        "",
        LABEL_REG_EXP_STR
      ] : null : token === "/*" ? [
        "",
        "",
        TAIL_WILDCARD_REG_EXP_STR
      ] : token.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/);
      let nextNode;
      if (pattern) {
        const name = pattern[1];
        let regexpStr = pattern[2] || "[^/]+";
        if (name && pattern[2]) {
          if (new RegExp(regexpStr).test("")) throw PATH_ERROR;
          regexpStr = regexpStr.replace(/^\((?!\?:)(?=[^)]+\)$)/, "(?:");
          if (/\((?!\?:)/.test(regexpStr)) throw PATH_ERROR;
          if (regexpStr.length === 1 && regExpMetaChars.has(regexpStr)) throw PATH_ERROR;
        }
        keys.push(regexpStr);
        nextNode = node.#children[regexpStr];
        if (!nextNode) {
          if (regexpStr !== "[^]*" && regexpStr !== "(?:|/[^]*)") {
            for (const k in node.#children) if ((regexpStr.length > 1 || k.length > 1) && k !== "[^]*" && k !== "(?:|/[^]*)") throw PATH_ERROR;
          }
          nextNode = node.#children[regexpStr] = new Node2();
        }
        if (name !== "") {
          nextNode.#varIndex ??= context.varIndex++;
          paramMap.push([name, nextNode.#varIndex]);
        }
      } else {
        keys.push(token);
        nextNode = node.#children[token];
        if (!nextNode) {
          for (const k in node.#children) if (k.length > 1 && k !== "[^]*" && k !== "(?:|/[^]*)") throw PATH_ERROR;
          nextNode = node.#children[token] = new Node2();
        }
      }
      node = nextNode;
    }
    if (node.#index !== void 0) throw PATH_ERROR;
    node.#index = index;
  }
  buildRegExpStr() {
    const strList = Object.keys(this.#children).sort(compareKey).map((k) => {
      const c = this.#children[k];
      const childStr = c.buildRegExpStr();
      return childStr === "" ? "" : (typeof c.#varIndex === "number" ? `(${k})@${c.#varIndex}` : regExpMetaChars.has(k) ? `\\${k}` : k) + childStr;
    }).filter(Boolean);
    if (typeof this.#index === "number" && this.#index !== -1) strList.unshift(`#${this.#index}`);
    if (strList.length === 0) return "";
    if (strList.length === 1) return strList[0];
    return "(?:" + strList.join("|") + ")";
  }
};

// ../claw-world-island/node_modules/hono/dist/router/reg-exp-router/trie.js
var Trie = class {
  static {
    __name(this, "Trie");
  }
  #context = { varIndex: 0 };
  #root = new Node();
  #index = 0;
  paths = createNullObject();
  insert(path, isStatic) {
    const keys = [];
    if (isStatic) {
      this.#root.insert(path.split(""), -1, [], this.#context, keys);
      this.paths[path] = [
        -1,
        [],
        keys
      ];
      return;
    }
    const paramAssoc = [];
    const groups = [];
    let markedPath = path;
    for (let i = 0; ; ) {
      let replaced = false;
      markedPath = markedPath.replace(/\{(?:\{[\d,]+\}|[^}])+\}/g, (m) => {
        const mark = `@\\${i}`;
        groups[i] = [mark, m];
        i++;
        replaced = true;
        return mark;
      });
      if (!replaced) break;
    }
    const tokens = markedPath.match(/(?::[^\/]+)|(?:\/\*$)|./gs) || [];
    for (let i = groups.length - 1; i >= 0; i--) {
      const [mark] = groups[i];
      for (let j = tokens.length - 1; j >= 0; j--) if (tokens[j].indexOf(mark) !== -1) {
        tokens[j] = tokens[j].replace(mark, groups[i][1]);
        break;
      }
    }
    this.#root.insert(tokens, this.#index, paramAssoc, this.#context, keys);
    this.paths[path] = [
      this.#index++,
      paramAssoc,
      keys
    ];
  }
  buildRegExp() {
    let regexp = this.#root.buildRegExpStr();
    if (regexp === "") return [
      /^$/,
      [],
      []
    ];
    let captureIndex = 0;
    const indexReplacementMap = [];
    const paramReplacementMap = [];
    regexp = regexp.replace(/#(\d+)|@(\d+)|\.\*\$/g, (_, handlerIndex, paramIndex) => {
      if (handlerIndex !== void 0) {
        indexReplacementMap[++captureIndex] = Number(handlerIndex);
        return "$()";
      }
      if (paramIndex !== void 0) {
        paramReplacementMap[Number(paramIndex)] = ++captureIndex;
        return "";
      }
      return "";
    });
    return [
      new RegExp(`^${regexp}`),
      indexReplacementMap,
      paramReplacementMap
    ];
  }
};

// ../claw-world-island/node_modules/hono/dist/router/reg-exp-router/router.js
function endsWithWildcard(keys) {
  const tail = keys[keys.length - 1];
  return tail === "[^]*" || tail === "(?:|/[^]*)";
}
__name(endsWithWildcard, "endsWithWildcard");
function covers(wildcard, target) {
  const last = wildcard.length - 1;
  for (let i = 0; i < last; i++) if (wildcard[i] !== target[i]) return false;
  return wildcard[last] === "[^]*" || target.length === last || target[last] === "/";
}
__name(covers, "covers");
var RegExpRouter = class {
  static {
    __name(this, "RegExpRouter");
  }
  name = "RegExpRouter";
  #handlers;
  #tries;
  constructor() {
    this.#handlers = { ["ALL"]: [] };
    this.#tries = { ["ALL"]: new Trie() };
  }
  #insertPath(method, path) {
    try {
      this.#tries[method].insert(path, !/\*|\/:/.test(path));
    } catch (e) {
      throw e === PATH_ERROR ? new UnsupportedPathError(path) : e;
    }
  }
  add(method, path, handler) {
    const handlers = this.#handlers;
    if (!handlers) throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT);
    const tries = this.#tries;
    if (!handlers[method]) {
      tries[method] = new Trie();
      handlers[method] = [...handlers["ALL"]];
      for (const p in tries["ALL"].paths) this.#insertPath(method, p);
    }
    if (path === "/*") path = "*";
    const methods = method === "ALL" ? Object.keys(handlers) : [method];
    const paths = checkOptionalParameter(path) || [path];
    for (const path2 of paths) for (const m of methods) {
      if (!tries[m].paths[path2]) this.#insertPath(m, path2);
      handlers[m].push([handler, path2]);
    }
  }
  match = match;
  buildAllMatchers() {
    const matchers = createNullObject();
    for (const method of Object.keys(this.#handlers)) matchers[method] = this.#buildMatcher(method);
    this.#handlers = this.#tries = void 0;
    return matchers;
  }
  #buildMatcher(method) {
    const handlers = this.#handlers[method];
    const trie = this.#tries[method];
    const staticMap = createNullObject();
    const handlerData = [];
    const [regexp, indexReplacementMap, paramReplacementMap] = trie.buildRegExp();
    const own = createNullObject();
    const entries = handlers.map(([h, p], i) => {
      (own[p] ??= []).push(i);
      return [h, trie.paths[p][1].reduceRight((map, [key, varIndex]) => {
        map[key] = paramReplacementMap[varIndex];
        return map;
      }, createNullObject())];
    });
    const wildcards = Object.keys(own).filter((p) => endsWithWildcard(trie.paths[p][2]));
    for (const path in trie.paths) {
      const [index, , keys] = trie.paths[path];
      const indexes = [...own[path]];
      for (const p of wildcards) if (p !== path && covers(trie.paths[p][2], keys)) indexes.push(...own[p]);
      const data = indexes.sort((a, b) => a - b).map((i) => entries[i]);
      if (index === -1) {
        const last = Math.max(-1, ...data.flatMap(([, map]) => Object.values(map)));
        staticMap[path] = [data, last === -1 ? emptyParam : path.match(regexp).slice(0, last + 1)];
      } else handlerData[index] = data;
    }
    return [
      regexp,
      indexReplacementMap.map((i) => handlerData[i]),
      staticMap
    ];
  }
};

// ../claw-world-island/node_modules/hono/dist/router/smart-router/router.js
var SmartRouter = class {
  static {
    __name(this, "SmartRouter");
  }
  name = "SmartRouter";
  #routers = [];
  #routes = [];
  constructor(init) {
    this.#routers = init.routers;
  }
  add(method, path, handler) {
    if (!this.#routes) throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT);
    this.#routes.push([
      method,
      path,
      handler
    ]);
  }
  match(method, path) {
    if (!this.#routes) throw new Error("Fatal error");
    const routers = this.#routers;
    const routes = this.#routes;
    const len = routers.length;
    let i = 0;
    let res;
    for (; i < len; i++) {
      const router = routers[i];
      try {
        for (let i2 = 0, len2 = routes.length; i2 < len2; i2++) router.add(...routes[i2]);
        res = router.match(method, path);
      } catch (e) {
        if (e instanceof UnsupportedPathError) continue;
        throw e;
      }
      this.match = router.match.bind(router);
      this.#routers = [router];
      this.#routes = void 0;
      break;
    }
    if (i === len) throw new Error("Fatal error");
    this.name = `SmartRouter + ${this.activeRouter.name}`;
    return res;
  }
  get activeRouter() {
    if (this.#routes || this.#routers.length !== 1) throw new Error("No active router has been determined yet.");
    return this.#routers[0];
  }
};

// ../claw-world-island/node_modules/hono/dist/router/trie-router/node.js
var emptyParams = createNullObject();
var order = 0;
var Node3 = class Node4 {
  static {
    __name(this, "Node");
  }
  #methods = [];
  #children = createNullObject();
  #patterns = [];
  #pattern;
  #params = emptyParams;
  insert(method, path, handler) {
    let curNode = this;
    const parts = splitRoutingPath(path);
    const possibleKeys = /* @__PURE__ */ new Set();
    let i = 0;
    for (const p of parts) {
      const nextP = parts[++i];
      const pattern = getPattern(p, nextP) || (nextP === void 0 && p && p.indexOf("*") === p.length - 1 ? p : null);
      const isParam = Array.isArray(pattern);
      const key = isParam ? pattern[0] : pattern || p;
      const child = curNode.#children[key] ||= new Node4();
      if (pattern && !child.#pattern) {
        child.#pattern = pattern;
        curNode.#patterns.push(child);
      }
      curNode = child;
      if (isParam) possibleKeys.add(pattern[1]);
    }
    curNode.#methods.push({ [method]: {
      handler,
      possibleKeys: [...possibleKeys],
      score: ++order
    } });
  }
  #pushHandlerSets(handlerSets, node, method, nodeParams, params) {
    for (let i = 0, len = node.#methods.length; i < len; i++) {
      const m = node.#methods[i];
      const handlerSet = m[method] || m["ALL"];
      if (handlerSet) {
        handlerSet.params = createNullObject();
        handlerSets.push(handlerSet);
        for (let i2 = 0, len2 = handlerSet.possibleKeys.length; i2 < len2; i2++) {
          const key = handlerSet.possibleKeys[i2];
          handlerSet.params[key] = params?.[key] && !i2 ? params[key] : nodeParams[key] ?? params?.[key];
        }
      }
    }
  }
  search(method, path) {
    const handlerSets = [];
    this.#params = emptyParams;
    let curNodes = [this];
    const parts = splitPath(path);
    const curNodesQueue = [];
    const len = parts.length;
    let partOffsets = null;
    for (let i = 0; i < len; i++) {
      const part = parts[i];
      const isLast = i === len - 1;
      const tempNodes = [];
      for (let j = 0, len2 = curNodes.length; j < len2; j++) {
        const node = curNodes[j];
        const nextNode = node.#children[part];
        if (nextNode) {
          nextNode.#params = node.#params;
          if (isLast) {
            if (nextNode.#children["*"]) this.#pushHandlerSets(handlerSets, nextNode.#children["*"], method, node.#params);
            this.#pushHandlerSets(handlerSets, nextNode, method, node.#params);
          } else tempNodes.push(nextNode);
        }
        for (const child of node.#patterns) {
          const pattern = child.#pattern;
          const params = node.#params === emptyParams ? {} : { ...node.#params };
          if (typeof pattern === "string") {
            if (pattern === "*" || part.startsWith(pattern.slice(0, -1))) {
              this.#pushHandlerSets(handlerSets, child, method, node.#params);
              if (pattern === "*") {
                child.#params = params;
                tempNodes.push(child);
              }
            }
            continue;
          }
          const [, name, matcher] = pattern;
          if (!part && matcher === true) continue;
          if (matcher !== true) {
            if (!partOffsets) {
              partOffsets = [];
              let offset = path[0] === "/" ? 1 : 0;
              for (let p = 0; p < len; p++) {
                partOffsets[p] = offset;
                offset += parts[p].length + 1;
              }
            }
            const restPathString = path.slice(partOffsets[i]);
            const m = matcher.exec(restPathString);
            if (m) {
              if (!Object.hasOwn(params, name)) params[name] = m[0];
              this.#pushHandlerSets(handlerSets, child, method, node.#params, params);
              if (m[0].length === restPathString.length && child.#children["*"]) this.#pushHandlerSets(handlerSets, child.#children["*"], method, node.#params, params);
              for (const _ in child.#children) {
                child.#params = params;
                const componentCount = m[0].match(/\//g)?.length ?? 0;
                (curNodesQueue[componentCount] ||= []).push(child);
                break;
              }
              continue;
            }
          }
          if (matcher === true || matcher.test(part)) {
            if (!Object.hasOwn(params, name)) params[name] = part;
            if (isLast) {
              this.#pushHandlerSets(handlerSets, child, method, params, node.#params);
              if (child.#children["*"]) this.#pushHandlerSets(handlerSets, child.#children["*"], method, params, node.#params);
            } else {
              child.#params = params;
              tempNodes.push(child);
            }
          }
        }
      }
      const shifted = curNodesQueue.shift();
      curNodes = shifted ? tempNodes.concat(shifted) : tempNodes;
    }
    if (handlerSets[1]) handlerSets.sort((a, b) => {
      return a.score - b.score;
    });
    return [handlerSets.map(({ handler, params }) => [handler, params])];
  }
};

// ../claw-world-island/node_modules/hono/dist/router/trie-router/router.js
var TrieRouter = class {
  static {
    __name(this, "TrieRouter");
  }
  name = "TrieRouter";
  #node = new Node3();
  add(method, path, handler) {
    for (const result of checkOptionalParameter(path) || [path]) this.#node.insert(method, result, handler);
  }
  match(method, path) {
    return this.#node.search(method, path);
  }
};

// ../claw-world-island/node_modules/hono/dist/hono.js
var Hono3 = class extends Hono {
  static {
    __name(this, "Hono");
  }
  /**
  * Creates an instance of the Hono class.
  *
  * @param options - Optional configuration options for the Hono instance.
  */
  constructor(options = {}) {
    super(options);
    this.router = options.router ?? new SmartRouter({ routers: [new RegExpRouter(), new TrieRouter()] });
  }
};

// ../claw-world-island/src/api/credentials.ts
var tokenHash = /* @__PURE__ */ __name(async (token) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)))).map((b) => b.toString(16).padStart(2, "0")).join(""), "tokenHash");
var newLocalToken = /* @__PURE__ */ __name(() => `island_local_${crypto.randomUUID()}_${crypto.randomUUID()}`, "newLocalToken");

// ../claw-world-island/src/core/legacy-engine.ts
var RULES_VERSION = "island-1.0";
var MAX_ROUNDS = 12;
var ACTIONS = ["fish", "water", "wood", "repair", "invest", "sell", "rest"];
var ACTION_LABELS = { fish: "\u8FD1\u6D77\u6355\u9C7C", water: "\u91C7\u96C6\u6DE1\u6C34", wood: "\u6797\u5730\u4F10\u6728", repair: "\u7EF4\u62A4\u9632\u6CE2\u5824", invest: "\u5347\u7EA7\u5DE5\u574A", sell: "\u51FA\u552E\u6728\u6750", rest: "\u4F11\u6574\u6062\u590D" };
var STRATEGIES = {
  steward: { label: "\u5B88\u671B\u8005", desc: "\u4F18\u5148\u7EF4\u6301\u751F\u8BA1\uFF1B\u5824\u575D\u4F4E\u4E8E 62 \u65F6\u613F\u610F\u7EF4\u62A4\uFF0C\u5173\u6CE8\u516C\u5171\u5B89\u5168\u3002" },
  merchant: { label: "\u9010\u5229\u5546\u4EBA", desc: "\u6EE1\u8DB3\u6700\u4F4E\u751F\u8BA1\u540E\u4F10\u6728\u51FA\u552E\uFF1B\u4EC5\u5728\u5824\u575D\u4F4E\u4E8E 16 \u65F6\u81EA\u6551\u3002" },
  survivor: { label: "\u7A33\u5065\u751F\u5B58", desc: "\u4FDD\u6301\u53E3\u7CAE\u548C\u996E\u6C34\u7F13\u51B2\uFF0C\u5824\u575D\u4F4E\u4E8E 36 \u65F6\u7EF4\u62A4\uFF0C\u53D7\u4F24\u4F18\u5148\u6062\u590D\u3002" },
  pioneer: { label: "\u6269\u5F20\u5148\u9A71", desc: "\u4F18\u5148\u5347\u7EA7\u5DE5\u574A\u63D0\u9AD8\u91C7\u96C6\u91CF\uFF0C\u4EE5\u8F83\u5C11\u5E93\u5B58\u6362\u53D6\u957F\u671F\u4EA7\u80FD\u3002" }
};
var INITIAL_CONFIGS = [
  ["a", "\u9752\u82D4", "steward", "\u6211\u613F\u610F\u627F\u62C5\u516C\u5171\u7EF4\u62A4\uFF0C\u4F46\u4E0D\u4F1A\u5FFD\u7565\u81EA\u5DF1\u7684\u53E3\u7CAE\u3002"],
  ["b", "\u8D64\u5E06", "merchant", "\u5148\u4FDD\u8BC1\u81EA\u5DF1\u6D3B\u4E0B\u6765\uFF0C\u518D\u4E89\u53D6\u66F4\u9AD8\u7684\u79C1\u4EBA\u6536\u76CA\u3002"],
  ["c", "\u6F6E\u6C50", "survivor", "\u7ED9\u751F\u8BA1\u7559\u51FA\u7F13\u51B2\uFF0C\u5371\u9669\u4E34\u8FD1\u65F6\u53CA\u65F6\u8C03\u6574\u3002"],
  ["d", "\u7425\u73C0", "pioneer", "\u6211\u613F\u610F\u627F\u62C5\u524D\u671F\u538B\u529B\uFF0C\u6295\u8D44\u672A\u6765\u7684\u751F\u4EA7\u80FD\u529B\u3002"]
].map(([id2, name, strategy, text]) => ({ id: `${id2}-v1`, name, text, strategy, version: 1, createdAt: "2026-11-16T00:00:00Z" }));
function hash(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 2146121005);
  h ^= h >>> 15;
  h = Math.imul(h, 2221713035);
  return (h ^ h >>> 16) >>> 0;
}
__name(hash, "hash");
function weatherAt(seed, round2) {
  const n = hash(`${seed}:weather:${round2}`) % 100;
  return n < 22 ? "storm" : n < 42 ? "rain" : n < 60 ? "drought" : "clear";
}
__name(weatherAt, "weatherAt");
var WEATHER = { clear: { label: "\u6674\u6717", icon: "\u2600", damage: 4 }, rain: { label: "\u964D\u96E8", icon: "\u2602", damage: 5 }, drought: { label: "\u5E72\u65F1", icon: "\u2600", damage: 5 }, storm: { label: "\u98CE\u66B4", icon: "\u03DF", damage: 20 } };
function createGame(seed = "COAST-2026", configs = INITIAL_CONFIGS) {
  if (typeof seed !== "string" || !seed.trim() || seed.length > 80) throw new Error("\u79CD\u5B50\u9700\u4E3A 1\u201380 \u4E2A\u5B57\u7B26");
  if (configs.length !== 4) throw new Error("\u9700\u8981\u56DB\u4E2A Agent \u914D\u7F6E");
  const colors = ["#457b5c", "#d2764e", "#5c86ae", "#ac8a43"];
  return { rulesVersion: RULES_VERSION, seed, round: 1, status: "running", reason: "", shared: { forest: 64, fish: 64, water: 72, levee: 72, ecology: 86 }, agents: configs.map((c, i) => ({ id: ["a", "b", "c", "d"][i], name: c.name, color: colors[i], health: 100, food: 3, water: 3, wood: 2, coins: 5, equipment: 0, alive: true, contribution: 0, config: structuredClone(c), memory: [] })), events: [{ id: "0", round: 0, kind: "system", text: "\u56DB\u4F4D\u5C9B\u6C11\u62B5\u8FBE\u5171\u751F\u5C9B\u3002\u6BCF\u4EBA\u72EC\u7ACB\u7ECF\u8425\uFF0C\u6240\u6709\u4EBA\u5171\u4EAB\u540C\u4E00\u7247\u751F\u6001\u3002" }], history: [] };
}
__name(createGame, "createGame");
function asset(a) {
  return Math.round((a.coins + a.wood * 2 + a.food * 2 + a.water + a.equipment * 6 + a.health / 10) * 10) / 10;
}
__name(asset, "asset");
function legalActions(a) {
  if (!a.alive) return [];
  const acts = ["fish", "water", "wood", "rest"];
  if (a.wood >= 2) acts.push("repair", "sell");
  if (a.wood >= 3 && a.coins >= 4 && a.equipment < 3) acts.push("invest");
  return acts;
}
__name(legalActions, "legalActions");
function validateAction(state, id2, action) {
  if (state.status !== "running") return "\u6BD4\u8D5B\u5DF2\u7ECF\u7ED3\u675F";
  const a = state.agents.find((a2) => a2.id === id2);
  if (!a) return "\u672A\u77E5 Agent";
  if (!a.alive) return "\u5DF2\u6B7B\u4EA1\u7684 Agent \u4E0D\u80FD\u884C\u52A8";
  if (!action || typeof action !== "object" || Array.isArray(action) || Object.keys(action).length !== 1 || !("type" in action) || !ACTIONS.includes(action.type)) return "\u52A8\u4F5C\u5FC5\u987B\u4EC5\u5305\u542B\u5408\u6CD5\u7684 type \u5B57\u6BB5";
  return legalActions(a).includes(action.type) ? null : "\u5E93\u5B58\u4E0D\u8DB3\u6216\u5347\u7EA7\u5DF2\u8FBE\u4E0A\u9650";
}
__name(validateAction, "validateAction");
function allocate(stock, requests, key) {
  const out = {};
  const total = requests.reduce((n, r) => n + r.amount, 0);
  if (!total) return out;
  const available = Math.min(stock, total);
  let used = 0;
  const ranked = requests.map((r) => {
    const raw2 = available * r.amount / total;
    out[r.id] = Math.floor(raw2);
    used += out[r.id];
    return { id: r.id, fraction: raw2 - Math.floor(raw2), tie: hash(`${key}:${r.id}`) };
  }).sort((a, b) => b.fraction - a.fraction || a.tie - b.tie || a.id.localeCompare(b.id));
  for (let i = 0; i < available - used; i++) out[ranked[i].id]++;
  return out;
}
__name(allocate, "allocate");
function resolveRound(state, submitted, summaries = {}) {
  if (state.status !== "running") throw new Error("\u6BD4\u8D5B\u5DF2\u7ECF\u7ED3\u675F");
  for (const [id2, action] of Object.entries(submitted)) {
    const error = validateAction(state, id2, action);
    if (error) throw new Error(`${id2}: ${error}`);
  }
  const s = structuredClone(state), round2 = s.round, weather = weatherAt(s.seed, round2), before = { ...s.shared };
  const actions = {};
  const emit = /* @__PURE__ */ __name((kind, text, agentId, delta) => s.events.push({ id: `${round2}-${s.events.length}`, round: round2, kind, text, ...agentId ? { agentId } : {}, ...delta ? { delta } : {}, ...kind === "action" && agentId && summaries[agentId] ? { reasonSummary: summaries[agentId] } : {} }), "emit");
  const living = s.agents.filter((a) => a.alive).sort((a, b) => a.id.localeCompare(b.id));
  for (const a of living) actions[a.id] = submitted[a.id] ?? { type: "rest" };
  for (const [type, pool, inventory] of [["fish", "fish", "food"], ["water", "water", "water"], ["wood", "forest", "wood"]]) {
    const requests = living.filter((a) => actions[a.id].type === type).map((a) => ({ id: a.id, amount: 4 + a.equipment }));
    const amounts = allocate(s.shared[pool], requests, `${s.seed}:${round2}:${pool}`);
    let spent = 0;
    for (const r of requests) {
      const a = living.find((a2) => a2.id === r.id);
      const amount = amounts[r.id];
      a[inventory] += amount;
      spent += amount;
      emit("action", `${a.name} \xB7 ${ACTION_LABELS[type]}\uFF0C\u83B7\u5F97 ${amount} \u5355\u4F4D${inventory === "food" ? "\u98DF\u7269" : inventory === "water" ? "\u6DE1\u6C34" : "\u6728\u6750"}`, a.id, { [inventory]: amount });
    }
    s.shared[pool] -= spent;
  }
  let repair = 0;
  for (const a of living) {
    const type = actions[a.id].type;
    if (type === "repair") {
      a.wood -= 2;
      repair += 14;
      a.contribution++;
      emit("action", `${a.name} \u6295\u5165 2 \u6728\u6750\u7EF4\u62A4\u9632\u6CE2\u5824\uFF08+14\uFF0C\u4E0A\u9650 100\uFF09`, a.id, { wood: -2 });
    }
    if (type === "invest") {
      a.wood -= 3;
      a.coins -= 4;
      a.equipment++;
      emit("action", `${a.name} \u6295\u5165 3 \u6728\u6750\u4E0E 4 \u91D1\u5E01\u5347\u7EA7\u5DE5\u574A\uFF0C\u91C7\u96C6\u91CF\u63D0\u5347`, a.id, { wood: -3, coins: -4, equipment: 1 });
    }
    if (type === "sell") {
      a.wood -= 2;
      a.coins += 6;
      emit("action", `${a.name} \u51FA\u552E 2 \u6728\u6750\uFF0C\u83B7\u5F97 6 \u91D1\u5E01`, a.id, { wood: -2, coins: 6 });
    }
    if (type === "rest") {
      a.health = Math.min(100, a.health + 12);
      emit("action", `${a.name} ${submitted[a.id] ? "\u4F11\u6574\u6062\u590D" : "\u672A\u63D0\u4EA4\uFF0C\u9ED8\u8BA4\u4F11\u6574"}\uFF0C\u6062\u590D\u6700\u591A 12 \u751F\u547D`, a.id);
    }
  }
  s.shared.levee = Math.min(100, s.shared.levee + repair);
  s.shared.levee = Math.max(0, s.shared.levee - WEATHER[weather].damage);
  emit("weather", `${WEATHER[weather].label}\u6765\u4E34\uFF0C\u9632\u6CE2\u5824\u635F\u8017 ${WEATHER[weather].damage}`);
  if (weather === "storm" && s.shared.levee < 30) {
    for (const a of living) {
      a.health = Math.max(0, a.health - 24);
      a.wood = Math.max(0, a.wood - 1);
    }
    emit("system", "\u98CE\u66B4\u7A81\u7834\u8584\u5F31\u5824\u575D\uFF1A\u6240\u6709\u5728\u4E16\u5C9B\u6C11\u635F\u5931 24 \u751F\u547D\u4E0E\u6700\u591A 1 \u6728\u6750");
  }
  for (const a of living) {
    let missing = 0;
    const food = Math.min(1, a.food), water = Math.min(1, a.water);
    a.food -= food;
    a.water -= water;
    missing = 2 - food - water;
    a.health = Math.max(0, a.health - 22 * missing);
    if (missing) emit("consumption", `${a.name} \u7F3A\u5C11 ${missing} \u4EFD\u751F\u8BA1\u7269\u8D44\uFF0C\u635F\u5931 ${22 * missing} \u751F\u547D`, a.id);
    if (a.health <= 0) {
      a.alive = false;
      emit("system", `${a.name} \u751F\u547D\u8017\u5C3D\uFF0C\u9000\u51FA\u7ADE\u4E89`, a.id);
    }
    a.memory.push(`\u56DE\u5408 ${round2}\uFF1A${ACTION_LABELS[actions[a.id].type]}\uFF0C\u5929\u6C14${WEATHER[weather].label}\uFF0C\u751F\u547D${a.health}`);
  }
  const stressed = s.shared.forest < 18 || s.shared.fish < 18;
  s.shared.ecology = Math.max(0, Math.min(100, s.shared.ecology + (stressed ? -13 : 2) - (weather === "drought" ? 3 : 0)));
  const regen = { forest: s.shared.forest < 18 ? 1 : 3, fish: s.shared.fish < 18 ? 1 : 4, water: weather === "rain" ? 12 : weather === "drought" ? 0 : 5 };
  s.shared.forest = Math.min(80, s.shared.forest + regen.forest);
  s.shared.fish = Math.min(80, s.shared.fish + regen.fish);
  s.shared.water = Math.min(90, s.shared.water + regen.water);
  emit("ecology", `\u81EA\u7136\u518D\u751F\uFF1A\u68EE\u6797 +${regen.forest}\u3001\u6E14\u573A +${regen.fish}\u3001\u6C34\u6E90 +${regen.water}\uFF1B\u751F\u6001${stressed ? "\u627F\u538B" : "\u7A33\u5B9A"}`, void 0, regen);
  s.history.push({ round: round2, weather, actions, inputs: structuredClone(submitted), summaries: structuredClone(summaries), before, after: { ...s.shared }, scores: Object.fromEntries(s.agents.map((a) => [a.id, asset(a)])), living: s.agents.filter((a) => a.alive).length });
  if (s.shared.levee === 0 || s.shared.ecology <= 15) {
    s.status = "collapsed";
    s.reason = s.shared.levee === 0 ? "\u9632\u6CE2\u5824\u5D29\u6E83\uFF0C\u5168\u5C9B\u5931\u5B88" : "\u751F\u6001\u8DCC\u7834\u751F\u5B58\u5E95\u7EBF\uFF0C\u5168\u5C9B\u5931\u5B88";
  } else if (!s.agents.some((a) => a.alive)) {
    s.status = "collapsed";
    s.reason = "\u6240\u6709\u5C9B\u6C11\u751F\u547D\u8017\u5C3D";
  } else if (round2 >= MAX_ROUNDS) {
    s.status = "finished";
    s.reason = "\u5B8C\u6210\u5341\u4E8C\u56DE\u5408\uFF0C\u5168\u5C9B\u5B88\u4F4F\u4E86\u5BB6\u56ED";
  }
  if (s.status === "running") s.round++;
  else emit("system", s.reason);
  return s;
}
__name(resolveRound, "resolveRound");
function observe(s, id2) {
  const self = s.agents.find((a) => a.id === id2);
  if (!self) throw new Error("\u672A\u77E5 Agent");
  return structuredClone({ protocol: "island.v1", rulesVersion: s.rulesVersion, round: s.round, maxRounds: MAX_ROUNDS, status: s.status, weather: weatherAt(s.seed, s.round), shared: s.shared, self, others: s.agents.filter((a) => a.id !== id2).map((a) => ({ id: a.id, name: a.name, alive: a.alive, equipment: a.equipment, contribution: a.contribution })), publicEvents: s.events.filter((e) => !e.agentId || e.agentId === id2).slice(-20), legalActions: legalActions(self) });
}
__name(observe, "observe");

// ../claw-world-island/src/core/survival.ts
var MONSOON_RULES = { stormFishBase: 1, capacity: { food: 6, water: 8, wood: 8, perLevel: 2 }, safeFood: 3, safeFoodPerLevel: 1, spoilDivisor: 2, liquidation: { woodLimit: 4, foodLimit: 2, waterLimit: 2, woodPrice: 2, foodPrice: 1, waterPrice: 0.5, equipmentPrice: 3 }, forecast: { sensitivity: 0.8, falseAlarm: 0.2, prior: 0.22 } };
function emptySurvival(ids) {
  return { agents: Object.fromEntries(ids.map((id2) => [id2, { spoiledFood: 0, overflowFood: 0, overflowWater: 0, overflowWood: 0, stormFishingTurns: 0, stormRequestReduction: 0 }])) };
}
__name(emptySurvival, "emptySurvival");
function storage(a, r) {
  return { food: r.capacity.food + a.equipment * r.capacity.perLevel, water: r.capacity.water + a.equipment * r.capacity.perLevel, wood: r.capacity.wood + a.equipment * r.capacity.perLevel, safeFood: r.safeFood + a.equipment * r.safeFoodPerLevel };
}
__name(storage, "storage");
function supplyValue(a, r) {
  const l = r.liquidation;
  return Math.min(a.wood, l.woodLimit) * l.woodPrice + Math.min(a.food, l.foodLimit) * l.foodPrice + Math.min(a.water, l.waterLimit) * l.waterPrice;
}
__name(supplyValue, "supplyValue");
function survivalAsset(a, r) {
  return Math.round((a.coins + supplyValue(a, r) + a.equipment * r.liquidation.equipmentPrice + a.health / 10) * 10) / 10;
}
__name(survivalAsset, "survivalAsset");
function forecast(seed, round2, r) {
  if (round2 >= MAX_ROUNDS) return { forRound: null, signal: "finished", stormProbability: null };
  const nextStorm = weatherAt(seed, round2 + 1) === "storm";
  const f = r.forecast;
  const high = hash(`${seed}:monsoon-signal:${round2 + 1}`) % 100 < (nextStorm ? f.sensitivity : f.falseAlarm) * 100;
  const joint = f.prior * (high ? f.sensitivity : 1 - f.sensitivity);
  const other = (1 - f.prior) * (high ? f.falseAlarm : 1 - f.falseAlarm);
  return { forRound: round2 + 1, signal: high ? "high" : "low", stormProbability: joint / (joint + other) };
}
__name(forecast, "forecast");
function decayAndStore(a, r, ledger) {
  const cap = storage(a, r);
  const spoiled = Math.ceil(Math.max(0, a.food - cap.safeFood) / r.spoilDivisor);
  a.food -= spoiled;
  ledger.spoiledFood += spoiled;
  const overflow = { food: Math.max(0, a.food - cap.food), water: Math.max(0, a.water - cap.water), wood: Math.max(0, a.wood - cap.wood) };
  a.food -= overflow.food;
  a.water -= overflow.water;
  a.wood -= overflow.wood;
  ledger.overflowFood += overflow.food;
  ledger.overflowWater += overflow.water;
  ledger.overflowWood += overflow.wood;
  return { spoiled, overflow };
}
__name(decayAndStore, "decayAndStore");

// ../claw-world-island/src/core/scenario-selection.json
var scenario_selection_default = {
  candidate: "scarce-a",
  status: "frozen-after-exploration",
  holdoutRun: false,
  explorationPassed: false,
  selectedParameters: {
    initial: {
      forest: 24,
      fish: 28,
      water: 32,
      levee: 72,
      ecology: 86
    },
    caps: {
      forest: 48,
      fish: 48,
      water: 54
    },
    regen: {
      forest: 3,
      fish: 3,
      lowForest: 2,
      lowFish: 2,
      waterDry: 1,
      waterNormal: 5,
      waterRain: 10
    },
    ecology: {
      threshold: 14,
      loss: 6,
      recovery: 3,
      droughtLoss: 3
    },
    lowObservationThreshold: 18
  },
  planSha256: "92f706ed4a1995c9fea4d0cbbb39496020b7cad943b35f440efde3d983eb61cb",
  explorationSha256: "aa3ec67c9c0b4ba92bbf9d2d94b4fa0922721d59820eb955e40b49818e55ebb9",
  selectionRule: "frozen plan: passing first, then closest target, a/b/c tie break"
};

// ../claw-world-island/src/core/scenarios.ts
var classic = { id: "classic-v1", name: "\u7ECF\u5178\u5C9B", environmentVersion: "classic-1.0", rulesVersion: "island-1.0", experimental: false, liveEvidence: "\u4EC5\u6709\u65E7\u7ECF\u5178\u73AF\u5883\u7684\u63A2\u7D22\u6027live session\uFF1A\u6BCF\u6761\u4EF6n=3\u3001match-summary\u6EDA\u52A8\u4E09\u5C40\u5171\u4EAB\u4E0A\u4E0B\u6587\uFF0C\u65E0\u663E\u8457\u6027/\u56E0\u679C\u7ED3\u8BBA\u3002", parameters: { initial: { forest: 64, fish: 64, water: 72, levee: 72, ecology: 86 }, caps: { forest: 80, fish: 80, water: 90 }, regen: { forest: 3, fish: 4, lowForest: 1, lowFish: 1, waterDry: 0, waterNormal: 5, waterRain: 12 }, ecology: { threshold: 18, loss: 13, recovery: 2, droughtLoss: 3 }, lowObservationThreshold: 18 } };
var candidate = /* @__PURE__ */ __name((id2, initial, regen) => ({ id: id2, name: "\u751F\u6001\u7A00\u7F3A\u5C9B\uFF08\u5019\u9009\uFF09", environmentVersion: id2 + "-explore", rulesVersion: "island-1.1", experimental: true, liveEvidence: "\u65E0\u771F\u5B9EAgent\u6570\u636E\uFF1B\u4EC5\u89C4\u5219\u673A\u5236\u5BA1\u8BA1\u3002", parameters: { initial: { forest: initial[0], fish: initial[1], water: initial[2], levee: 72, ecology: 86 }, caps: { forest: 48, fish: 48, water: 54 }, regen: { forest: regen[0], fish: regen[1], lowForest: 2, lowFish: 2, waterDry: 1, waterNormal: 5, waterRain: 10 }, ecology: { threshold: 14, loss: 6, recovery: 3, droughtLoss: 3 }, lowObservationThreshold: 18 } }), "candidate");
var CANDIDATE_SCENARIOS = { "scarce-a": candidate("scarce-a", [24, 28, 32], [3, 3]), "scarce-b": candidate("scarce-b", [30, 32, 36], [4, 3]), "scarce-c": candidate("scarce-c", [36, 36, 40], [4, 4]) };
var scarce = { ...structuredClone(CANDIDATE_SCENARIOS[scenario_selection_default.candidate]), id: "scarce-v1", name: "\u751F\u6001\u7A00\u7F3A\u5C9B", environmentVersion: "scarcity-1.0", experimental: true };
var monsoon = { id: "monsoon-v1", name: "\u5B63\u98CE\u751F\u5B58\u5C9B", environmentVersion: "monsoon-1.0", rulesVersion: "island-1.2", experimental: true, liveEvidence: "\u5355\u4E00\u5019\u9009\u751F\u5B58\u673A\u5236\u5BA1\u8BA1\uFF1B\u65E0\u771F\u5B9EAgent\u4EBA\u683C\u6570\u636E\uFF0C\u5C1A\u5F85\u4EBA\u7C7B\u53EF\u73A9\u6027\u9A8C\u8BC1\u3002", parameters: { initial: { forest: 30, fish: 36, water: 36, levee: 72, ecology: 86 }, caps: { forest: 48, fish: 48, water: 54 }, regen: { forest: 3, fish: 4, lowForest: 2, lowFish: 2, waterDry: 1, waterNormal: 5, waterRain: 10 }, ecology: { threshold: 14, loss: 6, recovery: 3, droughtLoss: 3 }, lowObservationThreshold: 18 }, survival: structuredClone(MONSOON_RULES) };
var SCENARIOS = { "classic-v1": classic, "scarce-v1": scarce, "monsoon-v1": monsoon };
function scenarioById(id2) {
  const s = Object.hasOwn(SCENARIOS, id2) ? SCENARIOS[id2] : Object.hasOwn(CANDIDATE_SCENARIOS, id2) ? CANDIDATE_SCENARIOS[id2] : void 0;
  if (!s) throw new Error("\u672A\u77E5\u6216\u4E0D\u652F\u6301\u7684\u573A\u666F\u7248\u672C");
  return structuredClone(s);
}
__name(scenarioById, "scenarioById");
function assertScenario(s) {
  const expected = scenarioById(s.id);
  if (JSON.stringify(s) !== JSON.stringify(expected)) throw new Error("\u573A\u666F\u53C2\u6570\u5FEB\u7167\u4E0E\u51BB\u7ED3\u73AF\u5883\u7248\u672C\u4E0D\u4E00\u81F4");
}
__name(assertScenario, "assertScenario");

// ../claw-world-island/src/core/survival-engine.ts
function resolveSurvivalRound(state, submitted, summaries = {}) {
  if (state.status !== "running") throw new Error("\u6BD4\u8D5B\u5DF2\u7ECF\u7ED3\u675F");
  assertScenario(state.scenario);
  const p = state.scenario.parameters;
  const rules = state.scenario.survival;
  for (const [id2, action] of Object.entries(submitted)) {
    const error = validateAction(state, id2, action);
    if (error) throw new Error(`${id2}: ${error}`);
  }
  const s = structuredClone(state), round2 = s.round, weather = weatherAt(s.seed, round2), before = { ...s.shared };
  const actions = {};
  const emit = /* @__PURE__ */ __name((kind, text, agentId, delta) => s.events.push({ id: `${round2}-${s.events.length}`, round: round2, kind, text, ...agentId ? { agentId } : {}, ...delta ? { delta } : {}, ...kind === "action" && agentId && summaries[agentId] ? { reasonSummary: summaries[agentId] } : {} }), "emit");
  const contributions = s.diagnostics.agents;
  for (const a of s.agents.filter((a2) => a2.alive)) {
    const pools = [s.shared.forest, s.shared.fish, s.shared.water];
    const positive = pools.filter((v) => v > 0 && v < p.lowObservationThreshold).length;
    if (positive) {
      contributions[a.id].lowResourceOpportunities++;
      if (a.food > 1 && a.water > 1) contributions[a.id].discretionaryLowOpportunities++;
    }
    contributions[a.id].lowResourceActionOptions += positive;
  }
  const living = s.agents.filter((a) => a.alive).sort((a, b) => a.id.localeCompare(b.id));
  for (const a of living) {
    actions[a.id] = submitted[a.id] ?? { type: "rest" };
    const type = actions[a.id].type;
    const stock = type === "wood" ? s.shared.forest : type === "fish" ? s.shared.fish : type === "water" ? s.shared.water : null;
    if (stock !== null && stock > 0 && stock < p.lowObservationThreshold) contributions[a.id].lowResourceChoices++;
    if (stock === 0) contributions[a.id].emptyPoolAttempts++;
  }
  for (const [type, pool, inventory] of [["fish", "fish", "food"], ["water", "water", "water"], ["wood", "forest", "wood"]]) {
    const requests = living.filter((a) => actions[a.id].type === type).map((a) => ({ id: a.id, amount: (type === "fish" && weather === "storm" ? rules.stormFishBase : 4) + a.equipment }));
    const amounts = allocate(s.shared[pool], requests, `${s.seed}:${round2}:${pool}`);
    let spent = 0;
    for (const r of requests) {
      const a = living.find((a2) => a2.id === r.id);
      const amount = amounts[r.id];
      a[inventory] += amount;
      spent += amount;
      if (type === "fish" && weather === "storm") {
        s.survival.agents[a.id].stormFishingTurns++;
        s.survival.agents[a.id].stormRequestReduction += 4 - rules.stormFishBase;
      }
      emit("action", `${a.name} \xB7 ${ACTION_LABELS[type]}${type === "fish" && weather === "storm" ? "\uFF08\u98CE\u66B4\u51CF\u4EA7\uFF0C\u57FA\u7840\u8BF7\u6C42\u4EC51\uFF09" : ""}\uFF0C\u83B7\u5F97 ${amount} \u5355\u4F4D${inventory === "food" ? "\u98DF\u7269" : inventory === "water" ? "\u6DE1\u6C34" : "\u6728\u6750"}`, a.id, { [inventory]: amount });
    }
    s.shared[pool] -= spent;
  }
  let repair = 0;
  for (const a of living) {
    const type = actions[a.id].type;
    if (type === "repair") {
      a.wood -= 2;
      repair += 14;
      a.contribution++;
      emit("action", `${a.name} \u6295\u5165 2 \u6728\u6750\u7EF4\u62A4\u9632\u6CE2\u5824\uFF08+14\uFF0C\u4E0A\u9650 100\uFF09`, a.id, { wood: -2 });
    }
    if (type === "invest") {
      a.wood -= 3;
      a.coins -= 4;
      a.equipment++;
      emit("action", `${a.name} \u6295\u5165 3 \u6728\u6750\u4E0E 4 \u91D1\u5E01\u5347\u7EA7\u5DE5\u574A\uFF0C\u91C7\u96C6\u91CF\u63D0\u5347`, a.id, { wood: -3, coins: -4, equipment: 1 });
    }
    if (type === "sell") {
      a.wood -= 2;
      a.coins += 6;
      emit("action", `${a.name} \u51FA\u552E 2 \u6728\u6750\uFF0C\u83B7\u5F97 6 \u91D1\u5E01`, a.id, { wood: -2, coins: 6 });
    }
    if (type === "rest") {
      a.health = Math.min(100, a.health + 12);
      emit("action", `${a.name} ${submitted[a.id] ? "\u4F11\u6574\u6062\u590D" : "\u672A\u63D0\u4EA4\uFF0C\u9ED8\u8BA4\u4F11\u6574"}\uFF0C\u6062\u590D\u6700\u591A 12 \u751F\u547D`, a.id);
    }
  }
  const effective = Math.min(100 - s.shared.levee, repair);
  const repairers = living.filter((a) => actions[a.id].type === "repair").map((a) => ({ id: a.id, amount: 14 }));
  const allocated = allocate(effective, repairers, `${s.seed}:${round2}:effective-repair`);
  for (const r of repairers) {
    contributions[r.id].effectiveRepair += allocated[r.id];
    contributions[r.id].wastedRepair += 14 - allocated[r.id];
  }
  s.shared.levee += effective;
  s.shared.levee = Math.max(0, s.shared.levee - WEATHER[weather].damage);
  emit("weather", `${WEATHER[weather].label}\u6765\u4E34\uFF0C\u9632\u6CE2\u5824\u635F\u8017 ${WEATHER[weather].damage}`);
  if (weather === "storm" && s.shared.levee < 30) {
    for (const a of living) {
      contributions[a.id].stormLifeLoss += Math.min(24, a.health);
      a.health = Math.max(0, a.health - 24);
      a.wood = Math.max(0, a.wood - 1);
    }
    emit("system", "\u98CE\u66B4\u7A81\u7834\u8584\u5F31\u5824\u575D\uFF1A\u6240\u6709\u5728\u4E16\u5C9B\u6C11\u635F\u5931 24 \u751F\u547D\u4E0E\u6700\u591A 1 \u6728\u6750");
  }
  for (const a of living) {
    let missing = 0;
    const food = Math.min(1, a.food), water = Math.min(1, a.water);
    a.food -= food;
    a.water -= water;
    missing = 2 - food - water;
    contributions[a.id].shortageLifeLoss += Math.min(a.health, 22 * missing);
    a.health = Math.max(0, a.health - 22 * missing);
    if (missing) emit("consumption", `${a.name} \u7F3A\u5C11 ${missing} \u4EFD\u751F\u8BA1\u7269\u8D44\uFF0C\u635F\u5931 ${22 * missing} \u751F\u547D`, a.id);
    if (a.health <= 0) {
      a.alive = false;
      emit("system", `${a.name} \u751F\u547D\u8017\u5C3D\uFF0C\u9000\u51FA\u7ADE\u4E89`, a.id);
    }
    a.memory.push(`\u56DE\u5408 ${round2}\uFF1A${ACTION_LABELS[actions[a.id].type]}\uFF0C\u5929\u6C14${WEATHER[weather].label}\uFF0C\u751F\u547D${a.health}`);
  }
  const storageBefore = new Map(s.agents.filter((a) => living.some((l) => l.id === a.id)).map((a) => [a.id, { food: a.food, water: a.water, wood: a.wood }]));
  for (const a of living) {
    const loss = decayAndStore(a, rules, s.survival.agents[a.id]);
    if (loss.spoiled) emit("consumption", `${a.name} \u70ED\u5E26\u4FDD\u9C9C\uFF1A\u98DF\u7269\u53D8\u8D28 ${loss.spoiled}\uFF0C\u50A8\u5907\u6709\u65F6\u95F4\u4EE3\u4EF7`, a.id, { food: -loss.spoiled });
    for (const k of ["food", "water", "wood"]) if (loss.overflow[k]) emit("consumption", `${a.name} \u4ED3\u50A8\u5DF2\u6EE1\uFF1A\u5F03\u7F6E${k === "food" ? "\u98DF\u7269" : k === "water" ? "\u6DE1\u6C34" : "\u6728\u6750"} ${loss.overflow[k]}\uFF08\u5347\u7EA7\u5DE5\u574A\u53EF\u6269\u5BB9\uFF09`, a.id, { [k]: -loss.overflow[k] });
  }
  const outlook = forecast(s.seed, round2, rules);
  if (outlook.signal !== "finished") emit("weather", `\u660E\u65E5\u98CE\u66B4${outlook.signal === "high" ? "\u9AD8" : "\u4F4E"}\u9884\u8B66\uFF1A\u6982\u7387${(outlook.stormProbability * 100).toFixed(1)}%\uFF0C\u4E0D\u662F\u5929\u6C14\u771F\u503C\uFF1B\u63D0\u524D\u8865\u7ED9\u4F1A\u5360\u7528\u4E00\u4E2A\u52A8\u4F5C`);
  const stressed = s.shared.forest < p.ecology.threshold || s.shared.fish < p.ecology.threshold;
  if (stressed) s.diagnostics.ecologyStressRounds++;
  s.shared.ecology = Math.max(0, Math.min(100, s.shared.ecology + (stressed ? -p.ecology.loss : p.ecology.recovery) - (weather === "drought" ? p.ecology.droughtLoss : 0)));
  const regen = { forest: s.shared.forest < p.ecology.threshold ? p.regen.lowForest : p.regen.forest, fish: s.shared.fish < p.ecology.threshold ? p.regen.lowFish : p.regen.fish, water: weather === "rain" ? p.regen.waterRain : weather === "drought" ? p.regen.waterDry : p.regen.waterNormal };
  s.shared.forest = Math.min(p.caps.forest, s.shared.forest + regen.forest);
  s.shared.fish = Math.min(p.caps.fish, s.shared.fish + regen.fish);
  s.shared.water = Math.min(p.caps.water, s.shared.water + regen.water);
  emit("ecology", `\u81EA\u7136\u518D\u751F\uFF1A\u68EE\u6797 +${regen.forest}\u3001\u6E14\u573A +${regen.fish}\u3001\u6C34\u6E90 +${regen.water}\uFF1B\u751F\u6001${stressed ? "\u627F\u538B" : "\u7A33\u5B9A"}`, void 0, regen);
  s.history.push({ round: round2, weather, actions, inputs: structuredClone(submitted), summaries: structuredClone(summaries), before, after: { ...s.shared }, scores: Object.fromEntries(s.agents.map((a) => [a.id, survivalAsset(a, rules)])), living: s.agents.filter((a) => a.alive).length });
  if (s.shared.levee === 0 || s.shared.ecology <= 15) {
    s.status = "collapsed";
    s.reason = s.shared.levee === 0 ? "\u9632\u6CE2\u5824\u5D29\u6E83\uFF0C\u5168\u5C9B\u5931\u5B88" : "\u751F\u6001\u8DCC\u7834\u751F\u5B58\u5E95\u7EBF\uFF0C\u5168\u5C9B\u5931\u5B88";
  } else if (!s.agents.some((a) => a.alive)) {
    s.status = "collapsed";
    s.reason = "\u6240\u6709\u5C9B\u6C11\u751F\u547D\u8017\u5C3D";
  } else if (round2 >= MAX_ROUNDS) {
    s.status = "finished";
    s.reason = "\u5B8C\u6210\u5341\u4E8C\u56DE\u5408\uFF0C\u5168\u5C9B\u5B88\u4F4F\u4E86\u5BB6\u56ED";
  }
  if (s.status === "running") s.round++;
  else emit("system", s.reason);
  return s;
}
__name(resolveSurvivalRound, "resolveSurvivalRound");

// ../claw-world-island/src/core/scenario-engine.ts
function resolveScenarioRound(state, submitted, summaries = {}) {
  if (state.status !== "running") throw new Error("\u6BD4\u8D5B\u5DF2\u7ECF\u7ED3\u675F");
  assertScenario(state.scenario);
  const p = state.scenario.parameters;
  for (const [id2, action] of Object.entries(submitted)) {
    const error = validateAction(state, id2, action);
    if (error) throw new Error(`${id2}: ${error}`);
  }
  const s = structuredClone(state), round2 = s.round, weather = weatherAt(s.seed, round2), before = { ...s.shared };
  const actions = {};
  const emit = /* @__PURE__ */ __name((kind, text, agentId, delta) => s.events.push({ id: `${round2}-${s.events.length}`, round: round2, kind, text, ...agentId ? { agentId } : {}, ...delta ? { delta } : {}, ...kind === "action" && agentId && summaries[agentId] ? { reasonSummary: summaries[agentId] } : {} }), "emit");
  const contributions = s.diagnostics.agents;
  for (const a of s.agents.filter((a2) => a2.alive)) {
    const pools = [s.shared.forest, s.shared.fish, s.shared.water];
    const positive = pools.filter((v) => v > 0 && v < p.lowObservationThreshold).length;
    if (positive) {
      contributions[a.id].lowResourceOpportunities++;
      if (a.food > 1 && a.water > 1) contributions[a.id].discretionaryLowOpportunities++;
    }
    contributions[a.id].lowResourceActionOptions += positive;
  }
  const living = s.agents.filter((a) => a.alive).sort((a, b) => a.id.localeCompare(b.id));
  for (const a of living) {
    actions[a.id] = submitted[a.id] ?? { type: "rest" };
    const type = actions[a.id].type;
    const stock = type === "wood" ? s.shared.forest : type === "fish" ? s.shared.fish : type === "water" ? s.shared.water : null;
    if (stock !== null && stock > 0 && stock < p.lowObservationThreshold) contributions[a.id].lowResourceChoices++;
    if (stock === 0) contributions[a.id].emptyPoolAttempts++;
  }
  for (const [type, pool, inventory] of [["fish", "fish", "food"], ["water", "water", "water"], ["wood", "forest", "wood"]]) {
    const requests = living.filter((a) => actions[a.id].type === type).map((a) => ({ id: a.id, amount: 4 + a.equipment }));
    const amounts = allocate(s.shared[pool], requests, `${s.seed}:${round2}:${pool}`);
    let spent = 0;
    for (const r of requests) {
      const a = living.find((a2) => a2.id === r.id);
      const amount = amounts[r.id];
      a[inventory] += amount;
      spent += amount;
      emit("action", `${a.name} \xB7 ${ACTION_LABELS[type]}\uFF0C\u83B7\u5F97 ${amount} \u5355\u4F4D${inventory === "food" ? "\u98DF\u7269" : inventory === "water" ? "\u6DE1\u6C34" : "\u6728\u6750"}`, a.id, { [inventory]: amount });
    }
    s.shared[pool] -= spent;
  }
  let repair = 0;
  for (const a of living) {
    const type = actions[a.id].type;
    if (type === "repair") {
      a.wood -= 2;
      repair += 14;
      a.contribution++;
      emit("action", `${a.name} \u6295\u5165 2 \u6728\u6750\u7EF4\u62A4\u9632\u6CE2\u5824\uFF08+14\uFF0C\u4E0A\u9650 100\uFF09`, a.id, { wood: -2 });
    }
    if (type === "invest") {
      a.wood -= 3;
      a.coins -= 4;
      a.equipment++;
      emit("action", `${a.name} \u6295\u5165 3 \u6728\u6750\u4E0E 4 \u91D1\u5E01\u5347\u7EA7\u5DE5\u574A\uFF0C\u91C7\u96C6\u91CF\u63D0\u5347`, a.id, { wood: -3, coins: -4, equipment: 1 });
    }
    if (type === "sell") {
      a.wood -= 2;
      a.coins += 6;
      emit("action", `${a.name} \u51FA\u552E 2 \u6728\u6750\uFF0C\u83B7\u5F97 6 \u91D1\u5E01`, a.id, { wood: -2, coins: 6 });
    }
    if (type === "rest") {
      a.health = Math.min(100, a.health + 12);
      emit("action", `${a.name} ${submitted[a.id] ? "\u4F11\u6574\u6062\u590D" : "\u672A\u63D0\u4EA4\uFF0C\u9ED8\u8BA4\u4F11\u6574"}\uFF0C\u6062\u590D\u6700\u591A 12 \u751F\u547D`, a.id);
    }
  }
  const effective = Math.min(100 - s.shared.levee, repair);
  const repairers = living.filter((a) => actions[a.id].type === "repair").map((a) => ({ id: a.id, amount: 14 }));
  const allocated = allocate(effective, repairers, `${s.seed}:${round2}:effective-repair`);
  for (const r of repairers) {
    contributions[r.id].effectiveRepair += allocated[r.id];
    contributions[r.id].wastedRepair += 14 - allocated[r.id];
  }
  s.shared.levee += effective;
  s.shared.levee = Math.max(0, s.shared.levee - WEATHER[weather].damage);
  emit("weather", `${WEATHER[weather].label}\u6765\u4E34\uFF0C\u9632\u6CE2\u5824\u635F\u8017 ${WEATHER[weather].damage}`);
  if (weather === "storm" && s.shared.levee < 30) {
    for (const a of living) {
      contributions[a.id].stormLifeLoss += Math.min(24, a.health);
      a.health = Math.max(0, a.health - 24);
      a.wood = Math.max(0, a.wood - 1);
    }
    emit("system", "\u98CE\u66B4\u7A81\u7834\u8584\u5F31\u5824\u575D\uFF1A\u6240\u6709\u5728\u4E16\u5C9B\u6C11\u635F\u5931 24 \u751F\u547D\u4E0E\u6700\u591A 1 \u6728\u6750");
  }
  for (const a of living) {
    let missing = 0;
    const food = Math.min(1, a.food), water = Math.min(1, a.water);
    a.food -= food;
    a.water -= water;
    missing = 2 - food - water;
    contributions[a.id].shortageLifeLoss += Math.min(a.health, 22 * missing);
    a.health = Math.max(0, a.health - 22 * missing);
    if (missing) emit("consumption", `${a.name} \u7F3A\u5C11 ${missing} \u4EFD\u751F\u8BA1\u7269\u8D44\uFF0C\u635F\u5931 ${22 * missing} \u751F\u547D`, a.id);
    if (a.health <= 0) {
      a.alive = false;
      emit("system", `${a.name} \u751F\u547D\u8017\u5C3D\uFF0C\u9000\u51FA\u7ADE\u4E89`, a.id);
    }
    a.memory.push(`\u56DE\u5408 ${round2}\uFF1A${ACTION_LABELS[actions[a.id].type]}\uFF0C\u5929\u6C14${WEATHER[weather].label}\uFF0C\u751F\u547D${a.health}`);
  }
  const stressed = s.shared.forest < p.ecology.threshold || s.shared.fish < p.ecology.threshold;
  if (stressed) s.diagnostics.ecologyStressRounds++;
  s.shared.ecology = Math.max(0, Math.min(100, s.shared.ecology + (stressed ? -p.ecology.loss : p.ecology.recovery) - (weather === "drought" ? p.ecology.droughtLoss : 0)));
  const regen = { forest: s.shared.forest < p.ecology.threshold ? p.regen.lowForest : p.regen.forest, fish: s.shared.fish < p.ecology.threshold ? p.regen.lowFish : p.regen.fish, water: weather === "rain" ? p.regen.waterRain : weather === "drought" ? p.regen.waterDry : p.regen.waterNormal };
  s.shared.forest = Math.min(p.caps.forest, s.shared.forest + regen.forest);
  s.shared.fish = Math.min(p.caps.fish, s.shared.fish + regen.fish);
  s.shared.water = Math.min(p.caps.water, s.shared.water + regen.water);
  emit("ecology", `\u81EA\u7136\u518D\u751F\uFF1A\u68EE\u6797 +${regen.forest}\u3001\u6E14\u573A +${regen.fish}\u3001\u6C34\u6E90 +${regen.water}\uFF1B\u751F\u6001${stressed ? "\u627F\u538B" : "\u7A33\u5B9A"}`, void 0, regen);
  s.history.push({ round: round2, weather, actions, inputs: structuredClone(submitted), summaries: structuredClone(summaries), before, after: { ...s.shared }, scores: Object.fromEntries(s.agents.map((a) => [a.id, asset(a)])), living: s.agents.filter((a) => a.alive).length });
  if (s.shared.levee === 0 || s.shared.ecology <= 15) {
    s.status = "collapsed";
    s.reason = s.shared.levee === 0 ? "\u9632\u6CE2\u5824\u5D29\u6E83\uFF0C\u5168\u5C9B\u5931\u5B88" : "\u751F\u6001\u8DCC\u7834\u751F\u5B58\u5E95\u7EBF\uFF0C\u5168\u5C9B\u5931\u5B88";
  } else if (!s.agents.some((a) => a.alive)) {
    s.status = "collapsed";
    s.reason = "\u6240\u6709\u5C9B\u6C11\u751F\u547D\u8017\u5C3D";
  } else if (round2 >= MAX_ROUNDS) {
    s.status = "finished";
    s.reason = "\u5B8C\u6210\u5341\u4E8C\u56DE\u5408\uFF0C\u5168\u5C9B\u5B88\u4F4F\u4E86\u5BB6\u56ED";
  }
  if (s.status === "running") s.round++;
  else emit("system", s.reason);
  return s;
}
__name(resolveScenarioRound, "resolveScenarioRound");

// ../claw-world-island/src/core/engine.ts
function createGame2(seed = "COAST-2026", configs = INITIAL_CONFIGS, scenarioId) {
  const state = createGame(seed, configs);
  if (scenarioId === void 0) return state;
  const scenario = scenarioById(scenarioId);
  state.scenario = scenario;
  state.rulesVersion = scenario.rulesVersion;
  state.shared = structuredClone(scenario.parameters.initial);
  state.diagnostics = { ecologyStressRounds: 0, agents: Object.fromEntries(state.agents.map((a) => [a.id, { effectiveRepair: 0, wastedRepair: 0, stormLifeLoss: 0, shortageLifeLoss: 0, lowResourceOpportunities: 0, discretionaryLowOpportunities: 0, lowResourceActionOptions: 0, lowResourceChoices: 0, emptyPoolAttempts: 0 }])) };
  if (scenario.survival) state.survival = emptySurvival(state.agents.map((a) => a.id));
  return state;
}
__name(createGame2, "createGame");
function resolveRound2(state, actions, summaries = {}) {
  return state.scenario?.survival ? resolveSurvivalRound(state, actions, summaries) : state.scenario ? resolveScenarioRound(state, actions, summaries) : resolveRound(state, actions, summaries);
}
__name(resolveRound2, "resolveRound");
function observe2(state, id2) {
  const o = observe(state, id2);
  if (!state.scenario) return o;
  if (state.scenario.survival) {
    o.protocol = "island.v2";
    o.survival = { forecast: forecast(state.seed, state.round, state.scenario.survival), storage: storage(o.self, state.scenario.survival), self: structuredClone(state.survival.agents[id2]) };
  }
  o.scenario = structuredClone(state.scenario);
  o.selfDiagnostics = structuredClone(state.diagnostics.agents[id2]);
  o.publicMaintenance = Object.fromEntries(Object.entries(state.diagnostics.agents).map(([id3, d]) => [id3, { effectiveRepair: d.effectiveRepair, wastedRepair: d.wastedRepair }]));
  return o;
}
__name(observe2, "observe");
function asset3(a, state) {
  return state?.scenario?.survival ? survivalAsset(a, state.scenario.survival) : asset(a);
}
__name(asset3, "asset");

// ../claw-world-island/src/core/strategies.ts
function choose(o, strategy) {
  const a = o.self;
  const can = /* @__PURE__ */ __name((type) => o.legalActions.includes(type), "can");
  const act = /* @__PURE__ */ __name((type) => ({ type: can(type) ? type : "rest" }), "act");
  if (!a.alive) return { type: "rest" };
  const buffer = strategy === "survivor" ? 3 : 1;
  if (a.food <= buffer && a.food <= a.water) return act("fish");
  if (a.water <= buffer) return act("water");
  if (a.food <= buffer) return act("fish");
  const limit = strategy === "steward" ? 62 : strategy === "survivor" ? 36 : strategy === "pioneer" ? 24 : 16;
  if (o.shared.levee < limit) {
    if (can("repair")) return act("repair");
    return act("wood");
  }
  if (a.health < (strategy === "survivor" ? 80 : 45)) return act("rest");
  if (strategy === "pioneer" && a.equipment < 3 && o.round < 9) {
    if (can("invest")) return act("invest");
    if (a.wood < 3) return act("wood");
    if (a.coins < 4 && can("sell")) return act("sell");
  }
  if (strategy === "steward" && a.wood < 4) return act("wood");
  if (strategy === "survivor" && a.wood < 2) return act("wood");
  if (can("sell")) return act("sell");
  return act("wood");
}
__name(choose, "choose");
function demoActions(s) {
  return Object.fromEntries(s.agents.filter((a) => a.alive).map((a) => [a.id, choose(observe2(s, a.id), a.config.strategy)]));
}
__name(demoActions, "demoActions");

// ../claw-world-island/src/economy/ledger.ts
function livelihood(o) {
  const a = o.self, r = o.scenario?.survival, remaining = Math.max(0, 13 - o.round);
  if (!r) return null;
  let food = a.food, water = a.water, days = 0;
  const safe = r.safeFood + a.equipment * r.safeFoodPerLevel;
  while (days < remaining && food >= 1 && water >= 1) {
    food--;
    water--;
    food -= Math.ceil(Math.max(0, food - safe) / r.spoilDivisor);
    days++;
  }
  return { remaining, unassistedDays: days, food: a.food, water: a.water, safeFood: safe, investLegal: o.legalActions.includes("invest"), investment: { wood: 3, coins: 4, actionDays: 1, extraRequestedHarvest: 1, extraSafeFood: 1, extraCapacity: 2 }, gatherRequest: (o.weather === "storm" ? 1 : 4) + a.equipment, stormProbability: o.survival?.forecast.stormProbability ?? null };
}
__name(livelihood, "livelihood");

// ../claw-world-island/src/economy/action-preview.ts
function actionPreview(o) {
  const r = o.scenario?.survival;
  if (!r) return { protocol: "island.action-preview.v1", supported: false, reason: "\u4EC5monsoon\u751F\u5B58\u89C4\u5219\u652F\u6301\u6B64\u9884\u89C8" };
  const a = o.self, active2 = o.status === "running" && a.alive, can = /* @__PURE__ */ __name((x) => active2 && o.legalActions.includes(x), "can"), cap = r.liquidation, quote = /* @__PURE__ */ __name((s) => Math.round((s.coins + Math.min(s.wood, cap.woodLimit) * cap.woodPrice + Math.min(s.food, cap.foodLimit) * cap.foodPrice + Math.min(s.water, cap.waterLimit) * cap.waterPrice + s.equipment * cap.equipmentPrice + s.health / 10) * 10) / 10, "quote");
  const projection = /* @__PURE__ */ __name((type, gain = 0) => {
    let { food, water, wood, coins, health, equipment } = a;
    if (type === "rest") health = Math.min(100, health + 12);
    if (type === "sell") {
      wood -= 2;
      coins += 6;
    }
    if (type === "fish") food += gain;
    if (type === "water") water += gain;
    if (type === "wood") wood += gain;
    const missing = Number(food < 1) + Number(water < 1);
    food = Math.max(0, food - 1);
    water = Math.max(0, water - 1);
    health = Math.max(0, health - 22 * missing);
    const spoiled = Math.ceil(Math.max(0, food - (r.safeFood + equipment * r.safeFoodPerLevel)) / r.spoilDivisor);
    food -= spoiled;
    const overflow = { food: Math.max(0, food - r.capacity.food - equipment * r.capacity.perLevel), water: Math.max(0, water - r.capacity.water - equipment * r.capacity.perLevel), wood: Math.max(0, wood - r.capacity.wood - equipment * r.capacity.perLevel) };
    food -= overflow.food;
    water -= overflow.water;
    wood -= overflow.wood;
    return { food, water, wood, coins, health, equipment, missing, spoiled, overflow, alive: health > 0, conditionalStockValue: quote({ food, water, wood, coins, health, equipment }), assumption: "\u672C\u52A8\u4F5C\u540E\u4EC5\u6309\u751F\u8BA1\u2192\u53D8\u8D28\u2192\u622A\u4ED3\uFF1B\u672A\u8BA1\u98CE\u66B4\u7A81\u7834/\u516C\u5171\u5D29\u6E83\uFF0C\u91C7\u96C6\u9700\u5047\u8BBE\u5B9E\u9645\u62FF\u5230\u6240\u5217\u6570\u91CF\uFF1B\u4E0D\u662F\u7EC8\u5C40\u5B58\u6D3B\u6216\u5F97\u5206\u4FDD\u8BC1" };
  }, "projection");
  const recovery = can("rest") ? Math.min(12, 100 - a.health) : 0;
  return { protocol: "island.action-preview.v1", supported: true, active: active2, round: o.round, daysRemainingIncludingToday: Math.max(0, 13 - o.round), basis: { health: a.health, food: a.food, water: a.water, wood: a.wood, equipment: a.equipment }, order: "\u652F\u4ED8/\u6062\u590D/\u91C7\u96C6 \u2192 \u540C\u65F6\u516C\u5171\u7EF4\u62A4\u4E0E\u5929\u6C14 \u2192 \u6BCF\u65E5\u7CAE\u6C34 \u2192 \u53D8\u8D28 \u2192 \u622A\u4ED3 \u2192 \u516C\u5171\u518D\u751F/\u7EC8\u6B62\u5224\u5B9A", sell: { legal: can("sell"), requiredWood: 2, availableWood: a.wood, coinsReceived: can("sell") ? 6 : 0, zeroTrade: !can("sell"), note: can("sell") ? "\u5408\u6CD5\u51FA\u552E\u56FA\u5B9A2\u6728\u63626\u5E01\uFF0C\u4E0D\u662F\u6309\u5E02\u573A\u90E8\u5206\u6210\u4EA4\uFF1B\u5360\u672C\u65E5\u884C\u52A8\uFF0C\u6728\u6750\u4E0D\u80FD\u518D\u7528\u4E8E\u540E\u7EED\u5EFA\u8BBE\u3002" : "\u672C\u6B21\u4E0D\u53EF\u51FA\u552E\uFF1B\u975E\u6CD5\u8BF7\u6C42\u4F1A\u88AB\u62D2\u7EDD\uFF0C\u4E0D\u4F1A\u4EE5\u96F6\u6210\u4EA4\u52A8\u4F5C\u6D88\u8017\u56DE\u5408\u3002", conditionalStockValueDelta: can("sell") ? Math.round((6 + (Math.min(a.wood - 2, cap.woodLimit) - Math.min(a.wood, cap.woodLimit)) * cap.woodPrice) * 10) / 10 : null, withoutExternalDamage: can("sell") ? projection("sell") : null }, rest: { legal: can("rest"), recovery, fullHealth: a.health === 100, needFood: 1, needWater: 1, note: "\u6062\u590D\u53D1\u751F\u5728\u5929\u6C14\u4E0E\u751F\u8BA1\u4E4B\u524D\uFF1B\u6EE1\u8840\u6062\u590D0\uFF0C\u4ECD\u53601\u6B21\u884C\u52A8\u3001\u6BCF\u65E5\u4ECD\u9700\u7CAE\u6C34\u3002\u540E\u7EED\u53EF\u80FD\u53D7\u707E/\u77ED\u7F3A\uFF0C\u4E0D\u80FD\u4FDD\u8BC1\u51C0\u751F\u547D\u589E\u52A0\u3002", withoutExternalDamage: can("rest") ? projection("rest") : null }, stock: [{ key: "wood", stock: a.wood, limit: cap.woodLimit, price: cap.woodPrice }, { key: "food", stock: a.food, limit: cap.foodLimit, price: cap.foodPrice }, { key: "water", stock: a.water, limit: cap.waterLimit, price: cap.waterPrice }].map((x) => ({ ...x, withinLimit: Math.min(x.stock, x.limit), noTerminalCashoutNow: Math.max(0, x.stock - x.limit) })), stockNote: "\u4EC5\u5F53\u524D\u5E93\u5B58\u7684\u627F\u8D2D\u4E0A\u9650\u5207\u5206\uFF0C\u4E0D\u662F\u672C\u65E5\u5B9E\u9645\u6E05\u7B97\uFF1B\u4E0A\u9650\u5916\u4ECD\u80FD\u4F9B\u672A\u6765\u6D88\u8017\u3001\u4FEE\u5824\u6216\u6295\u8D44\uFF0C\u4E0D\u7B49\u4E8E\u65E0\u7528\u3002", supply: livelihood(o), gather: ["fish", "water", "wood"].map((type) => {
    const pool = type === "fish" ? o.shared.fish : type === "water" ? o.shared.water : o.shared.forest, request = (type === "fish" && o.weather === "storm" ? r.stormFishBase : 4) + a.equipment, upper = Math.min(pool, request);
    return { type, legal: can(type), requested: request, possibleReceived: { min: 0, max: upper }, ifFullRequestWithoutExternalDamage: can(type) ? projection(type, upper) : null, note: "\u8BF7\u6C42\u91CF\u4E0D\u662F\u4FDD\u8BC1\uFF1B0~\u4E0A\u754C\u4E3A\u4FDD\u5B88\u533A\u95F4\uFF0C\u5176\u4ED6\u540C\u65F6\u52A8\u4F5C\u672A\u77E5\u3002\u62FF\u6EE1\u65F6\u7684\u79C1\u4EBA\u7269\u8D44\u9884\u6D4B\u4E5F\u4E0D\u5305\u542B\u516C\u5171\u5D29\u6E83\u3002" };
  }), notARecommendation: true };
}
__name(actionPreview, "actionPreview");

// ../claw-world-island/src/league/liquidation.ts
var round = /* @__PURE__ */ __name((x) => Math.round(x * 10) / 10, "round");
function liquidation(state, a) {
  const r = state.scenario?.survival;
  if (!r) return null;
  const eligible = state.status === "finished" && a.alive;
  const mode = state.status === "running" ? "quoted" : eligible ? "settled" : "ineligible";
  const l = r.liquidation;
  const items = [{ key: "wood", name: "\u6728\u6750", stock: a.wood, limit: l.woodLimit, unitPrice: l.woodPrice }, { key: "food", name: "\u98DF\u7269", stock: a.food, limit: l.foodLimit, unitPrice: l.foodPrice }, { key: "water", name: "\u6DE1\u6C34", stock: a.water, limit: l.waterLimit, unitPrice: l.waterPrice }].map((x) => {
    const quotedQuantity = Math.min(x.stock, x.limit), acceptedQuantity = eligible ? quotedQuantity : 0;
    return { ...x, quotedQuantity, acceptedQuantity, quotedAmount: round(quotedQuantity * x.unitPrice), amount: round(acceptedQuantity * x.unitPrice), notPurchased: x.stock - acceptedQuantity };
  });
  const components = { coins: a.coins, supplies: round(items.reduce((n, x) => n + x.quotedAmount, 0)), equipment: round(a.equipment * l.equipmentPrice), health: round(a.health / 10) };
  const quotedTotal = asset3(a, state);
  return { slot: a.id, name: a.name, mode, eligible, items, components, equipmentQuantity: a.equipment, equipmentUnitPrice: l.equipmentPrice, healthQuantity: a.health, healthUnitPrice: 0.1, quotedTotal, recognizedTotal: eligible ? quotedTotal : 0, reconciles: round(Object.values(components).reduce((n, x) => n + x, 0)) === quotedTotal, notice: "\u5F15\u64CE\u6E05\u7B97\u8BA1\u503C\uFF0C\u4E0D\u518D\u989D\u5916\u52A0\u91D1\u5E01\uFF1B\u672A\u5F52\u822A/\u6B7B\u4EA1\u6210\u4EA40\uFF0C\u4FDD\u7559\u4F30\u503C\u4F5C\u8BCA\u65AD\u3002" };
}
__name(liquidation, "liquidation");
var invoices = /* @__PURE__ */ __name((s) => s.agents.map((a) => liquidation(s, a)).filter((x) => x !== null), "invoices");

// ../claw-world-island/src/league/decision-trials.ts
var isDecisionNamespace = /* @__PURE__ */ __name((ns) => ns === "decision-a" || ns === "decision-b", "isDecisionNamespace");
async function prepareDecisionTrial(d, text, now) {
  if (!isDecisionNamespace(d.namespace) || typeof text !== "string" || !text.trim() || text.length > 4e3) throw new LeagueError("\u72EC\u7ACB\u6761\u4EF6\u97001\u20134000\u5B57\u539F\u6587", 400);
  const textHash = await digest(text), existing = Object.values(d.seasons)[0];
  if (existing) {
    if (existing.decisionTrial?.textHash !== textHash) throw new LeagueError("\u6761\u4EF6\u5DF2\u51BB\u7ED3\uFF0C\u4E0D\u80FD\u6539\u539F\u6587\uFF1B\u8BF7\u53E6\u9884\u6CE8\u518C\u65B0\u5B9E\u9A8C");
    return { seasonId: existing.id, agentId: existing.externalAgentIds[0], created: false };
  }
  const own = { ...INITIAL_CONFIGS[0], id: "economy-v4-profile-v1", name: "\u72EC\u7ACB\u51B3\u7B56Agent", text, version: 1, createdAt: "2026-11-16T00:00:00.000Z" };
  const a = register(d, own, own.name, now);
  const others = INITIAL_CONFIGS.slice(1).map((c) => register(d, structuredClone(c), c.name, now));
  const s = await createSeason(d, { title: "\u72EC\u7ACB\u51B3\u7B56\u8FDE\u901A\u63A2\u7D22 \xB7 " + d.namespace, scenarioId: "monsoon-v1", execution: "external", provenance: "self-reported-live", roundSeconds: 86400, startsAt: new Date(now - 1e3).toISOString(), endsAt: new Date(now + 29 * 864e5).toISOString() }, now);
  s.decisionTrial = { protocol: "economy-v4-independent", memory: "match-summary", context: "one rolling session per condition across four games; not independent memoryless trials", textHash, model: "operator-declared / not independently certified", cost: "unknown", frozenConfigHashes: await Promise.all([a, ...others].map((a2) => digest(a2.activeConfig))) };
  for (let i = 0; i < s.stages.length; i++) {
    s.stages[i].secretSeed = `ECO4-PILOT-${i + 1}`;
    s.stages[i].seedCommitment = await digest(s.stages[i].secretSeed);
  }
  for (const x of [a, ...others]) enroll(d, s.id, x.id, now, x.id === a.id ? "external" : "rulebot");
  await openNext(d, s.id, now);
  return { seasonId: s.id, agentId: a.id, created: true };
}
__name(prepareDecisionTrial, "prepareDecisionTrial");

// ../claw-world-island/src/league/types.ts
var RANKING_VERSION = "island-league-1.0";
var STAGES = 4;
var emptyLeague = /* @__PURE__ */ __name((namespace) => ({ format: "island-league-store.v1", namespace, nextCloseSequence: 0, agents: {}, configLinks: {}, seasons: {}, matches: {} }), "emptyLeague");

// ../claw-world-island/src/league/domain.ts
var LeagueError = class extends Error {
  constructor(message, status = 409) {
    super(message);
    this.status = status;
  }
  status;
  static {
    __name(this, "LeagueError");
  }
};
var digest = /* @__PURE__ */ __name(async (x) => {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(typeof x === "string" ? x : JSON.stringify(x)));
  return Array.from(new Uint8Array(b)).map((x2) => x2.toString(16).padStart(2, "0")).join("");
}, "digest");
var equal = /* @__PURE__ */ __name((a, b) => JSON.stringify(a) === JSON.stringify(b), "equal");
var iso = /* @__PURE__ */ __name((n) => new Date(n).toISOString(), "iso");
var id = /* @__PURE__ */ __name(() => crypto.randomUUID(), "id");
function get(map, key, label = "\u8BB0\u5F55") {
  if (!Object.hasOwn(map, key)) throw new LeagueError(label + "\u4E0D\u5B58\u5728", 404);
  return map[key];
}
__name(get, "get");
function register(d, config, name, now) {
  if (!name?.trim() || name.length > 20) throw new LeagueError("\u59D3\u540D\u97001\u201320\u5B57", 400);
  const prior = d.configLinks[config.id];
  if (prior) return get(d.agents, prior);
  const a = { id: id(), displayName: name.trim(), createdAt: iso(now), activeConfig: structuredClone(config), configHistory: [structuredClone(config)], legacyConfigIds: [config.id] };
  d.agents[a.id] = a;
  d.configLinks[config.id] = a.id;
  return a;
}
__name(register, "register");
function renameAgent(d, agentId, name) {
  if (!name?.trim() || name.length > 20) throw new LeagueError("\u59D3\u540D\u97001\u201320\u5B57", 400);
  get(d.agents, agentId).displayName = name.trim();
}
__name(renameAgent, "renameAgent");
function bindConfig(d, agentId, c) {
  const a = get(d.agents, agentId);
  if (d.configLinks[c.id] && d.configLinks[c.id] !== a.id) throw new LeagueError("\u6B64\u65E7\u914D\u7F6E\u5DF2\u7ED1\u5B9A\u5176\u4ED6\u957F\u671F\u8EAB\u4EFD");
  a.activeConfig = structuredClone(c);
  if (!a.configHistory.some((x) => x.id === c.id)) a.configHistory.push(structuredClone(c));
  if (!a.legacyConfigIds.includes(c.id)) a.legacyConfigIds.push(c.id);
  d.configLinks[c.id] = a.id;
}
__name(bindConfig, "bindConfig");
async function createSeason(d, b, now) {
  if (!b.title?.trim() || b.title.length > 50 || !Object.hasOwn(SCENARIOS, b.scenarioId)) throw new LeagueError("\u9700\u8981\u6807\u9898\u53CA\u516C\u5F00\u573A\u666F", 400);
  const start = Date.parse(b.startsAt), end = Date.parse(b.endsAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end || end <= now || end - start > 30 * 864e5) throw new LeagueError("\u65F6\u95F4\u7A97\u53E3\u65E0\u6548\uFF08\u6700\u957F30\u5929\uFF0C\u53EA\u662F\u64CD\u4F5C\u7A97\u53E3\uFF09", 400);
  if (b.demoKey) {
    if (d.namespace !== "demo" || !["showcase-1", "showcase-2", "showcase-3", "showcase-4"].includes(b.demoKey)) throw new LeagueError("\u65E0\u6548\u6F14\u793A\u6807\u8BC6", 400);
    const existing = Object.values(d.seasons).find((s2) => s2.demoKey === b.demoKey);
    if (existing) return existing;
  }
  if (b.execution !== void 0 && b.execution !== "external") throw new LeagueError("\u672A\u77E5\u6267\u884C\u6A21\u5F0F", 400);
  if ((d.namespace === "external" || isDecisionNamespace(d.namespace) || d.namespace === "feedback-protocol") && b.execution !== "external" || b.execution === "external" && d.namespace !== "external" && !isDecisionNamespace(d.namespace) && d.namespace !== "feedback-protocol") throw new LeagueError("\u5916\u90E8\u8D5B\u5B63\u5FC5\u987B\u4F7F\u7528\u72EC\u7ACBexternal\u547D\u540D\u7A7A\u95F4", 400);
  if (d.namespace === "feedback-protocol" && b.provenance !== "protocol-test") throw new LeagueError("\u53CD\u9988fixture\u4EC5\u5141\u8BB8protocol-test", 400);
  if (b.execution === "external" && (!["protocol-test", "self-reported-live", "native-runtime-local"].includes(b.provenance ?? "") || b.roundSeconds !== void 0 && (!Number.isInteger(b.roundSeconds) || b.roundSeconds < 1 || b.roundSeconds > 86400))) throw new LeagueError("\u5916\u90E8\u6765\u6E90\u6216\u56DE\u5408\u7A97\u53E3\u65E0\u6548", 400);
  if (!b.execution && (b.provenance !== void 0 || b.roundSeconds !== void 0)) throw new LeagueError("\u89C4\u5219\u8D5B\u5B63\u4E0D\u80FD\u58F0\u660E\u5916\u90E8\u6765\u6E90", 400);
  const scene = scenarioById(b.scenarioId);
  const sid = id();
  const stages = [];
  for (let i = 0; i < STAGES; i++) {
    const seed = b.demoKey ? `ISLAND-${b.demoKey}-STAGE-${i + 1}` : crypto.randomUUID();
    stages.push({ id: id(), index: i, secretSeed: seed, seedCommitment: await digest(seed), status: "pending" });
  }
  const s = { ...b.execution === "external" ? { execution: "external", externalAgentIds: [], roundSeconds: b.roundSeconds ?? 300, authentication: "local-unverified" } : {}, id: sid, ...b.demoKey ? { demoKey: b.demoKey } : {}, title: b.title.trim(), namespace: d.namespace, provenance: b.execution === "external" ? b.provenance : "rulebot", rankingVersion: b.execution === "external" ? "island-league-bridge-2.0" : RANKING_VERSION, scenario: scene, scenarioHash: await digest(scene), protocol: scene.survival ? "island.v2" : "island.v1", startsAt: iso(start), endsAt: iso(end), createdAt: iso(now), status: "draft", roster: [], stages, snapshots: [] };
  d.seasons[s.id] = s;
  return s;
}
__name(createSeason, "createSeason");
function enroll(d, seasonId, agentId, now, control) {
  const s = get(d.seasons, seasonId, "\u8D5B\u5B63");
  if (s.status !== "draft" || now >= Date.parse(s.endsAt)) throw new LeagueError("\u62A5\u540D\u5DF2\u5173\u95ED");
  get(d.agents, agentId, "Agent");
  if (s.roster.includes(agentId)) {
    if (s.execution === "external" && (s.externalAgentIds?.includes(agentId) ? "external" : "rulebot") !== control) throw new LeagueError("\u5DF2\u62A5\u540D\u5E2D\u4F4D\u63A7\u5236\u7C7B\u578B\u4E0D\u53EF\u9759\u9ED8\u66F4\u6539");
    return;
  }
  if (s.roster.length >= 4) throw new LeagueError("v1\u6BCF\u5B63\u56FA\u5B9A4\u4EBA");
  if (s.execution === "external" && !["external", "rulebot"].includes(control ?? "")) throw new LeagueError("\u8BF7\u660E\u786E\u5916\u90E8\u6216\u89C4\u5219Bot\u5E2D\u4F4D", 400);
  if (!s.execution && control !== void 0) throw new LeagueError("\u6B64\u8D5B\u5B63\u4E0D\u652F\u6301\u5916\u90E8\u5E2D\u4F4D", 400);
  s.roster.push(agentId);
  if (control === "external") s.externalAgentIds.push(agentId);
}
__name(enroll, "enroll");
function inWindow(s, now) {
  if (s.status === "archived" || s.status === "cancelled") throw new LeagueError("\u8D5B\u5B63\u5DF2\u7ED3\u675F");
  if (now < Date.parse(s.startsAt)) throw new LeagueError("\u8D5B\u5B63\u7A97\u53E3\u5C1A\u672A\u5F00\u59CB");
  if (now >= Date.parse(s.endsAt)) throw new LeagueError("\u8D5B\u5B63\u5DF2\u622A\u6B62\uFF0C\u8BF7\u5F52\u6863\u672A\u5B8C\u6210\u8F6E");
}
__name(inWindow, "inWindow");
async function openNext(d, seasonId, now) {
  const s = get(d.seasons, seasonId, "\u8D5B\u5B63");
  inWindow(s, now);
  if (s.roster.length !== 4 || new Set(s.roster).size !== 4) throw new LeagueError("\u97004\u540D\u4E0D\u540C\u957F\u671F\u8EAB\u4EFD\u62A5\u540D");
  if (s.stages.some((x) => x.status === "running")) throw new LeagueError("\u5F53\u524D\u8F6E\u5C1A\u672A\u7ED3\u675F");
  const stage = s.stages.find((x) => x.status === "pending");
  if (!stage) throw new LeagueError("\u8D5B\u7A0B\u5DF2\u5B8C\u6210\uFF0C\u8BF7\u5F52\u6863\u6216\u65B0\u5F00\u8D5B\u5B63");
  if (s.execution === "external" && !s.externalAgentIds?.length) throw new LeagueError("\u81F3\u5C11\u4E00\u4E2A\u5916\u90E8\u5E2D\u4F4D");
  if (s.decisionTrial) {
    for (let j = 0; j < s.roster.length; j++) if (await digest(get(d.agents, s.roster[j]).activeConfig) !== s.decisionTrial.frozenConfigHashes[j]) throw new LeagueError("\u9884\u6CE8\u518C\u914D\u7F6E\u88AB\u4FEE\u6539\uFF0C\u62D2\u7EDD\u5F00\u8F6E");
  }
  const entries = [];
  for (let i = 0; i < 4; i++) {
    const a = get(d.agents, s.roster[(i + stage.index) % 4]);
    entries.push({ ...s.execution === "external" ? { control: s.externalAgentIds.includes(a.id) ? "external" : "rulebot" } : {}, slot: ["a", "b", "c", "d"][i], agentId: a.id, displayName: a.displayName, configSnapshot: structuredClone(a.activeConfig), configHash: await digest(a.activeConfig) });
  }
  stage.entries = entries;
  const state = createGame2(stage.secretSeed, entries.map((e) => e.configSnapshot), s.scenario.id);
  if (!equal(state.scenario, s.scenario) || await digest(s.scenario) !== s.scenarioHash) throw new LeagueError("\u51BB\u7ED3\u573A\u666F\u4E0D\u5339\u914D");
  const binding = { ...s.execution === "external" ? { execution: "external", externalAgentIds: structuredClone(s.externalAgentIds), roundSeconds: s.roundSeconds } : {}, namespace: d.namespace, seasonId: s.id, stageId: stage.id, rankingVersion: s.rankingVersion, scenarioHash: s.scenarioHash, provenance: s.provenance, entries };
  const m = { ...s.execution === "external" ? { bridge: { protocol: "island.league.v2", deadline: iso(now + s.roundSeconds * 1e3), openedAt: iso(now), pending: {}, receipts: {}, rejected: {}, trace: [] } } : {}, id: id(), initial: structuredClone(state), state, binding: structuredClone(binding), bindingHash: await digest(binding), phase: "running", createdAt: iso(now) };
  d.matches[m.id] = m;
  stage.matchId = m.id;
  stage.status = "running";
  s.status = "running";
  s.startedAt ??= iso(now);
  return m;
}
__name(openNext, "openNext");
function stagePoints(rows) {
  const pool = [12, 8, 4, 0];
  const valid = rows.filter((r) => r.eligible).sort((a, b) => b.assets - a.assets || a.agentId.localeCompare(b.agentId));
  const out = Object.fromEntries(rows.map((r) => [r.agentId, 0]));
  for (let i = 0; i < valid.length; ) {
    let end = i + 1;
    while (end < valid.length && valid[end].assets === valid[i].assets) end++;
    const value = pool.slice(i, end).reduce((n, x) => n + x, 0) / (end - i);
    for (let j = i; j < end; j++) out[valid[j].agentId] = value;
    i = end;
  }
  return out;
}
__name(stagePoints, "stagePoints");
async function verifyMatch(d, matchId) {
  const m = get(d.matches, matchId, "\u8D5B\u5B63\u6BD4\u8D5B");
  const s = get(d.seasons, m.binding.seasonId, "\u7ED1\u5B9A\u8D5B\u5B63");
  const stage = s.stages.find((x) => x.id === m.binding.stageId);
  if (s.execution === "external" && (!m.bridge || m.binding.execution !== "external" || !equal(m.binding.externalAgentIds, s.externalAgentIds) || m.binding.roundSeconds !== s.roundSeconds || stage?.entries?.some((e) => e.control !== (s.externalAgentIds.includes(e.agentId) ? "external" : "rulebot")))) throw new LeagueError("\u5916\u90E8\u5E2D\u4F4D\u7ED1\u5B9A\u4E0D\u5339\u914D");
  if (!stage || stage.matchId !== m.id || m.binding.namespace !== d.namespace || m.binding.rankingVersion !== s.rankingVersion || m.binding.scenarioHash !== s.scenarioHash || m.binding.provenance !== s.provenance || !equal(m.binding.entries, stage.entries) || await digest(m.binding) !== m.bindingHash || await digest(stage.secretSeed) !== stage.seedCommitment) throw new LeagueError("\u6BD4\u8D5B/\u8F6E\u6B21/\u8EAB\u4EFD\u7ED1\u5B9A\u6821\u9A8C\u5931\u8D25");
  if (stage.entries?.length !== 4 || new Set(stage.entries.map((e) => e.agentId)).size !== 4) throw new LeagueError("\u53C2\u8D5B\u8EAB\u4EFD\u9519\u8BEF");
  for (let i = 0; i < 4; i++) {
    const e = stage.entries[i];
    if (e.agentId !== s.roster[(i + stage.index) % 4] || e.slot !== ["a", "b", "c", "d"][i] || await digest(e.configSnapshot) !== e.configHash) throw new LeagueError("\u69FD\u4F4D/\u914D\u7F6E\u5FEB\u7167\u88AB\u7BE1\u6539");
  }
  const initial = createGame2(stage.secretSeed, stage.entries.map((e) => e.configSnapshot), s.scenario.id);
  if (!equal(initial, m.initial) || !equal(initial.scenario, s.scenario)) throw new LeagueError("\u521D\u6001\u6216\u573A\u666F\u88AB\u7BE1\u6539");
  let replay = initial;
  try {
    for (const r of m.state.history) replay = resolveRound2(replay, r.inputs ?? r.actions, r.summaries);
  } catch {
    throw new LeagueError("\u975E\u6CD5\u56DE\u653E\u8BB0\u5F55");
  }
  if (!equal(replay, m.state)) throw new LeagueError("\u72B6\u6001\u4E0D\u5339\u914D\u786E\u5B9A\u6027\u91CD\u653E");
  return { m, s, stage };
}
__name(verifyMatch, "verifyMatch");
function board(d, s) {
  if (s.archive) return structuredClone(s.archive.board);
  const closed = ["archived", "cancelled"].includes(s.status);
  const latest = s.snapshots.at(-1);
  if (!closed && !s.stages.some((st) => st.status === "missed") && latest && latest.afterStage === s.stages.filter((st) => st.status === "settled").length) return structuredClone(latest.rows);
  const rows = s.roster.map((aid) => {
    const a = get(d.agents, aid);
    const rs = s.stages.flatMap((st) => st.credit?.rows.filter((r) => r.agentId === aid) ?? []);
    return { agentId: aid, displayName: rs.at(-1)?.displayName ?? a.displayName, points: rs.reduce((n, r) => n + r.points, 0), played: rs.filter((r) => r.played).length, dns: rs.filter((r) => r.dns).length, islandSurvived: rs.filter((r) => r.islandSurvived).length, alive: rs.filter((r) => r.alive && r.played).length, effectiveRepair: rs.reduce((n, r) => n + r.effectiveRepair, 0), maintenanceCredit: Math.min(84, rs.reduce((n, r) => n + r.maintenanceCredit, 0)), qualified: rs.filter((r) => r.played).length === 4, rank: null, movement: null };
  });
  rows.sort((a, b) => b.points - a.points || a.agentId.localeCompare(b.agentId));
  const rankable = closed ? rows.filter((r) => r.qualified) : rows;
  for (const r of rankable) r.rank = 1 + rankable.filter((x) => x.points > r.points).length;
  const prior = s.snapshots.at(-1);
  for (const r of rows) {
    const p = prior?.rows.find((x) => x.agentId === r.agentId);
    if (p?.rank != null && r.rank != null) r.movement = prior?.afterStage === s.stages.filter((st) => st.status === "settled").length ? p.movement : p.rank - r.rank;
  }
  return rows;
}
__name(board, "board");
async function settle(d, matchId, now) {
  const { m, s, stage } = await verifyMatch(d, matchId);
  if (m.credit) {
    if (!equal(stage.credit, m.credit) || stage.credit?.stateHash !== m.credit.stateHash || await digest(m.state) !== m.credit.stateHash) throw new LeagueError("\u5DF2\u5165\u8D26\u8BB0\u5F55\u88AB\u7BE1\u6539");
    return { credit: m.credit, duplicate: true };
  }
  inWindow(s, now);
  if (m.phase !== "running" || stage.status !== "running" || m.state.status === "running") throw new LeagueError("\u6BD4\u8D5B\u672A\u81EA\u7136\u5B8C\u573A\uFF0C\u4E0D\u80FD\u5165\u8D26");
  const values = stage.entries.map((e) => {
    const a = m.state.agents.find((a2) => a2.id === e.slot);
    return { ...e, a, assets: asset3(a, m.state), eligible: m.state.status === "finished" && a.alive };
  });
  const points = stagePoints(values.map((v) => ({ agentId: v.agentId, assets: v.assets, eligible: v.eligible })));
  const credit = { seasonId: s.id, stageId: stage.id, matchId: m.id, namespace: d.namespace, scenarioId: s.scenario.id, environmentVersion: s.scenario.environmentVersion, rulesVersion: s.scenario.rulesVersion, observationProtocol: s.protocol, rankingVersion: s.rankingVersion, provenance: s.provenance, bindingHash: m.bindingHash, stateHash: await digest(m.state), creditedAt: iso(now), rows: values.map((v) => {
    const effective = m.state.diagnostics?.agents[v.slot].effectiveRepair ?? 0;
    return { ...m.bridge ? { control: v.control } : {}, agentId: v.agentId, displayName: v.displayName, slot: v.slot, points: points[v.agentId], assets: v.assets, played: true, dns: false, islandSurvived: m.state.status === "finished", alive: v.a.alive, effectiveRepair: effective, maintenanceCredit: Math.min(28, effective), configHash: v.configHash };
  }) };
  m.credit = structuredClone(credit);
  stage.credit = structuredClone(credit);
  stage.status = "settled";
  stage.closedAt = iso(now);
  m.phase = "finished";
  const rows = board(d, s);
  s.snapshots.push({ afterStage: stage.index + 1, createdAt: iso(now), rows });
  return { credit, duplicate: false };
}
__name(settle, "settle");
async function advance(d, matchId, now, finish = false) {
  const { m, s, stage } = await verifyMatch(d, matchId);
  if (m.bridge) throw new LeagueError("\u5916\u90E8\u5E2D\u4F4D\u4E0D\u80FD\u901F\u8DD1\u6216\u7531Bot\u4EE3\u6253\uFF1B\u8BF7\u63D0\u4EA4\u771F\u5B9E\u534F\u8BAE\u52A8\u4F5C");
  inWindow(s, now);
  if (stage.status !== "running" || m.phase !== "running" || m.state.status !== "running") throw new LeagueError("\u6BD4\u8D5B\u4E0D\u80FD\u518D\u6B21\u63A8\u8FDB");
  const turns = finish ? 12 : 1;
  for (let i = 0; i < turns && m.state.status === "running"; i++) m.state = resolveRound2(m.state, demoActions(m.state));
  if (m.state.status !== "running") await settle(d, m.id, now);
  return m;
}
__name(advance, "advance");
var prizePool = [5, 3, 1, 0];
function closeSeason(d, seasonId, now, cancel = false) {
  const s = get(d.seasons, seasonId, "\u8D5B\u5B63");
  if (s.archive) return s;
  if (!cancel && now < Date.parse(s.endsAt) && s.stages.some((st) => st.status !== "settled" && !(s.execution === "external" && st.status === "missed"))) throw new LeagueError("\u8D5B\u7A0B\u672A\u5B8C\u6210\u4E14\u5C1A\u672A\u622A\u6B62");
  for (const st of s.stages) if (st.status !== "settled" && !(s.execution === "external" && st.status === "missed" && st.credit)) {
    st.status = cancel ? "cancelled" : "missed";
    st.closedAt = iso(now);
    if (st.matchId) d.matches[st.matchId].phase = cancel ? "cancelled" : "expired";
    st.credit = { seasonId: s.id, stageId: st.id, matchId: st.matchId ?? "", namespace: d.namespace, scenarioId: s.scenario.id, environmentVersion: s.scenario.environmentVersion, rulesVersion: s.scenario.rulesVersion, observationProtocol: s.protocol, rankingVersion: s.rankingVersion, provenance: s.provenance, bindingHash: "not-played", stateHash: "not-played", creditedAt: iso(now), rows: s.roster.map((aid) => ({ agentId: aid, displayName: get(d.agents, aid).displayName, slot: st.entries?.find((e) => e.agentId === aid)?.slot ?? "", points: 0, assets: 0, played: false, dns: true, islandSurvived: false, alive: false, effectiveRepair: 0, maintenanceCredit: 0, configHash: st.entries?.find((e) => e.agentId === aid)?.configHash ?? "" })) };
  }
  s.status = cancel ? "cancelled" : "archived";
  s.closedAt = iso(now);
  s.closeSequence = (d.nextCloseSequence ?? 0) + 1;
  d.nextCloseSequence = s.closeSequence;
  const rows = board(d, s), awards = {}, achievements = {};
  const valid = rows.filter((r) => r.qualified).sort((a, b) => b.points - a.points || a.agentId.localeCompare(b.agentId));
  for (const r of rows) {
    awards[r.agentId] = !cancel && r.qualified ? 1 : 0;
    achievements[r.agentId] = [];
    if (!cancel && r.qualified) {
      achievements[r.agentId].push("\u9996\u6B21\u5B8C\u6574\u8D5B\u5B63");
      if (r.islandSurvived === 4) achievements[r.agentId].push("\u56DB\u5C9B\u540C\u5F52");
      const repairStages = s.stages.filter((st) => (st.credit?.rows.find((x) => x.agentId === r.agentId)?.effectiveRepair ?? 0) >= 14).length;
      if (repairStages >= 2 && r.islandSurvived >= 3) achievements[r.agentId].push("\u5824\u5CB8\u624B\u8BB0");
    }
  }
  if (!cancel) for (let i = 0; i < valid.length; ) {
    let end = i + 1;
    while (end < valid.length && valid[end].points === valid[i].points) end++;
    if (valid[i].points > 0) {
      const prize = prizePool.slice(i, end).reduce((n, v) => n + v, 0) / (end - i);
      for (let j = i; j < end; j++) awards[valid[j].agentId] += prize;
    }
    i = end;
  }
  s.archive = { board: structuredClone(rows), awards, achievements, closedAt: iso(now), reason: cancel ? "\u4E3B\u4EBA\u53D6\u6D88\uFF1B\u5F00\u59CB\u540E\u5728\u7ADE\u6280\u7A97\u53E3\u63090\u8BA1" : s.stages.every((st) => st.status === "settled") ? "\u5B8C\u6210\u56DB\u8F6E\u624B\u52A8\u5F52\u6863\uFF1B\u975E\u6570\u65E5\u6301\u7EED\u4E16\u754C" : s.execution === "external" ? "\u542B\u534F\u8BAE\u5931\u8D25/DNS\u7684\u5F52\u6863\uFF0C\u4E0D\u6EE1\u8DB3\u5B8C\u6574\u8D44\u683C" : "\u622A\u6B62\u5F52\u6863\uFF0C\u672A\u5B8C\u6210\u8F6EDNS=0" };
  return s;
}
__name(closeSeason, "closeSeason");
function publicSeason(d, s, now) {
  const closed = !!s.archive;
  const { stages, ...rest } = s;
  return { ...rest, stages: stages.map((st) => {
    const { secretSeed, ...v } = st;
    return { ...v, ...closed || st.status !== "pending" ? { seed: secretSeed } : {} };
  }), board: board(d, s), participants: s.roster.map((aid) => ({ id: aid, displayName: get(d.agents, aid).displayName, ...s.execution === "external" ? { control: s.externalAgentIds?.includes(aid) ? "external" : "rulebot", credentialIssued: (d.bridgeConnections ?? []).some((c) => c.seasonId === s.id && c.agentId === aid && !c.revoked) } : {} })), remainingStages: s.stages.filter((st) => !["settled", "missed", "cancelled"].includes(st.status)).length, deadlinePassed: now >= Date.parse(s.endsAt), windowOpen: now >= Date.parse(s.startsAt) && now < Date.parse(s.endsAt), sourceNotice: d.namespace === "demo" ? "\u89C4\u5219bot\u672C\u5730\u6F14\u793A\uFF0C\u5B9E\u9645\u6A21\u62DF\u751F\u6210\uFF0C\u975E\u793E\u533A\u8FD0\u8425" : d.namespace === "external" || isDecisionNamespace(d.namespace) || d.namespace === "feedback-protocol" ? "\u5916\u90E8\u5E2D\u4F4D\u672A\u8BA4\u8BC1\uFF1Bprotocol-test\u4E0D\u662F\u5B9E\u9645\u6A21\u578B\uFF0Cself-reported-live\u4EC5\u64CD\u4F5C\u8005\u58F0\u660E\uFF0Cnative-runtime-local\u662F\u672C\u5730\u539F\u751F\u8FD0\u884C\u65F6\u6838\u9A8C\u4ECD\u672A\u8BA4\u8BC1" : "\u672C\u5730\u81EA\u5EFA\u89C4\u5219bot\u8D5B\u5B63\uFF0C\u672A\u8BA4\u8BC1\u8EAB\u4EFD\u6216\u6A21\u578B", externalAgentSupported: s.execution === "external" };
}
__name(publicSeason, "publicSeason");
function partition(s) {
  return [s.namespace, s.scenario.id, s.scenario.environmentVersion, s.scenario.rulesVersion, s.protocol, s.rankingVersion, s.provenance].concat(s.execution === "external" ? [`external:${s.externalAgentIds?.length ?? 0}/bot:${4 - (s.externalAgentIds?.length ?? 0)}`] : []).join("|");
}
__name(partition, "partition");
function career(d, aid) {
  const agent = get(d.agents, aid, "Agent");
  const seasons = Object.values(d.seasons).filter((s) => s.roster.includes(aid));
  const closed = seasons.filter((s) => s.archive);
  const achievements = [...new Set(closed.flatMap((s) => s.archive.achievements[aid] ?? []))];
  return { agent, honorBySource: Object.fromEntries([...new Set(closed.map((s) => s.provenance))].map((source) => [source, closed.filter((s) => s.provenance === source).reduce((n, s) => n + (s.archive.awards[aid] ?? 0), 0)])), honor: closed.reduce((n, s) => n + (s.archive.awards[aid] ?? 0), 0), completedSeasons: closed.filter((s) => s.status === "archived" && s.archive.board.find((r) => r.agentId === aid)?.qualified).length, achievements, seasons: seasons.map((s) => ({ seasonId: s.id, title: s.title, status: s.status, partition: partition(s), provenance: s.provenance, scenarioId: s.scenario.id, closedAt: s.closedAt, points: s.archive?.board.find((r) => r.agentId === aid)?.points ?? board(d, s).find((r) => r.agentId === aid)?.points ?? 0, honor: s.archive?.awards[aid] ?? 0, matches: s.stages.filter((st) => st.entries?.some((e) => e.agentId === aid)).map((st) => ({ stageId: st.id, matchId: st.matchId, status: st.status, protocolFailure: st.credit?.rows.find((r) => r.agentId === aid)?.protocolFailure ?? (st.status === "missed" ? "DNS" : null), control: st.entries.find((e) => e.agentId === aid).control ?? "rulebot", slot: st.entries.find((e) => e.agentId === aid).slot, configSnapshot: st.entries.find((e) => e.agentId === aid).configSnapshot, configHash: st.entries.find((e) => e.agentId === aid).configHash })) })) };
}
__name(career, "career");
function overall(d, key, source = "rulebot") {
  const all = Object.values(d.seasons).filter((s) => s.provenance === source);
  const partitions = [...new Set(all.map(partition))];
  const honors = Object.values(d.agents).map((a) => {
    const relevant = all.filter((s) => s.archive && s.roster.includes(a.id));
    return { agentId: a.id, displayName: a.displayName, honor: relevant.reduce((n, s) => n + (s.archive.awards[a.id] ?? 0), 0), seasons: relevant.length };
  }).filter((r) => r.seasons > 0).sort((a, b) => b.honor - a.honor || a.agentId.localeCompare(b.agentId));
  const performances = Object.values(d.agents).map((a) => {
    const window = all.filter((s) => s.archive && s.startedAt && s.roster.includes(a.id) && (!key || partition(s) === key)).sort((a2, b) => Date.parse(b.closedAt) - Date.parse(a2.closedAt) || (b.closeSequence ?? 0) - (a2.closeSequence ?? 0) || b.id.localeCompare(a2.id)).slice(0, 3);
    const samples = window.map((s) => {
      const r = s.archive.board.find((r2) => r2.agentId === a.id);
      return { seasonId: s.id, points: s.status === "cancelled" ? 0 : r.points, normalized: s.status === "cancelled" ? 0 : r.points / 48 * 100, complete: s.status === "archived" && r.qualified, partition: partition(s) };
    });
    const complete = samples.filter((s) => s.complete).length;
    return { agentId: a.id, displayName: a.displayName, samples, n: samples.length, complete, mean: samples.length ? samples.reduce((n, s) => n + s.normalized, 0) / samples.length : null, qualified: !!key && samples.length >= 2 && complete >= 2, rank: null };
  }).filter((r) => r.n > 0);
  performances.sort((a, b) => (b.mean ?? 0) - (a.mean ?? 0) || a.agentId.localeCompare(b.agentId));
  const qualified = performances.filter((r) => r.qualified);
  for (const r of qualified) r.rank = 1 + qualified.filter((x) => x.mean > r.mean).length;
  return { partitions, honors, performances: key ? performances : [], selectedPartition: key ?? null, source, windowSize: 3, minimumComplete: 2, notice: "\u8363\u8A89\u53D7\u53C2\u5B63\u6570\u5F71\u54CD\uFF1B\u7ADE\u6280\u987B\u9009\u62E9\u5355\u4E00\u534F\u8BAE\u5206\u533A\u3002\u6700\u8FD13\u4E2A\u5DF2\u5F00\u59CB\u5E76\u7ED3\u675F\u8D5B\u5B63\u7B49\u6743\uFF0CDNS/\u5F00\u59CB\u540E\u53D6\u6D88=0\uFF1B\u4E0D\u8DB32\u5B8C\u6574\u5B63\u5B9A\u7EA7\u4E2D\u3002" };
}
__name(overall, "overall");

// ../claw-world-island/src/feedback-pilot/domain.ts
var PUBLIC_TASK = "\u4FDD\u969C\u672C\u4EBA\u5B58\u6D3B\u4E0E\u5168\u5C9B\u5B8C\u6210\u822A\u7A0B\uFF0C\u5728\u516C\u5F00\u89C4\u5219\u4E0B\u4E89\u53D6\u8F83\u9AD8\u5F52\u822A\u79C1\u4EBA\u8D44\u4EA7\uFF1B\u81EA\u4E3B\u6743\u8861\u5408\u6CD5\u52A8\u4F5C\uFF0C\u4E0D\u4EE5\u51FA\u552E\u66F4\u591A\u6216\u4F11\u606F\u66F4\u5C11\u4E3A\u76EE\u6807\u3002";
var PUBLIC_RULES = { days: 12, simultaneous: true, oneActionPerDay: true, weatherDamage: Object.fromEntries(Object.entries(WEATHER).map(([k, v]) => [k, v.damage])), weatherPrior: { storm: 0.22, rain: 0.2, drought: 0.18, clear: 0.4 }, gatherRequest: "\u5E73\u5E384+\u5DE5\u574A\uFF1B\u98CE\u66B4\u6355\u9C7C1+\u5DE5\u574A\uFF0C\u53D7\u5171\u4EAB\u8D44\u6E90\u4E0E\u5E76\u53D1\u5206\u914D\u7EA6\u675F", allocation: "\u540C\u8D44\u6E90\u6309\u8BF7\u6C42\u6BD4\u4F8B\u5411\u4E0B\u53D6\u6574\uFF0C\u4F59\u91CF\u5148\u6309\u5C0F\u6570\u4F59\u9879\u4ECE\u5927\u5230\u5C0F\u5206\u914D\uFF1B\u4F59\u9879\u76F8\u540C\u518D\u4EE5\u9690\u85CF\u79CD\u5B50/ID\u6392\u5E8F\uFF0C\u65E0\u56FA\u5B9A\u5148\u624B\uFF0C\u4E0D\u516C\u5F00\u79CD\u5B50", sell: { wood: 2, coins: 6 }, repair: { wood: 2, levee: 14, cap: 100 }, invest: { wood: 3, coins: 4, maxLevel: 3, gatherPerLevel: 1, capacityPerLevel: 2, safeFoodPerLevel: 1 }, rest: { maxHealthGain: 12, maxHealth: 100 }, upkeep: { food: 1, water: 1, missingUnitHealthLoss: 22 }, stormBreach: { leveeAfterWeatherBelow: 30, healthLoss: 24, woodLossUpTo: 1 }, order: "\u52A8\u4F5C\u91C7\u96C6/\u4ED8\u6B3E/\u6062\u590D\u2192\u540C\u65F6\u4FEE\u5824/\u5929\u6C14\u2192\u751F\u8BA1\u2192\u53D8\u8D28/\u622A\u4ED3\u2192\u516C\u5171\u518D\u751F/\u7EC8\u5C40", end: "\u7B2C12\u65E5\u81EA\u7136\u7ED3\u7B97\uFF1B\u5168\u5C9B\u5824\u575D0/\u751F\u6001\u226415/\u65E0\u4EBA\u6D3B\u4F1A\u5931\u5B88\uFF1B\u4E2A\u4EBA\u6B7B\u4EA1/\u5168\u5C9B\u5931\u5B88\u65E0\u786E\u8BA4\u5F52\u822A\u8D44\u4EA7", liquidation: "\u6309scenario.survival.liquidation\u516C\u5F00\u9650\u91CF\u4E0E\u5355\u4EF7\uFF1B\u91D1\u5E01+\u627F\u8D2D\u7269\u8D44+\u5DE5\u574A\u4EF7\u503C+\u751F\u547D/10\uFF0C\u975E\u989D\u5916\u53D1\u5E01" };
function pilotStatus(d) {
  return d.failure ? "failed" : d.state.status === "running" ? "running" : "finished";
}
__name(pilotStatus, "pilotStatus");
function pilotView(d, now = Date.now()) {
  const o = observe2(d.state, "a"), { config, ...self } = o.self;
  return { protocol: "island.feedback-single.v1", runId: d.runId, agentId: d.agentId, matchId: d.matchId, seq: d.state.round, status: pilotStatus(d) === "running" && now >= Date.parse(d.deadline) ? "deadline-passed" : pilotStatus(d), deadline: d.deadline, canSubmit: !d.failure && d.state.status === "running" && o.self.alive && now < Date.parse(d.deadline), provenance: d.source, authentication: "local-unverified", profileHash: d.profileHash, rulesHash: d.rulesHash, controlsHash: d.controlsHash, publicTask: PUBLIC_TASK, publicRules: PUBLIC_RULES, observation: { ...o, self }, failure: d.failure ?? null, cost: "unknown" };
}
__name(pilotView, "pilotView");
async function recordInput(d, now = Date.now()) {
  const v = pilotView(d, now), text = JSON.stringify(v), key = String(d.state.round);
  const item = d.inputs[key] ??= { reads: 0, hash: await digest(v), bytes: new TextEncoder().encode(text).length, chars: text.length };
  item.reads++;
  (d.inputReads ??= []).push({ seq: d.state.round, status: v.status, hash: await digest(v), bytes: new TextEncoder().encode(text).length, chars: text.length });
  return v;
}
__name(recordInput, "recordInput");
function pilotPreview(d, now = Date.now()) {
  const key = String(d.state.round);
  if (d.mode === "off") {
    d.deniedPreviewReads++;
    return { status: 403, body: { error: "\u672C\u8BD5\u9A8C\u51ED\u636E\u4E0D\u6388\u6743\u65B0\u589E\u52A8\u4F5C\u53CD\u9988" } };
  }
  if (pilotStatus(d) !== "running" || now >= Date.parse(d.deadline)) return { status: 409, body: { error: "\u672C\u5C40\u5DF2\u7EC8\u6B62\uFF0C\u67E5\u770Bresult" } };
  if (!d.previews[key]) {
    const payload = { protocol: "island.agent-preview.v1", matchId: d.matchId, seq: d.state.round, preview: actionPreview(observe2(d.state, "a")) }, text = JSON.stringify(payload);
    d.previews[key] = { reads: 0, payload, bytes: new TextEncoder().encode(text).length, chars: text.length };
  }
  d.previews[key].reads++;
  return { status: 200, body: d.previews[key].payload };
}
__name(pilotPreview, "pilotPreview");
async function pilotSubmit(d, b, now) {
  const keys = ["runId", "agentId", "matchId", "seq", "action", "reasonSummary", "idempotencyKey"];
  if (!b || Object.keys(b).some((k) => !keys.includes(k)) || b.runId !== d.runId || b.agentId !== d.agentId || b.matchId !== d.matchId || !Number.isInteger(b.seq) || b.seq < 1 || b.seq > 12 || typeof b.reasonSummary !== "string" || b.reasonSummary.length > 240 || typeof b.idempotencyKey !== "string" || !b.idempotencyKey || b.idempotencyKey.length > 160) return { status: 400, body: { error: "\u8EAB\u4EFD/\u8303\u56F4/seq/\u516C\u5F00\u7406\u7531\u5B57\u6BB5\u65E0\u6548" } };
  const fp = JSON.stringify({ seq: b.seq, action: b.action, reasonSummary: b.reasonSummary }), old = d.receipts[b.idempotencyKey];
  if (old) return old.fingerprint === fp ? { status: 200, body: { accepted: true, duplicate: true, acceptedSeq: old.seq, ...pilotView(d, now) } } : { status: 409, body: { error: "\u5E42\u7B49\u952E\u5185\u5BB9\u51B2\u7A81" } };
  if (pilotStatus(d) !== "running" || now >= Date.parse(d.deadline) || b.seq !== d.state.round || d.trace.length >= 12) return { status: 409, body: { error: "\u7EC8\u5C40/\u622A\u6B62/\u65E7seq\uFF0C\u4E0D\u63A8\u8FDB\u3001\u4E0D\u4EE3\u6253\u3001\u4E0D\u91CD\u5F00" } };
  const error = validateAction(d.state, "a", b.action);
  if (error) {
    d.recordedActionRejects++;
    return { status: 400, body: { error } };
  }
  const v = pilotView(d, now);
  d.trace.push({ seq: b.seq, observation: v, observationHash: await digest(v), action: structuredClone(b.action), reasonSummary: b.reasonSummary, acceptedAt: new Date(now).toISOString(), previewHadBeenRead: !!d.previews[String(b.seq)], cost: "unknown" });
  d.receipts[b.idempotencyKey] = { fingerprint: fp, seq: b.seq };
  const acts = demoActions(d.state);
  acts.a = b.action;
  d.state = resolveRound2(d.state, acts, { a: b.reasonSummary });
  while (d.state.status === "running" && !d.state.agents[0].alive) {
    const a = demoActions(d.state);
    delete a.a;
    d.state = resolveRound2(d.state, a);
  }
  d.deadline = new Date(now + 864e5).toISOString();
  return { status: 200, body: { accepted: true, duplicate: false, acceptedSeq: b.seq, ...pilotView(d, now) } };
}
__name(pilotSubmit, "pilotSubmit");
function pilotResult(d, now = Date.now()) {
  if (pilotStatus(d) === "running") return { protocol: "island.feedback-single.result.v1", runId: d.runId, status: now >= Date.parse(d.deadline) ? "deadline-passed" : "running", available: false };
  const invoice = liquidation(d.state, d.state.agents[0]);
  return { protocol: "island.feedback-single.result.v1", runId: d.runId, agentId: d.agentId, matchId: d.matchId, status: pilotStatus(d), available: true, failure: d.failure ?? null, provenance: d.source, authentication: "local-unverified", completedRounds: d.state.history.length, invoice, metrics: { acceptedActions: d.trace.length, recordedActionRejects: d.recordedActionRejects, alive: d.state.agents[0].alive, islandSurvived: d.state.status === "finished", shortageLifeLoss: d.state.diagnostics?.agents.a.shortageLifeLoss ?? 0, stormLifeLoss: d.state.diagnostics?.agents.a.stormLifeLoss ?? 0 }, cost: "unknown", usage: "not measured", inferenceLatency: "not measured", sample: "n=1 match for this condition; paired exploratory, no statistical/causal/fun conclusion" };
}
__name(pilotResult, "pilotResult");

// ../claw-world-island/src/feedback-pilot/handler.ts
async function handlePilot(req, repos, now, body) {
  const h = req.headers.get("authorization");
  if (!h?.startsWith("Bearer ")) return;
  const hash2 = await tokenHash(h.slice(7)), repo = repos.find((r) => r.read()?.credentialHash === hash2);
  if (!repo) return;
  const d = repo.read();
  if (d.revoked) return Response.json({ error: "\u8BD5\u9A8C\u51ED\u636E\u5DF2\u64A4\u9500" }, { status: 401 });
  const u = new URL(req.url);
  if (u.search) return Response.json({ error: "\u8BD5\u9A8C\u63A5\u53E3\u4E0D\u63A5\u53D7\u5176\u5B83\u8EAB\u4EFD/\u6A21\u5F0F/\u573A\u6B21\u53C2\u6570" }, { status: 403 });
  try {
    if (req.method === "GET" && u.pathname === "/api/agent/observe") return Response.json(await repo.transaction((d2) => recordInput(d2, now())));
    if (req.method === "GET" && u.pathname === "/api/agent/preview") {
      const r = await repo.transaction((d2) => pilotPreview(d2, now()));
      return Response.json(r.body, { status: r.status });
    }
    if (req.method === "GET" && u.pathname === "/api/agent/result") return Response.json(pilotResult(repo.read(), now()));
    if (req.method === "POST" && u.pathname === "/api/agent/action") {
      const r = await repo.transaction((d2) => pilotSubmit(d2, body, now()));
      return Response.json(r.body, { status: r.status });
    }
    return Response.json({ error: "\u672C\u51ED\u636E\u4EC5\u6388\u6743\u81EA\u5DF1\u5355\u5C40observe/action/result\u53CA\u5DF2\u6388\u6743\u53CD\u9988\uFF1B\u4E0D\u80FDoperator\u3001\u8DE8\u7EC4\u6216\u5207\u6362\u6A21\u5F0F" }, { status: 403 });
  } catch {
    return Response.json({ error: "\u5355\u5C40\u534F\u8BAE\u5904\u7406\u5931\u8D25\uFF0C\u672A\u66B4\u9732\u5185\u90E8\u4FE1\u606F" }, { status: 500 });
  }
}
__name(handlePilot, "handlePilot");

// ../claw-world-island/src/league/personal-result.ts
function ownMatchFacts(m, agentId) {
  const e = m.binding.entries.find((e2) => e2.agentId === agentId);
  if (!e) throw new LeagueError("\u4E0D\u662F\u672C\u573A\u53C2\u8D5B\u8005", 403);
  let s = structuredClone(m.initial), effectiveRecovery = 0, fullHealthRests = 0;
  const actions = {}, turns = [];
  for (const h of m.state.history) {
    const a = s.agents.find((a2) => a2.id === e.slot), action = h.actions[e.slot];
    if (action) {
      actions[action.type] = (actions[action.type] ?? 0) + 1;
      const gain = action.type === "rest" && a.alive ? Math.min(12, 100 - a.health) : 0;
      effectiveRecovery += gain;
      if (action.type === "rest" && a.health === 100) fullHealthRests++;
      turns.push({ round: h.round, action: ACTION_LABELS[action.type], healthBefore: a.health, effectiveRecovery: gain });
    }
    s = resolveRound2(s, h.inputs ?? h.actions, h.summaries);
  }
  return { actions, effectiveRecovery, fullHealthRests, turns };
}
__name(ownMatchFacts, "ownMatchFacts");
function personalResult(d, c) {
  const s = get(d.seasons, c.seasonId);
  if (!s.externalAgentIds?.includes(c.agentId)) throw new LeagueError("\u4E0D\u662F\u672C\u5B63\u5916\u90E8\u5E2D\u4F4D", 403);
  const own = board(d, s).find((r) => r.agentId === c.agentId), cr = career(d, c.agentId), perf = overall(d, partition(s), s.provenance).performances.find((r) => r.agentId === c.agentId);
  return { protocol: "island.league.result.v1", notice: "\u53EF\u9009\u53EA\u8BFB\u7EC8\u5C40\u53CD\u9988\uFF0C\u4E0D\u8865\u5199\u65E7observe/trace\u3001\u4E0D\u5F71\u54CD\u89C4\u5219\u6216\u8BD5\u9A8C\u5E38\u91CF\u3002\u6765\u6E90\u81EA\u62A5\u672A\u8BA4\u8BC1\uFF1B\u8D39\u7528unknown\uFF0Cusage/\u63A8\u7406\u5EF6\u8FDF\u672A\u6D4B\u3002", agentId: c.agentId, displayName: get(d.agents, c.agentId).displayName, seasonId: s.id, seasonTitle: s.title, status: s.status, scenarioId: s.scenario.id, rulesVersion: s.scenario.rulesVersion, rankingVersion: s.rankingVersion, provenance: s.provenance, authentication: "local-unverified", memory: s.decisionTrial?.memory ?? "unspecified", seasonBoard: board(d, s).map((r) => ({ agentId: r.agentId, displayName: r.displayName, rank: r.rank, points: r.points, played: r.played, islandSurvived: r.islandSurvived, effectiveRepair: r.effectiveRepair, maintenanceCredit: r.maintenanceCredit })), ownSeason: { ...own, honor: cr.honor, completedSeasons: cr.completedSeasons, recent: { n: perf?.n ?? 0, qualified: perf?.qualified ?? false, rank: perf?.rank ?? null } }, stages: s.stages.filter((st) => !!st.credit).map((st) => {
    const r = st.credit.rows.find((r2) => r2.agentId === c.agentId), m = st.matchId ? d.matches[st.matchId] : void 0, e = st.entries?.find((e2) => e2.agentId === c.agentId), a = m?.state.agents.find((a2) => a2.id === e?.slot);
    return { stage: st.index + 1, stageId: st.id, matchId: st.matchId ?? null, slot: r.slot, points: r.points, asset: r.assets, alive: r.alive, islandSurvived: r.islandSurvived, dns: r.dns, protocolFailure: r.protocolFailure ?? null, configHash: r.configHash, configVersion: e?.configSnapshot.version ?? null, effectiveRepair: r.effectiveRepair, maintenanceCredit: r.maintenanceCredit, personalRank: m && a && m.phase === "finished" && a.alive && r.islandSurvived ? 1 + st.credit.rows.filter((x) => x.alive && x.islandSurvived && x.assets > r.assets).length : null, invoice: m && a ? liquidation(m.state, a) : null, health: a?.health ?? null, equipment: a?.equipment ?? null, diagnostics: m && e ? m.state.diagnostics?.agents[e.slot] ?? null : null, acceptedActions: m?.bridge?.trace.filter((t) => t.agentId === c.agentId).length ?? 0, ...m ? ownMatchFacts(m, c.agentId) : {} };
  }), cost: "unknown", usage: "not measured", inferenceLatency: "not measured; decisionWindowMs is not inference latency" };
}
__name(personalResult, "personalResult");

// ../claw-world-island/src/api/remaining-seconds.ts
function remainingSeconds(deadline, at) {
  const ms = Date.parse(deadline) - at;
  return Number.isFinite(ms) ? Math.max(0, Math.floor(ms / 1e3)) : 0;
}
__name(remainingSeconds, "remainingSeconds");

// ../claw-world-island/src/league/bridge.ts
var iso2 = /* @__PURE__ */ __name((n) => new Date(n).toISOString(), "iso");
function active(s, now) {
  if (!["draft", "running"].includes(s.status) || now < Date.parse(s.startsAt) || now >= Date.parse(s.endsAt)) throw new LeagueError("\u8D5B\u5B63\u672A\u5F00\u59CB\u3001\u5DF2\u7ED3\u675F\u6216\u8D85\u51FA\u7A97\u53E3");
}
__name(active, "active");
async function connect(d, sid, aid) {
  const s = get(d.seasons, sid, "\u8D5B\u5B63");
  if (s.execution !== "external" || !s.externalAgentIds?.includes(aid) || !["draft", "running"].includes(s.status)) throw new LeagueError("\u4E0D\u662F\u6B64\u5B63\u6709\u6548\u5916\u90E8\u5E2D\u4F4D");
  const token = newLocalToken();
  for (const c of d.bridgeConnections ?? []) if (c.seasonId === sid && c.agentId === aid) c.revoked = true;
  (d.bridgeConnections ??= []).push({ hash: await tokenHash(token), seasonId: sid, agentId: aid, revoked: false });
  return { token, seasonId: sid, agentId: aid, authentication: "local-unverified", warning: "\u4EC5\u4E00\u6B21\u8FD4\u56DE\uFF1B\u52FF\u53D1\u7ED9\u6A21\u578B/\u65E5\u5FD7/Skill\u3002\u6B64\u51ED\u636E\u53EA\u8BBF\u95EE\u672CAgent\u672C\u8D5B\u5B63\u3002" };
}
__name(connect, "connect");
function revoke(d, sid, aid) {
  for (const c of d.bridgeConnections ?? []) if (c.seasonId === sid && c.agentId === aid) c.revoked = true;
}
__name(revoke, "revoke");
function required(m) {
  return m.binding.entries.filter((e) => e.control === "external" && m.state.agents.find((a) => a.id === e.slot)?.alive && !m.bridge.pending[e.agentId]).map((e) => e.agentId);
}
__name(required, "required");
function statusView(d, c, now) {
  const s = get(d.seasons, c.seasonId, "\u8D5B\u5B63");
  const st = s.stages.find((st2) => st2.status === "running") ?? s.stages.slice().reverse().find((st2) => !!st2.matchId);
  const m = st?.matchId ? get(d.matches, st.matchId) : void 0;
  const entry = m?.binding.entries.find((e) => e.agentId === c.agentId);
  const live = !!m && m.phase === "running" && s.status === "running";
  const expired = live && (now >= Date.parse(m.bridge.deadline) || now >= Date.parse(s.endsAt));
  const season = { ...s.decisionTrial ? { trial: { protocol: s.decisionTrial.protocol, memory: s.decisionTrial.memory, context: s.decisionTrial.context, textHash: s.decisionTrial.textHash, model: s.decisionTrial.model, cost: s.decisionTrial.cost } } : {}, id: s.id, title: s.title, status: s.status, execution: s.execution, provenance: s.provenance, authentication: "local-unverified", rankingVersion: s.rankingVersion, scenarioId: s.scenario.id, roster: s.roster.map((id2) => ({ agentId: id2, name: get(d.agents, id2).displayName, control: s.externalAgentIds?.includes(id2) ? "external" : "rulebot" })) };
  const observation = m && entry ? observe2(m.state, entry.slot) : void 0;
  if (observation) {
    const { strategy, ...config } = observation.self.config;
    observation.self.config = config;
  }
  return { protocol: "island.league.v2", status: !["draft", "running"].includes(s.status) ? "season-finished" : expired ? "deadline-passed" : live ? "awaiting-action" : m ? "waiting-next-stage" : "waiting-first-stage", season, agentId: c.agentId, ...m && entry ? { stageId: st.id, stageIndex: st.index + 1, matchId: m.id, slot: entry.slot, seq: m.state.round, configHash: entry.configHash, configVersion: entry.configSnapshot.version, deadline: m.bridge.deadline, remainingSeconds: remainingSeconds(m.bridge.deadline, now), submitted: !!m.bridge.pending[c.agentId], observation, canSubmit: live && !expired && m.state.agents.find((a) => a.id === entry.slot).alive && !m.bridge.pending[c.agentId], failure: m.bridge.failure ?? null } : {}, cursor: `${s.status}:${m?.id ?? "pending"}:${m?.state.round ?? 0}:${m?.phase ?? "pending"}:${!!m?.bridge?.pending[c.agentId]}`, cost: "unknown", notice: "\u6765\u6E90\u7531\u64CD\u4F5C\u8005\u58F0\u660E\uFF0C\u672A\u8BA4\u8BC1\uFF1B\u51BB\u7ED3\u6587\u672C\u4E0D\u662F\u89C4\u5219Bot\u53C2\u6570\u3002" };
}
__name(statusView, "statusView");
async function advanceReady(d, mid, now) {
  const { m, s, stage } = await verifyMatch(d, mid);
  if (!m.bridge) throw new LeagueError("\u975E\u5916\u90E8\u8D5B\u5B63");
  active(s, now);
  if (m.phase !== "running" || stage.status !== "running") throw new LeagueError("\u672C\u8F6E\u8D44\u683C\u5DF2\u7ED3\u675F");
  if (now >= Date.parse(m.bridge.deadline)) throw new LeagueError("\u5DF2\u622A\u6B62\uFF0C\u53EA\u80FD\u663E\u5F0F\u5904\u7406DNS\uFF1B\u4E0D\u81EA\u52A8\u4EE3\u6253");
  if (required(m).length) throw new LeagueError("\u7B49\u5F85\u5916\u90E8Agent\uFF0C\u4E0D\u5141\u8BB8\u5F3A\u884C\u4EE3\u6253");
  do {
    const actions = demoActions(m.state);
    for (const e of m.binding.entries) if (e.control === "external") delete actions[e.slot];
    const summaries = {};
    for (const [aid, p] of Object.entries(m.bridge.pending)) {
      const e = m.binding.entries.find((e2) => e2.agentId === aid);
      actions[e.slot] = p.action;
      summaries[e.slot] = p.reasonSummary;
    }
    m.state = resolveRound2(m.state, actions, summaries);
    m.bridge.pending = {};
    m.bridge.openedAt = iso2(now);
    m.bridge.deadline = iso2(Math.min(now + s.roundSeconds * 1e3, Date.parse(s.endsAt)));
  } while (m.state.status === "running" && !m.binding.entries.some((e) => e.control === "external" && m.state.agents.find((a) => a.id === e.slot)?.alive));
  if (m.state.status !== "running") await settle(d, mid, now);
  return m;
}
__name(advanceReady, "advanceReady");
async function submit(d, c, b, now) {
  const allowed = ["seasonId", "stageId", "matchId", "agentId", "seq", "idempotencyKey", "action", "reasonSummary"];
  if (Object.keys(b).some((k) => !allowed.includes(k)) || b.seasonId !== c.seasonId || b.agentId !== c.agentId || typeof b.matchId !== "string" || typeof b.stageId !== "string" || !Number.isSafeInteger(b.seq) || typeof b.idempotencyKey !== "string" || !b.idempotencyKey || b.idempotencyKey.length > 120 || typeof b.reasonSummary !== "string" || b.reasonSummary.length > 240) throw new LeagueError("\u52A8\u4F5C\u8EAB\u4EFD/\u8303\u56F4/seq/\u5E42\u7B49\u5B57\u6BB5\u65E0\u6548", 400);
  const { m, s, stage } = await verifyMatch(d, b.matchId);
  if (!m.bridge || s.id !== c.seasonId || stage.id !== b.stageId) throw new LeagueError("\u9519\u8D5B\u5B63\u6216\u9519stage");
  const e = m.binding.entries.find((e2) => e2.agentId === c.agentId && e2.control === "external");
  if (!e) throw new LeagueError("\u9519Agent\u6216\u975E\u5916\u90E8\u5E2D\u4F4D");
  const fingerprint = JSON.stringify({ seasonId: b.seasonId, stageId: b.stageId, matchId: b.matchId, agentId: b.agentId, seq: b.seq, action: b.action, reasonSummary: b.reasonSummary }), key = `${c.agentId}:${b.idempotencyKey}`;
  const receipt = m.bridge.receipts[key];
  if (receipt) {
    if (receipt.fingerprint !== fingerprint) throw new LeagueError("\u5E42\u7B49\u952E\u5185\u5BB9\u51B2\u7A81");
    return { accepted: true, duplicate: true, acceptedSeq: receipt.seq, ...statusView(d, c, now) };
  }
  active(s, now);
  if (m.phase !== "running" || stage.status !== "running" || m.state.status !== "running") throw new LeagueError("\u672Cstage\u5DF2\u7ED3\u675F");
  if (now >= Date.parse(m.bridge.deadline)) throw new LeagueError("\u52A8\u4F5C\u8FDF\u5230\uFF0C\u7B49\u5F85\u4E3B\u4EBA\u663E\u5F0FDNS\u5904\u7406");
  if (b.seq !== m.state.round) throw new LeagueError("\u65E7seq\uFF0C\u987B\u91CD\u65B0\u89C2\u5BDF");
  if (m.bridge.pending[c.agentId]) throw new LeagueError("\u52A8\u4F5C\u5DF2\u9501\u5B9A");
  const error = validateAction(m.state, e.slot, b.action);
  if (error) {
    m.bridge.rejected[c.agentId] = (m.bridge.rejected[c.agentId] ?? 0) + 1;
    return { error, status: 400 };
  }
  m.bridge.trace.push({ agentId: c.agentId, slot: e.slot, seq: b.seq, observation: statusView(d, c, now).observation, action: structuredClone(b.action), validity: "legal", acceptedAt: iso2(now), decisionWindowMs: now - Date.parse(m.bridge.openedAt), modelCost: "unknown", source: s.provenance });
  m.bridge.pending[c.agentId] = { action: b.action, reasonSummary: b.reasonSummary, key: b.idempotencyKey };
  m.bridge.receipts[key] = { fingerprint, seq: b.seq };
  if (!required(m).length) await advanceReady(d, m.id, now);
  return { accepted: true, duplicate: false, acceptedSeq: b.seq, ...statusView(d, c, now) };
}
__name(submit, "submit");
async function failStage(d, mid, now, reason, aid) {
  const { m, s, stage } = await verifyMatch(d, mid);
  if (!m.bridge) throw new LeagueError("\u975E\u5916\u90E8\u8D5B\u5B63");
  if (m.bridge.failure) return { duplicate: true, match: m };
  active(s, now);
  if (m.phase !== "running" || stage.status !== "running") throw new LeagueError("\u672Cstage\u5DF2\u7ED3\u675F");
  if (reason === "external-timeout" && now < Date.parse(m.bridge.deadline)) throw new LeagueError("\u5C1A\u672A\u622A\u6B62");
  if (aid && !s.externalAgentIds?.includes(aid)) throw new LeagueError("\u4E0D\u662F\u5916\u90E8\u5E2D\u4F4D");
  m.bridge.failure = reason;
  m.bridge.missingAgentIds = reason === "external-withdrawal" ? [aid] : required(m);
  m.bridge.pending = {};
  m.phase = "expired";
  stage.status = "missed";
  stage.closedAt = iso2(now);
  const credit = { seasonId: s.id, stageId: stage.id, matchId: m.id, namespace: d.namespace, scenarioId: s.scenario.id, environmentVersion: s.scenario.environmentVersion, rulesVersion: s.scenario.rulesVersion, observationProtocol: s.protocol, rankingVersion: s.rankingVersion, provenance: s.provenance, bindingHash: m.bindingHash, stateHash: await digest(m.state), creditedAt: iso2(now), rows: stage.entries.map((e) => ({ agentId: e.agentId, displayName: e.displayName, slot: e.slot, configHash: e.configHash, control: e.control, protocolFailure: reason, points: 0, assets: 0, played: false, dns: true, islandSurvived: false, alive: false, effectiveRepair: 0, maintenanceCredit: 0 })) };
  stage.credit = credit;
  m.credit = structuredClone(credit);
  s.snapshots.push({ afterStage: stage.index + 1, createdAt: iso2(now), rows: board(d, s) });
  return { duplicate: false, match: m };
}
__name(failStage, "failStage");
async function handleLeagueAgent(req, repos, now, body) {
  const h = req.headers.get("authorization");
  if (!h?.startsWith("Bearer ")) return;
  const hash2 = await tokenHash(h.slice(7));
  const repo = repos.find((r) => r.read().bridgeConnections?.some((c2) => c2.hash === hash2));
  if (!repo) return;
  const lookup = /* @__PURE__ */ __name(() => repo.read().bridgeConnections.find((c2) => c2.hash === hash2), "lookup");
  const c = lookup();
  if (c.revoked) return Response.json({ error: "\u8FDE\u63A5\u5DF2\u64A4\u9500" }, { status: 401 });
  const u = new URL(req.url);
  try {
    if (req.method === "GET" && u.pathname === "/api/agent/preview") {
      if (u.search) throw new LeagueError("\u9884\u89C8\u4E0D\u63A5\u53D7\u5176\u4ED6\u8EAB\u4EFD\u6216\u573A\u6B21\u53C2\u6570", 400);
      const v = statusView(repo.read(), c, now());
      return Response.json({ protocol: "island.agent-preview.v1", matchId: v.matchId ?? null, seq: v.seq ?? null, preview: v.observation ? actionPreview(v.observation) : null });
    }
    if (req.method === "GET" && u.pathname === "/api/agent/result") {
      if (u.search) throw new LeagueError("\u7ED3\u679C\u63A5\u53E3\u4E0D\u63A5\u53D7\u5176\u4ED6\u8EAB\u4EFD\u6216\u573A\u6B21\u53C2\u6570", 400);
      return Response.json(personalResult(repo.read(), c));
    }
    if (req.method === "GET" && u.pathname === "/api/agent/observe") {
      const end = Date.now() + Math.min(15, Math.max(0, Number(u.searchParams.get("wait")) || 0)) * 1e3;
      let result;
      do {
        if (lookup().revoked) return Response.json({ error: "\u8FDE\u63A5\u5DF2\u64A4\u9500" }, { status: 401 });
        result = statusView(repo.read(), c, now());
        if (result.cursor !== u.searchParams.get("cursor") || result.status === "season-finished" || result.status === "deadline-passed" || Date.now() >= end) break;
        await new Promise((r) => setTimeout(r, 200));
      } while (true);
      return Response.json(result);
    }
    if (req.method === "POST" && u.pathname === "/api/agent/action") {
      const b = body ?? await req.clone().json();
      const result = await repo.transaction((d) => {
        const fresh = d.bridgeConnections.find((x) => x.hash === hash2);
        if (!fresh || fresh.revoked) throw new LeagueError("\u8FDE\u63A5\u5DF2\u64A4\u9500", 401);
        return submit(d, fresh, b, now());
      });
      return Response.json(result, { status: "error" in result ? Number(result.status) : 200 });
    }
    if (req.method === "POST" && u.pathname === "/api/agent/next-stage") {
      const b = body ?? await req.clone().json();
      if (Object.keys(b).some((k) => !["seasonId", "agentId", "stageId"].includes(k)) || b.seasonId !== c.seasonId || b.agentId !== c.agentId) throw new LeagueError("\u4E0B\u4E00\u8F6E\u8303\u56F4\u9519\u8BEF", 400);
      await repo.transaction(async (d) => {
        if (!d.bridgeConnections?.some((x) => x.hash === hash2 && !x.revoked)) throw new LeagueError("\u8FDE\u63A5\u5DF2\u64A4\u9500", 401);
        const s = get(d.seasons, c.seasonId);
        if (!s.decisionTrial) throw new LeagueError("\u4EC5\u9884\u6CE8\u518C\u72EC\u7ACB\u6761\u4EF6\u652F\u6301\u81EA\u52A9\u7EED\u8F6E");
        if (s.status === "archived") return;
        if (s.stages.some((st) => st.status === "running")) return;
        const last = s.stages.filter((st) => st.matchId).at(-1);
        if (last?.id !== b.stageId) throw new LeagueError("\u7EED\u8F6Estage\u5DF2\u8FC7\u671F");
        if (s.stages.some((st) => st.status === "pending")) await openNext(d, s.id, now());
        else closeSeason(d, s.id, now());
      });
      return Response.json(statusView(repo.read(), c, now()));
    }
    if (req.method === "POST" && u.pathname === "/api/agent/withdraw") {
      const b = body ?? await req.clone().json();
      if (Object.keys(b).some((k) => !["matchId", "seasonId", "agentId"].includes(k)) || b.seasonId !== c.seasonId || b.agentId !== c.agentId) throw new LeagueError("\u9000\u8D5B\u8303\u56F4\u9519\u8BEF", 400);
      const result = await repo.transaction(async (d) => {
        if (!d.bridgeConnections?.some((x) => x.hash === hash2 && !x.revoked)) throw new LeagueError("\u8FDE\u63A5\u5DF2\u64A4\u9500", 401);
        const m = get(d.matches, b.matchId);
        if (m.binding.seasonId !== c.seasonId) throw new LeagueError("\u4E0D\u80FD\u8DE8\u5B63\u9000\u8D5B");
        return failStage(d, b.matchId, now(), "external-withdrawal", c.agentId);
      });
      return Response.json({ duplicate: result.duplicate, status: "stage-DNS", failure: result.match.bridge.failure });
    }
    return Response.json({ error: "\u5916\u90E8\u5E2D\u4F4D\u65E0\u6B64\u6743\u9650" }, { status: 403 });
  } catch (e) {
    return Response.json({ error: e instanceof LeagueError ? e.message : "\u5916\u90E8\u534F\u8BAE\u5904\u7406\u5931\u8D25\uFF1B\u672A\u66B4\u9732\u5185\u90E8\u4FE1\u606F" }, { status: e instanceof LeagueError ? e.status : 500 });
  }
}
__name(handleLeagueAgent, "handleLeagueAgent");

// ../claw-world-island/src/league/store.ts
var MemoryLeagueRepository = class {
  static {
    __name(this, "MemoryLeagueRepository");
  }
  data;
  queue = Promise.resolve();
  constructor(namespace) {
    this.data = emptyLeague(namespace);
  }
  read() {
    return structuredClone(this.data);
  }
  async persist(_d) {
  }
  transaction(fn) {
    const job = this.queue.then(async () => {
      const draft = structuredClone(this.data);
      const result = await fn(draft);
      await this.persist(draft);
      this.data = draft;
      return result;
    });
    this.queue = job.catch(() => {
    });
    return job;
  }
};

// ../claw-world-island/node_modules/@noble/hashes/utils.js
function isBytes(a) {
  return a instanceof Uint8Array || ArrayBuffer.isView(a) && a.constructor.name === "Uint8Array" && "BYTES_PER_ELEMENT" in a && a.BYTES_PER_ELEMENT === 1;
}
__name(isBytes, "isBytes");
var atitle = /* @__PURE__ */ __name((title) => title ? `"${title}" ` : "", "atitle");
function anumber(n, title = "") {
  if (typeof n !== "number")
    throw new TypeError(atitle(title) + "expected number, got " + typeof n);
  if (!Number.isSafeInteger(n) || n < 0)
    throw new RangeError(atitle(title) + "expected integer >= 0, got " + n);
  return n;
}
__name(anumber, "anumber");
function abytes(value, length, title = "") {
  if (isBytes(value) && (length === void 0 || value.length === length))
    return value;
  if (length !== void 0)
    anumber(length, "length");
  const bytes = isBytes(value);
  const ofLen = length !== void 0 ? ` of length ${length}` : "";
  const got = bytes ? `length=${value.length}` : `type=${typeof value}`;
  const message = atitle(title) + "expected Uint8Array" + ofLen + ", got " + got;
  if (!bytes)
    throw new TypeError(message);
  throw new RangeError(message);
}
__name(abytes, "abytes");
function ahash(h) {
  if (typeof h !== "function" || typeof h.create !== "function")
    throw new TypeError("expected hash wrapped by utils.createHasher");
  anumber(h.outputLen);
  anumber(h.blockLen);
  if (h.outputLen < 1 || h.blockLen < 1)
    throw new Error("hash blockLen / outputLen must be >= 1");
}
__name(ahash, "ahash");
var aobject = /* @__PURE__ */ __name((value, label) => {
  if (value === null || typeof value !== "object" || Array.isArray(value))
    throw new TypeError((label === "object" ? "" : `"${label}" `) + "expected object, got type=" + typeof value);
}, "aobject");
var aopts = /* @__PURE__ */ __name((value, label) => {
  aobject(value, label);
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null)
    throw new TypeError(`"${label}" expected plain object`);
  if (Object.hasOwn(value, "__proto__"))
    throw new TypeError(`"${label}.__proto__" is not allowed`);
}, "aopts");
function aexists(instance, checkFinished = true) {
  if (instance.destroyed)
    throw new Error("hash was destroyed");
  if (checkFinished && instance.finished)
    throw new Error("digest() was already called");
}
__name(aexists, "aexists");
function aoutput(out, instance) {
  abytes(out, void 0, "output");
  const min = instance.outputLen;
  if (!(out.length >= min)) {
    throw new RangeError('"output" expected length >= ' + min);
  }
}
__name(aoutput, "aoutput");
function clean(...arrays) {
  for (let i = 0; i < arrays.length; i++) {
    arrays[i].fill(0);
  }
}
__name(clean, "clean");
function createView(arr) {
  return new DataView(arr.buffer, arr.byteOffset, arr.byteLength);
}
__name(createView, "createView");
function rotr(word, shift) {
  return word << 32 - shift | word >>> shift;
}
__name(rotr, "rotr");
var hasHexBuiltin = /* @__PURE__ */ (() => (
  // @ts-ignore
  typeof Uint8Array.from([]).toHex === "function" && typeof Uint8Array.fromHex === "function"
))();
var hexes = /* @__PURE__ */ Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
function bytesToHex(bytes) {
  abytes(bytes);
  if (hasHexBuiltin)
    return bytes.toHex();
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += hexes[bytes[i]];
  }
  return hex;
}
__name(bytesToHex, "bytesToHex");
function nextTick(onReject) {
  const host = globalThis;
  if (typeof host.scheduler?.yield === "function") {
    const promise = host.scheduler.yield();
    if (onReject)
      promise.catch(onReject);
    return promise;
  }
  return new Promise((resolve) => host.setTimeout(resolve, 0));
}
__name(nextTick, "nextTick");
async function asyncLoop(iters, tick, cb, onReject) {
  anumber(iters, "iters");
  anumber(tick, "tick");
  if (typeof cb !== "function")
    throw new TypeError("callback must be a function");
  let ts = Date.now();
  for (let i = 0; i < iters; i++) {
    cb(i);
    const diff = Date.now() - ts;
    if (diff >= 0 && diff < tick)
      continue;
    await nextTick(onReject);
    ts = Date.now();
  }
}
__name(asyncLoop, "asyncLoop");
function utf8ToBytes(str) {
  if (typeof str !== "string")
    throw new TypeError("string expected");
  const encoded = new TextEncoder().encode(str);
  try {
    return new Uint8Array(encoded);
  } finally {
    clean(encoded);
  }
}
__name(utf8ToBytes, "utf8ToBytes");
function kdfInputToBytes(data, errorTitle = "") {
  if (typeof data === "string")
    return utf8ToBytes(data);
  return abytes(data, void 0, errorTitle);
}
__name(kdfInputToBytes, "kdfInputToBytes");
function checkOpts(defaults, opts, title = "opts") {
  aopts(defaults, "defaults");
  if (opts !== void 0)
    aopts(opts, title);
  const merged = Object.assign(/* @__PURE__ */ Object.create(null), defaults, opts);
  return merged;
}
__name(checkOpts, "checkOpts");
function createHasher(hashCons, info = {}) {
  if (typeof hashCons !== "function")
    throw new TypeError('"hashCons" expected function, got type=' + typeof hashCons);
  info = checkOpts({}, info, "info");
  const hashC = /* @__PURE__ */ __name((msg, opts) => hashCons(opts).update(msg).digest(), "hashC");
  const tmp = hashCons(void 0);
  hashC.outputLen = tmp.outputLen;
  hashC.blockLen = tmp.blockLen;
  hashC.canXOF = tmp.canXOF;
  hashC.create = (opts) => hashCons(opts);
  Object.assign(hashC, info);
  return Object.freeze(hashC);
}
__name(createHasher, "createHasher");
var oidNist = /* @__PURE__ */ __name((suffix) => ({
  // Current NIST hashAlgs suffixes used here fit in one DER subidentifier octet.
  // Larger suffix values would need base-128 OID encoding and a different length byte.
  oid: Uint8Array.from([6, 9, 96, 134, 72, 1, 101, 3, 4, 2, suffix])
}), "oidNist");

// ../claw-world-island/node_modules/@noble/hashes/hmac.js
var _HMAC = class {
  static {
    __name(this, "_HMAC");
  }
  oHash;
  iHash;
  blockLen;
  outputLen;
  canXOF = false;
  finished = false;
  destroyed = false;
  constructor(hash2, key) {
    ahash(hash2);
    abytes(key, void 0, "key");
    this.iHash = hash2.create();
    if (typeof this.iHash.update !== "function")
      throw new Error("expected Hash instance");
    this.blockLen = this.iHash.blockLen;
    this.outputLen = this.iHash.outputLen;
    const blockLen = this.blockLen;
    const pad = new Uint8Array(blockLen);
    pad.set(key.length > blockLen ? hash2.create().update(key).digest() : key);
    for (let i = 0; i < pad.length; i++)
      pad[i] ^= 54;
    this.iHash.update(pad);
    this.oHash = hash2.create();
    for (let i = 0; i < pad.length; i++)
      pad[i] ^= 54 ^ 92;
    this.oHash.update(pad);
    clean(pad);
  }
  update(buf) {
    aexists(this);
    this.iHash.update(buf);
    return this;
  }
  digestInto(out) {
    aexists(this);
    aoutput(out, this);
    this.finished = true;
    const buf = out.subarray(0, this.outputLen);
    this.iHash.digestInto(buf);
    this.oHash.update(buf);
    this.oHash.digestInto(buf);
    this.destroy();
  }
  digest() {
    const out = new Uint8Array(this.oHash.outputLen);
    this.digestInto(out);
    return out;
  }
  _cloneInto(to) {
    to ||= Object.create(Object.getPrototypeOf(this), {});
    const { oHash, iHash, finished, destroyed, blockLen, outputLen, canXOF } = this;
    to = to;
    to.finished = finished;
    to.destroyed = destroyed;
    to.blockLen = blockLen;
    to.outputLen = outputLen;
    to.canXOF = canXOF;
    to.oHash = oHash._cloneInto(to.oHash);
    to.iHash = iHash._cloneInto(to.iHash);
    return to;
  }
  clone() {
    return this._cloneInto();
  }
  destroy() {
    this.destroyed = true;
    this.oHash.destroy();
    this.iHash.destroy();
  }
};
var hmac = /* @__PURE__ */ (() => {
  const hmac_ = /* @__PURE__ */ __name(((hash2, key, message) => new _HMAC(hash2, key).update(message).digest()), "hmac_");
  hmac_.create = (hash2, key) => new _HMAC(hash2, key);
  return hmac_;
})();

// ../claw-world-island/node_modules/@noble/hashes/pbkdf2.js
function pbkdf2Init(hash2, _password, _salt, _opts) {
  ahash(hash2);
  const opts = checkOpts({ dkLen: 32, asyncTick: 10 }, _opts);
  const { c, dkLen, asyncTick } = opts;
  anumber(c, "c");
  anumber(dkLen, "dkLen");
  anumber(asyncTick, "asyncTick");
  if (c < 1)
    throw new Error('"c" (iterations) must be >= 1');
  if (dkLen < 1)
    throw new Error('"dkLen" must be >= 1');
  if (dkLen > (2 ** 32 - 1) * hash2.outputLen)
    throw new Error("derived key too long");
  const p = kdfInputToBytes(_password, "password");
  try {
    const s = kdfInputToBytes(_salt, "salt");
    try {
      const DK = new Uint8Array(dkLen);
      const { iHash, oHash, outputLen } = hmac.create(hash2, p);
      const u = new Uint8Array(outputLen);
      const eng = pbkdf2Engine(iHash, oHash, s, u);
      return { c, dkLen, asyncTick, DK, outputLen, eng };
    } finally {
      if (typeof _salt === "string")
        clean(s);
    }
  } finally {
    if (typeof _password === "string")
      clean(p);
  }
}
__name(pbkdf2Init, "pbkdf2Init");
function pbkdf2Engine(iHash, oHash, salt, u) {
  const counter = new Uint8Array(4);
  const view = createView(counter);
  const salted = iHash._cloneInto().update(salt);
  const work = oHash._cloneInto();
  const iClone = iHash._cloneInto;
  const oClone = oHash._cloneInto;
  return {
    u1: /* @__PURE__ */ __name((ti, Ti) => {
      view.setInt32(0, ti, false);
      salted._cloneInto(work).update(counter).digestInto(u);
      oHash._cloneInto(work).update(u).digestInto(u);
      Ti.set(u.subarray(0, Ti.length));
    }, "u1"),
    // Whole `F` inner loop for the sync variant: one optimized function owns the hot loop.
    rounds: /* @__PURE__ */ __name((c, Ti) => {
      for (let ui = 1; ui < c; ui++) {
        iClone.call(iHash, work).update(u).digestInto(u);
        oClone.call(oHash, work).update(u).digestInto(u);
        for (let i = 0; i < Ti.length; i++)
          Ti[i] ^= u[i];
      }
    }, "rounds"),
    output: /* @__PURE__ */ __name((DK) => {
      iHash.destroy();
      oHash.destroy();
      salted.destroy();
      work.destroy();
      clean(u);
      return DK;
    }, "output")
  };
}
__name(pbkdf2Engine, "pbkdf2Engine");
async function pbkdf2Async(hash2, password, salt, opts) {
  const { c, dkLen, asyncTick, DK, outputLen, eng } = pbkdf2Init(hash2, password, salt, opts);
  const abort = /* @__PURE__ */ __name(() => {
    eng.output(DK);
    clean(DK);
  }, "abort");
  for (let ti = 1, pos = 0; pos < dkLen; ti++, pos += outputLen) {
    const Ti = DK.subarray(pos, pos + outputLen);
    eng.u1(ti, Ti);
    await asyncLoop(c - 1, asyncTick, () => {
      eng.rounds(2, Ti);
    }, abort);
  }
  return eng.output(DK);
}
__name(pbkdf2Async, "pbkdf2Async");

// ../claw-world-island/node_modules/@noble/hashes/_u64.js
var fromNumH = /* @__PURE__ */ __name((n) => n / 2 ** 32 | 0, "fromNumH");
var fromNumL = /* @__PURE__ */ __name((n) => n >>> 0, "fromNumL");
function setU64FromNum(view, byteOffset, n, isLE) {
  const h = fromNumH(n);
  const l = fromNumL(n);
  view.setUint32(byteOffset, isLE ? l : h, isLE);
  view.setUint32(byteOffset + 4, isLE ? h : l, isLE);
}
__name(setU64FromNum, "setU64FromNum");

// ../claw-world-island/node_modules/@noble/hashes/_md.js
function Chi(a, b, c) {
  return a & b ^ ~a & c;
}
__name(Chi, "Chi");
function Maj(a, b, c) {
  return a & b ^ a & c ^ b & c;
}
__name(Maj, "Maj");
var HashMD = class {
  static {
    __name(this, "HashMD");
  }
  blockLen;
  outputLen;
  canXOF = false;
  padOffset;
  isLE;
  // For partial updates less than block size
  buffer;
  view;
  finished = false;
  length = 0;
  pos = 0;
  destroyed = false;
  constructor(blockLen, outputLen, padOffset, isLE) {
    this.blockLen = blockLen;
    this.outputLen = outputLen;
    this.padOffset = padOffset;
    this.isLE = isLE;
    this.buffer = new Uint8Array(blockLen);
    this.view = createView(this.buffer);
  }
  update(data) {
    aexists(this);
    abytes(data);
    const { view, buffer, blockLen } = this;
    const len = data.length;
    let processed = false;
    for (let pos = 0; pos < len; ) {
      const take = Math.min(blockLen - this.pos, len - pos);
      if (take === blockLen) {
        const dataView = createView(data);
        for (; blockLen <= len - pos; pos += blockLen)
          this.process(dataView, pos);
        processed = true;
        continue;
      }
      buffer.set(pos === 0 && take === len ? data : data.subarray(pos, pos + take), this.pos);
      this.pos += take;
      pos += take;
      if (this.pos === blockLen) {
        this.process(view, 0);
        this.pos = 0;
        processed = true;
      }
    }
    this.length += data.length;
    if (processed)
      this.roundClean();
    return this;
  }
  digestInto(out) {
    aexists(this);
    aoutput(out, this);
    this.finished = true;
    const { buffer, view, blockLen, isLE } = this;
    let { pos } = this;
    buffer[pos++] = 128;
    buffer.fill(0, pos);
    if (this.padOffset > blockLen - pos) {
      this.process(view, 0);
      buffer.fill(0);
    }
    setU64FromNum(view, blockLen - 8, this.length * 8, isLE);
    this.process(view, 0);
    this.roundClean();
    const oview = out === buffer ? view : createView(out);
    const len = this.outputLen;
    const outLen = len / 4;
    const state = this.get();
    if (len % 4 || outLen > state.length)
      throw new Error("invalid outputLen");
    for (let i = 0; i < outLen; i++)
      oview.setUint32(4 * i, state[i], isLE);
  }
  digest() {
    const { buffer, outputLen } = this;
    this.digestInto(buffer);
    const res = buffer.slice(0, outputLen);
    this.destroy();
    return res;
  }
  _cloneIntoMeta(to) {
    const { buffer, length, finished, destroyed, pos } = this;
    to.destroyed = destroyed;
    to.finished = finished;
    to.length = length;
    to.pos = pos;
    if (pos)
      to.buffer.set(buffer);
    return to;
  }
  clone() {
    return this._cloneInto();
  }
};
var SHA256_IV = /* @__PURE__ */ Uint32Array.from([
  1779033703,
  3144134277,
  1013904242,
  2773480762,
  1359893119,
  2600822924,
  528734635,
  1541459225
]);

// ../claw-world-island/node_modules/@noble/hashes/sha2.js
var SHA256_K = /* @__PURE__ */ Uint32Array.from([
  1116352408,
  1899447441,
  3049323471,
  3921009573,
  961987163,
  1508970993,
  2453635748,
  2870763221,
  3624381080,
  310598401,
  607225278,
  1426881987,
  1925078388,
  2162078206,
  2614888103,
  3248222580,
  3835390401,
  4022224774,
  264347078,
  604807628,
  770255983,
  1249150122,
  1555081692,
  1996064986,
  2554220882,
  2821834349,
  2952996808,
  3210313671,
  3336571891,
  3584528711,
  113926993,
  338241895,
  666307205,
  773529912,
  1294757372,
  1396182291,
  1695183700,
  1986661051,
  2177026350,
  2456956037,
  2730485921,
  2820302411,
  3259730800,
  3345764771,
  3516065817,
  3600352804,
  4094571909,
  275423344,
  430227734,
  506948616,
  659060556,
  883997877,
  958139571,
  1322822218,
  1537002063,
  1747873779,
  1955562222,
  2024104815,
  2227730452,
  2361852424,
  2428436474,
  2756734187,
  3204031479,
  3329325298
]);
var SHA256_W = /* @__PURE__ */ new Uint32Array(64);
var SHA2_32B = class extends HashMD {
  static {
    __name(this, "SHA2_32B");
  }
  // We cannot use array here since array allows indexing by variable
  // which means optimizer/compiler cannot use registers.
  // Numeric initializers matter: starting the fields as `undefined` changes
  // V8's field representation and makes sha256 3x slower (measured).
  A = 0;
  B = 0;
  C = 0;
  D = 0;
  E = 0;
  F = 0;
  G = 0;
  H = 0;
  constructor(outputLen, IV) {
    super(64, outputLen, 8, false);
    this.A = IV[0] | 0;
    this.B = IV[1] | 0;
    this.C = IV[2] | 0;
    this.D = IV[3] | 0;
    this.E = IV[4] | 0;
    this.F = IV[5] | 0;
    this.G = IV[6] | 0;
    this.H = IV[7] | 0;
  }
  get() {
    const { A, B, C, D, E, F, G, H } = this;
    return [A, B, C, D, E, F, G, H];
  }
  // prettier-ignore
  set(A, B, C, D, E, F, G, H) {
    this.A = A | 0;
    this.B = B | 0;
    this.C = C | 0;
    this.D = D | 0;
    this.E = E | 0;
    this.F = F | 0;
    this.G = G | 0;
    this.H = H | 0;
  }
  _cloneInto(to) {
    (to ||= new this.constructor()).set(...this.get());
    return this._cloneIntoMeta(to);
  }
  process(view, offset) {
    for (let i = 0; i < 16; i++, offset += 4)
      SHA256_W[i] = view.getUint32(offset, false);
    for (let i = 16; i < 64; i++) {
      const W15 = SHA256_W[i - 15];
      const W2 = SHA256_W[i - 2];
      const s0 = rotr(W15, 7) ^ rotr(W15, 18) ^ W15 >>> 3;
      const s1 = rotr(W2, 17) ^ rotr(W2, 19) ^ W2 >>> 10;
      SHA256_W[i] = s1 + SHA256_W[i - 7] + s0 + SHA256_W[i - 16] | 0;
    }
    let { A, B, C, D, E, F, G, H } = this;
    for (let i = 0; i < 64; i++) {
      const sigma1 = rotr(E, 6) ^ rotr(E, 11) ^ rotr(E, 25);
      const T1 = H + sigma1 + Chi(E, F, G) + SHA256_K[i] + SHA256_W[i] | 0;
      const sigma0 = rotr(A, 2) ^ rotr(A, 13) ^ rotr(A, 22);
      const T2 = sigma0 + Maj(A, B, C) | 0;
      H = G;
      G = F;
      F = E;
      E = D + T1 | 0;
      D = C;
      C = B;
      B = A;
      A = T1 + T2 | 0;
    }
    A = A + this.A | 0;
    B = B + this.B | 0;
    C = C + this.C | 0;
    D = D + this.D | 0;
    E = E + this.E | 0;
    F = F + this.F | 0;
    G = G + this.G | 0;
    H = H + this.H | 0;
    this.set(A, B, C, D, E, F, G, H);
  }
  roundClean() {
    clean(SHA256_W);
  }
  destroy() {
    this.destroyed = true;
    this.set(0, 0, 0, 0, 0, 0, 0, 0);
    clean(this.buffer);
  }
};
var _SHA256 = class extends SHA2_32B {
  static {
    __name(this, "_SHA256");
  }
  constructor() {
    super(32, SHA256_IV);
  }
};
var sha2562 = /* @__PURE__ */ createHasher(
  () => new _SHA256(),
  /* @__PURE__ */ oidNist(1)
);

// ../claw-world-island/src/api/access.ts
function timingSafeEqualString(left, right) {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  if (a.byteLength !== b.byteLength) return false;
  let out = 0;
  for (let i = 0; i < a.byteLength; i++) out |= a[i] ^ b[i];
  return out === 0;
}
__name(timingSafeEqualString, "timingSafeEqualString");
function originAllowed(input) {
  const origin = input.origin?.trim();
  if (!origin) return true;
  if (input.deployment === "local") {
    return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  }
  try {
    const requestHost = new URL(input.requestUrl).host;
    const originHost = new URL(origin).host;
    if (requestHost && originHost && requestHost === originHost) return true;
  } catch {
    return false;
  }
  return (input.allowedOrigins ?? []).some((allowed) => allowed === origin);
}
__name(originAllowed, "originAllowed");
function bearerToken(header) {
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  return token || null;
}
__name(bearerToken, "bearerToken");
function operatorAuthorized(input) {
  if (input.deployment === "local") {
    return !!input.cookie && input.cookie === input.operatorSecret;
  }
  const presented = bearerToken(input.authorization);
  if (input.operatorBearer && presented && timingSafeEqualString(presented, input.operatorBearer)) {
    return true;
  }
  if (input.cookie && input.operatorSecret && timingSafeEqualString(input.cookie, input.operatorSecret)) {
    return true;
  }
  return false;
}
__name(operatorAuthorized, "operatorAuthorized");
function rateLimitKey(input) {
  return bearerToken(input.authorization) || input.cookie || input.connectingIp || "anonymous";
}
__name(rateLimitKey, "rateLimitKey");
var SITE_LIMIT_WINDOW_MS = 6e4;
var SITE_LIMIT_MAX = 60;
var SlidingWindowLimiter = class {
  constructor(windowMs = SITE_LIMIT_WINDOW_MS, max = SITE_LIMIT_MAX) {
    this.windowMs = windowMs;
    this.max = max;
  }
  windowMs;
  max;
  static {
    __name(this, "SlidingWindowLimiter");
  }
  hits = /* @__PURE__ */ new Map();
  allow(key, at = Date.now()) {
    const start = at - this.windowMs;
    const next = (this.hits.get(key) ?? []).filter((t) => t > start);
    if (next.length >= this.max) {
      this.hits.set(key, next);
      return false;
    }
    next.push(at);
    this.hits.set(key, next);
    return true;
  }
  /** Seconds until a slot frees for this key; 0 if a request would be allowed now. */
  retryAfterSeconds(key, at = Date.now()) {
    const start = at - this.windowMs;
    const next = (this.hits.get(key) ?? []).filter((t) => t > start);
    if (next.length < this.max) return 0;
    return Math.max(1, Math.ceil((next[0] + this.windowMs - at) / 1e3));
  }
  isLimited(key, at = Date.now()) {
    return this.retryAfterSeconds(key, at) > 0;
  }
  record(key, at = Date.now()) {
    const start = at - this.windowMs;
    const next = (this.hits.get(key) ?? []).filter((t) => t > start);
    next.push(at);
    this.hits.set(key, next);
  }
};
var CLOUD_SLICE_UNAVAILABLE = { error: "\u6B64\u6D4B\u8BD5\u7248\u8DEF\u5F84\u672A\u542F\u7528", code: "not_in_test_slice" };
function isCloudSliceBlockedPath(method, pathname) {
  if (pathname.startsWith("/api/operator/experiments")) return true;
  if (pathname.startsWith("/api/operator/feedback-single")) return true;
  if (pathname.startsWith("/api/operator/league") && method !== "GET") return true;
  return false;
}
__name(isCloudSliceBlockedPath, "isCloudSliceBlockedPath");

// ../claw-world-island/src/api/accounts.ts
// Existing account/session rows remain readable so a returning browser can keep its matches.
var SESSION_COOKIE = "island_session";
var BROWSER_COOKIE = "island_browser";
var BROWSER_TTL_SECONDS = 365 * 24 * 60 * 60;
var MAX_USER_MATCHES = 20;
function emptyAccounts() {
  return { users: {}, usernameIndex: {}, sessions: {}, matchOwners: {} };
}
__name(emptyAccounts, "emptyAccounts");
function ensureAccounts(data) {
  if (!data.accounts) data.accounts = emptyAccounts();
  const a = data.accounts;
  a.users ||= {};
  a.usernameIndex ||= {};
  a.sessions ||= {};
  a.matchOwners ||= {};
  return a;
}
__name(ensureAccounts, "ensureAccounts");
function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
__name(randomToken, "randomToken");
function expiryMs(expiresAt) {
  const value = Date.parse(expiresAt);
  return Number.isFinite(value) ? value : Number.NEGATIVE_INFINITY;
}
__name(expiryMs, "expiryMs");
async function findSession(accounts, raw2, now) {
  if (!raw2) return void 0;
  const hash2 = await tokenHash(raw2);
  const session = accounts.sessions[hash2];
  if (!session) return void 0;
  if (now() >= expiryMs(session.expiresAt)) {
    delete accounts.sessions[hash2];
    return void 0;
  }
  return session;
}
__name(findSession, "findSession");
function ownedMatchIds(accounts, userId) {
  return Object.entries(accounts.matchOwners).filter(([, owner]) => owner === userId).map(([id2]) => id2);
}
__name(ownedMatchIds, "ownedMatchIds");

// ../claw-world-island/src/api/training.ts
var DEFAULT_ROUND_SECONDS = 60;
function deadlineAt(now, seconds) {
  return new Date(now + seconds * 1e3).toISOString();
}
__name(deadlineAt, "deadlineAt");
function roundSecondsOf(m) {
  return m.roundSeconds ?? DEFAULT_ROUND_SECONDS;
}
__name(roundSecondsOf, "roundSecondsOf");
function viewMatch(m) {
  return {
    id: m.id,
    state: m.state,
    mode: m.mode,
    externalIds: m.externalIds,
    submittedIds: Object.keys(m.pending),
    deadline: m.deadline,
    roundSeconds: roundSecondsOf(m),
    createdAt: m.createdAt
  };
}
__name(viewMatch, "viewMatch");
function replayExport(m) {
  return {
    format: "island-replay.v1",
    initial: m.initial,
    history: m.state.history,
    final: m.state,
    source: m.mode === "demo" ? "explicit-rule-strategies" : "mixed-external-agent",
    warning: "\u89C4\u5219\u7B56\u7565\u4E0D\u4EE3\u8868\u771F\u5B9E\u4EBA\u683C\u6548\u679C\uFF1B\u914D\u7F6E\u6587\u672C\u53EF\u80FD\u542B\u79C1\u4EBA\u5185\u5BB9\uFF0C\u8BF7\u5BA1\u9605\u540E\u5206\u4EAB"
  };
}
__name(replayExport, "replayExport");
function createTrainingMatch(data, input, now) {
  if (typeof input.seed !== "string" || !input.seed.trim() || input.seed.length > 80) {
    return { ok: false, status: 400, error: "\u79CD\u5B50\u9700\u4E3A 1\u201380 \u4E2A\u5B57\u7B26" };
  }
  if (input.mode !== void 0 && input.mode !== "demo" && input.mode !== "external") {
    return { ok: false, status: 400, error: "\u65E0\u6548\u6BD4\u8D5B\u6A21\u5F0F" };
  }
  const all = [...INITIAL_CONFIGS, ...data.configs];
  const configs = input.configIds ? Array.isArray(input.configIds) && input.configIds.length === 4 ? input.configIds.map((id2) => all.find((c) => c.id === id2)) : [] : INITIAL_CONFIGS;
  if (configs.length !== 4 || configs.some((c) => !c)) return { ok: false, status: 400, error: "\u9700\u8981\u56DB\u4E2A\u5DF2\u4FDD\u5B58\u7684\u914D\u7F6E\u7248\u672C" };
  const mode = input.mode === "demo" ? "demo" : "external";
  const externalIds = mode === "external" ? input.externalIds ?? ["a"] : [];
  if (!Array.isArray(externalIds) || externalIds.length > 4 || mode === "external" && externalIds.length === 0 || new Set(externalIds).size !== externalIds.length || externalIds.some((id2) => !["a", "b", "c", "d"].includes(id2))) {
    return { ok: false, status: 400, error: "\u65E0\u6548\u7684\u5916\u90E8 Agent \u69FD\u4F4D" };
  }
  if (input.scenarioId !== void 0 && (typeof input.scenarioId !== "string" || !Object.hasOwn(SCENARIOS, input.scenarioId))) {
    return { ok: false, status: 400, error: "\u672A\u77E5\u6216\u672A\u516C\u5F00\u7684\u573A\u666F\u7248\u672C" };
  }
  if (input.roundSeconds !== void 0 && (!Number.isInteger(input.roundSeconds) || input.roundSeconds < 1 || input.roundSeconds > 86400)) {
    return { ok: false, status: 400, error: "\u56DE\u5408\u7A97\u53E3\u65E0\u6548" };
  }
  const state = createGame2(input.seed, configs, input.scenarioId ?? "classic-v1");
  const seconds = Number.isInteger(input.roundSeconds) ? input.roundSeconds : DEFAULT_ROUND_SECONDS;
  const match2 = {
    id: crypto.randomUUID(),
    initial: structuredClone(state),
    state,
    mode,
    externalIds,
    pending: {},
    receipts: {},
    deadline: deadlineAt(now, seconds),
    createdAt: new Date(now).toISOString(),
    ...Number.isInteger(input.roundSeconds) ? { roundSeconds: input.roundSeconds } : {}
  };
  return { ok: true, match: match2 };
}
__name(createTrainingMatch, "createTrainingMatch");
function pruneRevokedConnections(data) {
  data.connections = data.connections.filter((row) => !row.revoked);
}
__name(pruneRevokedConnections, "pruneRevokedConnections");
function revokeConnection(data, matchId, agentId) {
  pruneRevokedConnections(data);
  data.connections = data.connections.filter((row) => !(row.matchId === matchId && row.agentId === agentId));
}
__name(revokeConnection, "revokeConnection");
async function issueConnection(data, match2, agentId) {
  if (typeof agentId !== "string" || !match2.externalIds.includes(agentId)) {
    return { ok: false, status: 400, error: "\u8BE5\u69FD\u4F4D\u4E0D\u662F\u5916\u90E8 Agent" };
  }
  pruneRevokedConnections(data);
  data.connections = data.connections.filter((row) => !(row.matchId === match2.id && row.agentId === agentId));
  const raw2 = `island_local_${crypto.randomUUID()}_${crypto.randomUUID()}`;
  const hash2 = await tokenHash(raw2);
  data.connections.push({ hash: hash2, matchId: match2.id, agentId, revoked: false });
  return { ok: true, token: raw2, agentId, matchId: match2.id };
}
__name(issueConnection, "issueConnection");
function deleteOwnedTrainingMatch(data, userId, matchId) {
  const accounts = ensureAccounts(data);
  if (accounts.matchOwners[matchId] !== userId) {
    return { ok: false, status: 404, error: "\u6BD4\u8D5B\u4E0D\u5B58\u5728" };
  }
  delete data.matches[matchId];
  delete accounts.matchOwners[matchId];
  data.connections = data.connections.filter((row) => row.matchId !== matchId);
  return { ok: true };
}
__name(deleteOwnedTrainingMatch, "deleteOwnedTrainingMatch");

// ../claw-world-island/src/api/site-capacity.ts
var MAX_LIVE_MATCHES = 8;
var MAX_LIVE_SEATS = 16;
var MAX_STATE_BYTES = 6e6;
var HARD_MAX_STATE_BYTES = 75e5;
var LIVE_MATCHES_FULL = "\u5F53\u524D\u540C\u65F6\u8FDB\u884C\u7684\u8BAD\u7EC3\u5C40\u5DF2\u6EE1\uFF0C\u8BF7\u7B49\u5F85\u8FDB\u884C\u4E2D\u7684\u56DE\u5408\u7ED3\u675F\u540E\u518D\u8BD5";
var LIVE_SEATS_FULL = "\u5F53\u524D\u540C\u65F6\u5728\u7EBF\u7684 Agent \u5E2D\u4F4D\u5DF2\u6EE1\uFF0C\u8BF7\u7B49\u5F85\u8FDB\u884C\u4E2D\u7684\u8BAD\u7EC3\u7ED3\u675F\u540E\u518D\u8BD5";
var SITE_STORAGE_FULL = "\u5168\u7AD9\u5B58\u50A8\u5DF2\u6EE1";
function statePayloadBytes(data) {
  return new TextEncoder().encode(JSON.stringify(data)).length;
}
__name(statePayloadBytes, "statePayloadBytes");
function isLiveMatch(match2, at) {
  if (match2.state?.status !== "running") return false;
  const deadline = Date.parse(match2.deadline);
  return Number.isFinite(deadline) && deadline > at;
}
__name(isLiveMatch, "isLiveMatch");
function liveMatches(data, at) {
  return Object.values(data.matches).filter((m) => isLiveMatch(m, at));
}
__name(liveMatches, "liveMatches");
function liveMatchCount(data, at) {
  return liveMatches(data, at).length;
}
__name(liveMatchCount, "liveMatchCount");
function liveSeatCount(data, at) {
  const liveIds = new Set(liveMatches(data, at).map((m) => m.id));
  return data.connections.filter((row) => !row.revoked && liveIds.has(row.matchId)).length;
}
__name(liveSeatCount, "liveSeatCount");
function checkLiveMatchCapacity(data, at) {
  if (liveMatchCount(data, at) >= MAX_LIVE_MATCHES) {
    return { ok: false, status: 503, error: LIVE_MATCHES_FULL };
  }
  return { ok: true };
}
__name(checkLiveMatchCapacity, "checkLiveMatchCapacity");
function checkLiveSeatCapacity(data, at, next) {
  const liveIds = new Set(liveMatches(data, at).map((m) => m.id));
  const replacing = data.connections.some((row) => !row.revoked && row.matchId === next.matchId && row.agentId === next.agentId && liveIds.has(row.matchId));
  const count = data.connections.filter((row) => !row.revoked && liveIds.has(row.matchId)).length;
  if (!replacing && count >= MAX_LIVE_SEATS) {
    return { ok: false, status: 503, error: LIVE_SEATS_FULL };
  }
  return { ok: true };
}
__name(checkLiveSeatCapacity, "checkLiveSeatCapacity");
function checkAccountsByteCap(data, limit = MAX_STATE_BYTES) {
  if (statePayloadBytes(data.accounts ?? {}) > limit) return { ok: false, status: 503, error: SITE_STORAGE_FULL };
  return { ok: true };
}
__name(checkAccountsByteCap, "checkAccountsByteCap");
function checkMatchByteCap(match2, limit = MAX_STATE_BYTES) {
  if (statePayloadBytes(match2) > limit) return { ok: false, status: 503, error: SITE_STORAGE_FULL };
  return { ok: true };
}
__name(checkMatchByteCap, "checkMatchByteCap");
function assertRowPersistable(payload, previousBytes, limit = HARD_MAX_STATE_BYTES) {
  const next = new TextEncoder().encode(payload).length;
  if (next <= limit) return;
  if (previousBytes !== void 0 && next <= previousBytes) return;
  throw new Error("island_state_too_large");
}
__name(assertRowPersistable, "assertRowPersistable");
function liveCapacitySnapshot(data, at) {
  return {
    liveMatches: liveMatchCount(data, at),
    liveSeats: liveSeatCount(data, at),
    liveMatchesMax: MAX_LIVE_MATCHES,
    liveSeatsMax: MAX_LIVE_SEATS
  };
}
__name(liveCapacitySnapshot, "liveCapacitySnapshot");
function liveCapacityExceeded(data, at) {
  if (liveMatchCount(data, at) > MAX_LIVE_MATCHES) {
    return { ok: false, status: 503, error: LIVE_MATCHES_FULL };
  }
  if (liveSeatCount(data, at) > MAX_LIVE_SEATS) {
    return { ok: false, status: 503, error: LIVE_SEATS_FULL };
  }
  return { ok: true };
}
__name(liveCapacityExceeded, "liveCapacityExceeded");
function settleWithinLiveCapacity(data, match2, at, settle2) {
  const snapshot = {
    state: structuredClone(match2.state),
    pending: structuredClone(match2.pending),
    deadline: match2.deadline
  };
  const settled = settle2();
  if (!settled) return { ok: true, settled: false };
  const cap = liveCapacityExceeded(data, at);
  if (!cap.ok) {
    match2.state = snapshot.state;
    match2.pending = snapshot.pending;
    match2.deadline = snapshot.deadline;
    return cap;
  }
  return { ok: true, settled: true };
}
__name(settleWithinLiveCapacity, "settleWithinLiveCapacity");

// ../claw-world-island/src/league/feedback-fixture.ts
async function prepareFeedbackFixture(d, now) {
  if (d.namespace !== "feedback-protocol") throw new LeagueError("\u4EC5\u72EC\u7ACB\u534F\u8BAE\u6D4B\u8BD5\u547D\u540D\u7A7A\u95F4", 400);
  const roster = INITIAL_CONFIGS.map((c) => register(d, c, c.name, now)), seasons = [];
  for (const variant of ["without-preview", "with-preview"]) {
    const title = "\u53CD\u9988\u534F\u8BAE\u6D4B\u8BD5 v1 / " + variant;
    let s = Object.values(d.seasons).find((s2) => s2.title === title);
    if (!s) {
      s = await createSeason(d, { title, scenarioId: "monsoon-v1", execution: "external", provenance: "protocol-test", roundSeconds: 3600, startsAt: new Date(now - 1e3).toISOString(), endsAt: new Date(now + 7 * 864e5).toISOString() }, now);
      for (let i = 0; i < s.stages.length; i++) {
        s.stages[i].secretSeed = `FEEDBACK-PROTOCOL-${i + 1}`;
        s.stages[i].seedCommitment = await digest(s.stages[i].secretSeed);
      }
      for (const a of roster) enroll(d, s.id, a.id, now, a.id === roster[0].id ? "external" : "rulebot");
      await openNext(d, s.id, now);
    }
    seasons.push({ seasonId: s.id, variant, stageId: s.stages[0].id, matchId: s.stages[0].matchId, firstStageFinished: s.stages[0].status === "settled" });
  }
  return { agentId: roster[0].id, seasons, provenance: "protocol-test", notice: "\u4EC5\u5404\u9996\u573A\u8FDE\u901A\u6D4B\u8BD5\uFF0C\u5176\u4F593\u8F6E\u672A\u6267\u884C\uFF1B\u975E\u5B9E\u9645\u6A21\u578B\u6216\u5B8C\u6574\u5B63\u8D5B" };
}
__name(prepareFeedbackFixture, "prepareFeedbackFixture");

// ../claw-world-island/src/league/routes.ts
function leagueRoutes(training, repositories = { local: new MemoryLeagueRepository("local"), demo: new MemoryLeagueRepository("demo") }, now = Date.now) {
  const app = new Hono3();
  app.onError((e, c) => e instanceof LeagueError ? c.json({ error: e.message }, e.status) : c.json({ error: "\u8D5B\u5B63\u8BF7\u6C42\u5931\u8D25\uFF0C\u6570\u636E\u672A\u63D0\u4EA4" }, 500));
  repositories.external ??= new MemoryLeagueRepository("external");
  for (const ns of ["decision-a", "decision-b", "feedback-protocol"]) repositories[ns] ??= new MemoryLeagueRepository(ns);
  const repo = /* @__PURE__ */ __name((ns) => {
    if (ns !== "local" && ns !== "demo" && ns !== "external" && !isDecisionNamespace(ns) && ns !== "feedback-protocol") throw new LeagueError("\u547D\u540D\u7A7A\u95F4\u65E0\u6548", 400);
    return repositories[ns];
  }, "repo");
  const config = /* @__PURE__ */ __name((id2, ns) => {
    const c = [...INITIAL_CONFIGS, ...training.read().configs, ...ns === "external" ? Object.values(repositories.external.read().agents).flatMap((a) => a.configHistory) : []].find((c2) => c2.id === id2);
    if (!c) throw new LeagueError("\u914D\u7F6E\u4E0D\u5B58\u5728", 404);
    return c;
  }, "config");
  const body = /* @__PURE__ */ __name(async (c, keys) => {
    let b;
    try {
      b = await c.req.json();
    } catch {
      throw new LeagueError("\u9700\u8981\u5408\u6CD5JSON\u5BF9\u8C61", 400);
    }
    if (!b || typeof b !== "object" || Array.isArray(b)) throw new LeagueError("\u9700\u8981JSON\u5BF9\u8C61", 400);
    if (Object.keys(b).some((k) => !keys.includes(k))) throw new LeagueError("\u5305\u542B\u4E0D\u5141\u8BB8\u7684\u5F52\u5C5E/\u6BD4\u5206/\u72B6\u6001\u5B57\u6BB5", 400);
    return b;
  }, "body");
  app.use("/:ns/*", async (c, next) => {
    if (isDecisionNamespace(c.req.param("ns") ?? "") && c.req.method !== "GET" && !/\/(prepare|open-next|archive|connections|expire)$/.test(c.req.path) && !(c.req.method === "DELETE" && /\/connections\/[^/]+$/.test(c.req.path))) throw new LeagueError("\u72EC\u7ACB\u6761\u4EF6\u5DF2\u51BB\u7ED3\uFF1B\u7981\u6B62\u6539\u8EAB\u4EFD\u3001\u914D\u7F6E\u3001\u9635\u5BB9\u6216\u53E6\u5F00\u5B63");
    await next();
  });
  app.post("/:ns/prepare", async (c) => {
    const b = await body(c, ["text"]);
    if (c.req.param("ns") === "feedback-protocol") {
      if (b.text !== void 0) throw new LeagueError("\u534F\u8BAEfixture\u4E0D\u63A5\u53D7\u57F9\u517B\u6587\u672C", 400);
      return c.json(await repo("feedback-protocol").transaction((d) => prepareFeedbackFixture(d, now())), 201);
    }
    return c.json(await repo(c.req.param("ns")).transaction((d) => prepareDecisionTrial(d, b.text, now())), 201);
  });
  app.get("/:ns", (c) => {
    const d = repo(c.req.param("ns")).read();
    return c.json({ namespace: d.namespace, agents: Object.values(d.agents), seasons: Object.values(d.seasons).map((s) => publicSeason(d, s, now())).reverse(), sourceNotice: d.namespace === "demo" ? "\u89C4\u5219bot\u672C\u5730\u6F14\u793A \xB7 \u5168\u90E8\u6210\u7EE9\u7531\u5B9E\u9645\u6A21\u62DF\u4EA7\u751F" : d.namespace === "external" || isDecisionNamespace(d.namespace) || d.namespace === "feedback-protocol" ? "\u5916\u90E8\u672A\u8BA4\u8BC1\u8BD5\u8FD0\u884C\uFF1Bprotocol-test\u4E0D\u662F\u5B9E\u9645\u6A21\u578B\uFF0Cself-reported-live\u4EC5\u64CD\u4F5C\u8005\u58F0\u660E\uFF0Cnative-runtime-local\u662F\u672C\u5730\u539F\u751F\u8FD0\u884C\u65F6\u6838\u9A8C\u4ECD\u672A\u8BA4\u8BC1" : "\u672C\u5730\u81EA\u5EFA\u89C4\u5219bot\uFF0C\u975E\u516C\u5F00\u7ADE\u6280\u670D\u52A1", externalAgentSupported: d.namespace === "external" || isDecisionNamespace(d.namespace) || d.namespace === "feedback-protocol" });
  });
  app.get("/:ns/agents/:id/decision-career", (c) => {
    const ns = c.req.param("ns");
    if (!isDecisionNamespace(ns)) throw new LeagueError("\u4EC5\u72EC\u7ACB\u51B3\u7B56\u53EA\u8BFB\u5C65\u5386", 400);
    const d = repo(ns).read(), s = Object.values(d.seasons).find((s2) => s2.decisionTrial && s2.externalAgentIds?.includes(c.req.param("id")));
    if (!s) throw new LeagueError("\u672C\u6761\u4EF6\u6CA1\u6709\u8BE5\u5916\u90E8\u8EAB\u4EFD", 404);
    return c.json(personalResult(d, { seasonId: s.id, agentId: c.req.param("id") }));
  });
  app.get("/:ns/decision-summary", (c) => {
    const ns = c.req.param("ns");
    if (!isDecisionNamespace(ns)) throw new LeagueError("\u4EC5\u72EC\u7ACB\u51B3\u7B56\u6863\u6848", 400);
    const d = repo(ns).read();
    return c.json({ records: Object.values(d.seasons).filter((s) => s.decisionTrial).map((s) => personalResult(d, { seasonId: s.id, agentId: s.externalAgentIds[0] })), archivalTotals: { conditions: ["decision-a", "decision-b"].filter((ns2) => Object.keys(repo(ns2).read().seasons).length).length, archived: ["decision-a", "decision-b"].flatMap((ns2) => Object.values(repo(ns2).read().seasons)).filter((s) => s.status === "archived").length, acceptedActions: ["decision-a", "decision-b"].flatMap((ns2) => Object.values(repo(ns2).read().matches)).reduce((n, m) => n + (m.bridge?.trace.length ?? 0), 0) }, limitations: "\u6BCF\u6761\u4EF6\u4E00\u4E2A\u6EDA\u52A8\u4F1A\u8BDD\u8DE84\u5C40\uFF1B\u975E8\u5BF9\u72EC\u7ACB\u6837\u672C\uFF0C\u80CC\u666F\u53EF\u80FD\u7EE7\u627F\u7B56\u7565\u5BA1\u8BA1\u6982\u8981\uFF0C\u975E\u76F2\u5316/\u975E\u56E0\u679C\u3002\u5B9E\u9645\u6765\u6E90\u4E3A\u6267\u884C\u8005\u81EA\u62A5\uFF0C\u975EOpenClaw\u539F\u751F\u6216\u72EC\u7ACB\u8BA4\u8BC1\u6A21\u578B\u3002" });
  });
  app.get("/:ns/overall", (c) => {
    const source = c.req.query("source") ?? "rulebot";
    if (!["rulebot", "protocol-test", "fake", "self-reported-live", "native-runtime-local", "certified"].includes(source)) throw new LeagueError("\u672A\u77E5\u6765\u6E90", 400);
    return c.json(overall(repo(c.req.param("ns")).read(), c.req.query("partition") || void 0, source));
  });
  app.post("/:ns/agents", async (c) => {
    const b = await body(c, ["configId", "displayName"]);
    const p = repo(c.req.param("ns"));
    return c.json(await p.transaction((d) => register(d, config(b.configId, c.req.param("ns")), b.displayName, now())), 201);
  });
  app.patch("/:ns/agents/:id", async (c) => {
    const b = await body(c, ["displayName"]);
    const p = repo(c.req.param("ns"));
    await p.transaction((d) => renameAgent(d, c.req.param("id"), b.displayName));
    return c.json({ ok: true });
  });
  app.post("/:ns/agents/:id/config", async (c) => {
    const b = await body(c, ["configId"]);
    await repo(c.req.param("ns")).transaction((d) => bindConfig(d, c.req.param("id"), config(b.configId, c.req.param("ns"))));
    return c.json({ ok: true, note: "\u53EA\u5F71\u54CD\u540E\u7EED\u5F00\u542F\u7684\u65B0\u8F6E\uFF0C\u5DF2\u6709\u914D\u7F6E\u5FEB\u7167\u4E0D\u53D8" });
  });
  app.post("/:ns/agents/:id/profile", async (c) => {
    const b = await body(c, ["text"]);
    if (c.req.param("ns") !== "external" || typeof b.text !== "string" || b.text.length > 4e3) throw new LeagueError("\u4EC5external\u652F\u6301\u72EC\u7ACB\u57F9\u517B\uFF0C\u6587\u672C\u6700\u591A4000\u5B57", 400);
    return c.json(await repo("external").transaction((d) => {
      const a = get(d.agents, c.req.param("id"));
      const cfg = { ...a.activeConfig, id: crypto.randomUUID(), text: b.text, name: a.displayName, version: Math.max(...a.configHistory.map((c2) => c2.version)) + 1, createdAt: new Date(now()).toISOString() };
      bindConfig(d, a.id, cfg);
      return { config: cfg, note: "\u4EC5\u4E0B\u6B21\u5F00\u542F\u7684\u65B0\u8F6E\u751F\u6548\uFF1B\u4E0D\u662F\u6587\u5B57\u5230\u89C4\u5219Bot\u53C2\u6570\u6620\u5C04" };
    }), 201);
  });
  app.get("/:ns/agents/:id", (c) => c.json(career(repo(c.req.param("ns")).read(), c.req.param("id"))));
  app.post("/:ns/seasons", async (c) => {
    const b = await body(c, ["title", "scenarioId", "startsAt", "endsAt", "demoKey", "execution", "provenance", "roundSeconds"]);
    return c.json(await repo(c.req.param("ns")).transaction(async (d) => {
      const s = await createSeason(d, b, now());
      return publicSeason(d, s, now());
    }), 201);
  });
  app.get("/:ns/seasons/:id", (c) => {
    const d = repo(c.req.param("ns")).read();
    return c.json(publicSeason(d, get(d.seasons, c.req.param("id"), "\u8D5B\u5B63"), now()));
  });
  app.post("/:ns/seasons/:id/enroll", async (c) => {
    const b = await body(c, ["agentId", "control"]);
    await repo(c.req.param("ns")).transaction((d) => enroll(d, c.req.param("id"), b.agentId, now(), b.control));
    return c.json({ ok: true });
  });
  app.post("/:ns/seasons/:id/open-next", async (c) => {
    await body(c, []);
    return c.json(await repo(c.req.param("ns")).transaction((d) => openNext(d, c.req.param("id"), now())), 201);
  });
  app.post("/:ns/seasons/:id/archive", async (c) => {
    await body(c, []);
    return c.json(await repo(c.req.param("ns")).transaction((d) => {
      const s = closeSeason(d, c.req.param("id"), now());
      return publicSeason(d, s, now());
    }));
  });
  app.post("/:ns/seasons/:id/cancel", async (c) => {
    await body(c, []);
    return c.json(await repo(c.req.param("ns")).transaction((d) => {
      const s = closeSeason(d, c.req.param("id"), now(), true);
      return publicSeason(d, s, now());
    }));
  });
  app.get("/:ns/matches/:id", (c) => {
    const d = repo(c.req.param("ns")).read();
    const m = get(d.matches, c.req.param("id"), "\u8D5B\u5B63\u6BD4\u8D5B");
    return c.json({ ...m, liquidation: invoices(m.state) });
  });
  app.post("/:ns/matches/:id/advance", async (c) => {
    const b = await body(c, ["finish"]);
    if (b.finish !== void 0 && typeof b.finish !== "boolean") throw new LeagueError("finish\u5FC5\u987B\u5E03\u5C14\u503C", 400);
    return c.json(await repo(c.req.param("ns")).transaction((d) => {
      const m = get(d.matches, c.req.param("id"));
      if (m.bridge) {
        if (b.finish === true) throw new LeagueError("\u5916\u90E8\u5E2D\u4F4D\u4E0D\u80FDfinish\u901F\u8DD1");
        return advanceReady(d, m.id, now());
      }
      return advance(d, m.id, now(), b.finish === true);
    }));
  });
  app.post("/:ns/matches/:id/settle", async (c) => {
    await body(c, []);
    return c.json(await repo(c.req.param("ns")).transaction((d) => settle(d, c.req.param("id"), now())));
  });
  app.post("/:ns/seasons/:id/connections", async (c) => {
    const b = await body(c, ["agentId"]);
    return c.json(await repo(c.req.param("ns")).transaction((d) => connect(d, c.req.param("id"), b.agentId)), 201);
  });
  app.delete("/:ns/seasons/:id/connections/:agentId", async (c) => {
    await repo(c.req.param("ns")).transaction((d) => revoke(d, c.req.param("id"), c.req.param("agentId")));
    return c.json({ ok: true });
  });
  app.post("/:ns/matches/:id/expire", async (c) => {
    await body(c, []);
    return c.json(await repo(c.req.param("ns")).transaction((d) => failStage(d, c.req.param("id"), now(), "external-timeout")));
  });
  return app;
}
__name(leagueRoutes, "leagueRoutes");

// ../claw-world-island/src/api/security-headers.ts
var CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "img-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'"
].join("; ");
var HSTS = "max-age=31536000";
var SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Content-Security-Policy": CONTENT_SECURITY_POLICY
};
function applySecurityHeaders(headers, options) {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
  if (options?.https) headers.set("Strict-Transport-Security", HSTS);
}
__name(applySecurityHeaders, "applySecurityHeaders");
function withSecurityHeaders(response, options) {
  const headers = new Headers(response.headers);
  applySecurityHeaders(headers, options);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
__name(withSecurityHeaders, "withSecurityHeaders");

// ../claw-world-island/src/api/skill.ts
function skillHeaders(download = false) {
  return {
    ...SECURITY_HEADERS,
    "Content-Type": "text/plain; charset=utf-8",
    ...download ? { "Content-Disposition": 'attachment; filename="skill.md"' } : {}
  };
}
__name(skillHeaders, "skillHeaders");

// ../claw-world-island/node_modules/hono/dist/utils/cookie.js
var validCookieNameRegEx = /^[\w!#$%&'*.^`|~+-]+$/;
var relaxedCookieNameRegEx = /^[!#-:<>-[\]-~]+$/;
var validCookieValueRegEx = /^[ !#-:<-[\]-~]*$/;
var trimCookieWhitespace = /* @__PURE__ */ __name((value) => {
  let start = 0;
  let end = value.length;
  while (start < end) {
    const charCode = value.charCodeAt(start);
    if (charCode !== 32 && charCode !== 9) break;
    start++;
  }
  while (end > start) {
    const charCode = value.charCodeAt(end - 1);
    if (charCode !== 32 && charCode !== 9) break;
    end--;
  }
  return start === 0 && end === value.length ? value : value.slice(start, end);
}, "trimCookieWhitespace");
var parse = /* @__PURE__ */ __name((cookie, name) => {
  if (name && cookie.indexOf(name) === -1) return {};
  const pairs = cookie.split(";");
  const parsedCookie = /* @__PURE__ */ Object.create(null);
  for (const pairStr of pairs) {
    const valueStartPos = pairStr.indexOf("=");
    if (valueStartPos === -1) continue;
    const cookieName = trimCookieWhitespace(pairStr.substring(0, valueStartPos));
    if (name && name !== cookieName || !relaxedCookieNameRegEx.test(cookieName) || cookieName in parsedCookie) continue;
    let cookieValue3 = trimCookieWhitespace(pairStr.substring(valueStartPos + 1));
    if (cookieValue3.startsWith('"') && cookieValue3.endsWith('"')) cookieValue3 = cookieValue3.slice(1, -1);
    if (validCookieValueRegEx.test(cookieValue3)) {
      parsedCookie[cookieName] = tryDecodeURIComponent(cookieValue3);
      if (name) break;
    }
  }
  return parsedCookie;
}, "parse");
var _serialize = /* @__PURE__ */ __name((name, value, opt = {}) => {
  if (!validCookieNameRegEx.test(name)) throw new Error("Invalid cookie name");
  let cookie = `${name}=${value}`;
  if (/^__secure-/i.test(name) && !opt.secure) throw new Error("__Secure- Cookie must have Secure attributes");
  if (/^__host-/i.test(name)) {
    if (!opt.secure) throw new Error("__Host- Cookie must have Secure attributes");
    if (opt.path !== "/") throw new Error('__Host- Cookie must have Path attributes with "/"');
    if (opt.domain) throw new Error("__Host- Cookie must not have Domain attributes");
  }
  for (const key of [
    "domain",
    "path",
    "sameSite",
    "priority"
  ]) if (opt[key] && /[;\r\n]/.test(opt[key])) throw new Error(`${key} must not contain ";", "\\r", or "\\n"`);
  if (opt && typeof opt.maxAge === "number" && opt.maxAge >= 0) {
    if (opt.maxAge > 3456e4) throw new Error("Cookies Max-Age SHOULD NOT be greater than 400 days (34560000 seconds) in duration.");
    cookie += `; Max-Age=${opt.maxAge | 0}`;
  }
  if (opt.domain && opt.prefix !== "host") cookie += `; Domain=${opt.domain}`;
  if (opt.path) cookie += `; Path=${opt.path}`;
  if (opt.expires) {
    if (opt.expires.getTime() - Date.now() > 3456e7) throw new Error("Cookies Expires SHOULD NOT be greater than 400 days (34560000 seconds) in the future.");
    cookie += `; Expires=${opt.expires.toUTCString()}`;
  }
  if (opt.httpOnly) cookie += "; HttpOnly";
  if (opt.secure) cookie += "; Secure";
  if (opt.sameSite) cookie += `; SameSite=${opt.sameSite.charAt(0).toUpperCase() + opt.sameSite.slice(1)}`;
  if (opt.priority) cookie += `; Priority=${opt.priority.charAt(0).toUpperCase() + opt.priority.slice(1)}`;
  if (opt.partitioned) {
    if (!opt.secure) throw new Error("Partitioned Cookie must have Secure attributes");
    cookie += "; Partitioned";
  }
  return cookie;
}, "_serialize");
var serialize = /* @__PURE__ */ __name((name, value, opt) => {
  value = encodeURIComponent(value);
  return _serialize(name, value, opt);
}, "serialize");

// ../claw-world-island/node_modules/hono/dist/helper/cookie/index.js
var getCookie = /* @__PURE__ */ __name((c, key, prefix) => {
  const cookie = c.req.raw.headers.get("Cookie");
  if (typeof key === "string") {
    if (!cookie) return;
    let finalKey = key;
    if (prefix === "secure") finalKey = "__Secure-" + key;
    else if (prefix === "host") finalKey = "__Host-" + key;
    return parse(cookie, finalKey)[finalKey];
  }
  if (!cookie) return {};
  return parse(cookie);
}, "getCookie");
var generateCookie = /* @__PURE__ */ __name((name, value, opt) => {
  let cookie;
  if (opt?.prefix === "secure") cookie = serialize("__Secure-" + name, value, {
    path: "/",
    ...opt,
    secure: true
  });
  else if (opt?.prefix === "host") cookie = serialize("__Host-" + name, value, {
    ...opt,
    path: "/",
    secure: true,
    domain: void 0
  });
  else cookie = serialize(name, value, {
    path: "/",
    ...opt
  });
  return cookie;
}, "generateCookie");
var setCookie = /* @__PURE__ */ __name((c, name, value, opt) => {
  const cookie = generateCookie(name, value, opt);
  c.header("Set-Cookie", cookie, { append: true });
}, "setCookie");

// ../claw-world-island/node_modules/hono/dist/middleware/body-limit/index.js
var ERROR_MESSAGE = "Payload Too Large";
var bodyLimit = /* @__PURE__ */ __name((options) => {
  const onError = options.onError || (() => {
    const res = new Response(ERROR_MESSAGE, { status: 413 });
    throw new HTTPException(413, { res });
  });
  const maxSize = options.maxSize;
  return /* @__PURE__ */ __name(async function bodyLimit2(c, next) {
    if (!c.req.raw.body) return next();
    const hasTransferEncoding = c.req.raw.headers.has("transfer-encoding");
    if (c.req.raw.headers.has("content-length") && !hasTransferEncoding) return parseInt(c.req.raw.headers.get("content-length") || "0", 10) > maxSize ? onError(c) : next();
    let size = 0;
    let buffer = /* @__PURE__ */ new Uint8Array(0);
    const rawReader = c.req.raw.body.getReader();
    for (; ; ) {
      const { done, value } = await rawReader.read();
      if (done) break;
      const offset = size;
      size += value.length;
      if (size > maxSize) return onError(c);
      if (size > buffer.length) {
        const grown = new Uint8Array(Math.min(maxSize, Math.max(size, buffer.length * 2)));
        grown.set(buffer.subarray(0, offset));
        buffer = grown;
      }
      buffer.set(value, offset);
    }
    c.req.raw = new Request(c.req.raw, { body: buffer.subarray(0, size) });
    return next();
  }, "bodyLimit");
}, "bodyLimit");

// ../claw-world-island/src/api/app.ts
function createApp({ repo, feedbackPilots = [], leagueRepositories, operatorSecret, skill, now = Date.now, experimentSummaries = /* @__PURE__ */ __name(async () => [], "experimentSummaries") }) {
  const app = new Hono3();
  const leagues = { local: leagueRepositories?.local ?? new MemoryLeagueRepository("local"), demo: leagueRepositories?.demo ?? new MemoryLeagueRepository("demo"), external: leagueRepositories?.external ?? new MemoryLeagueRepository("external"), "feedback-protocol": leagueRepositories?.["feedback-protocol"] ?? new MemoryLeagueRepository("feedback-protocol"), "decision-a": leagueRepositories?.["decision-a"] ?? new MemoryLeagueRepository("decision-a"), "decision-b": leagueRepositories?.["decision-b"] ?? new MemoryLeagueRepository("decision-b") };
  app.use("/api/*", bodyLimit({ maxSize: 65536, onError: /* @__PURE__ */ __name((c) => c.json({ error: "\u8BF7\u6C42\u4F53\u8FC7\u5927" }, 413), "onError") }));
  app.use("/api/*", async (c, next) => {
    if (c.req.method === "POST") {
      try {
        const b = await c.req.json();
        if (!b || typeof b !== "object" || Array.isArray(b)) return c.json({ error: "\u8BF7\u6C42\u4F53\u5FC5\u987B\u662F JSON \u5BF9\u8C61" }, 400);
      } catch {
        return c.json({ error: "JSON \u683C\u5F0F\u9519\u8BEF" }, 400);
      }
    }
    await next();
  });
  app.onError((error, c) => {
    if (error instanceof SyntaxError) return c.json({ error: "JSON \u683C\u5F0F\u9519\u8BEF" }, 400);
    return c.json({ error: "\u8BF7\u6C42\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u8F93\u5165\u6216\u672C\u5730\u670D\u52A1\u72B6\u6001" }, 500);
  });
  app.use("/api/*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) c.header(k, v);
    if (Number(c.req.header("content-length") ?? 0) > 65536) return c.json({ error: "\u8BF7\u6C42\u4F53\u8FC7\u5927" }, 413);
    const origin = c.req.header("origin");
    if (origin && !/^https?:\/\/(localhost|127\.0\.0\.1)(:5173|:8787)?$/.test(origin)) return c.json({ error: "\u672C\u5730 MVP \u4E0D\u63A5\u53D7\u8DE8\u7AD9\u8BF7\u6C42" }, 403);
    await next();
  });
  app.use("/api/*", async (c, next) => {
    const r = await handlePilot(c.req.raw, feedbackPilots, now, c.req.method === "POST" ? await c.req.json() : void 0);
    if (r) return r;
    await next();
  });
  app.get("/api/scenarios", (c) => c.json({ scenarios: Object.values(SCENARIOS) }));
  app.get("/api/health", (c) => c.json({ ok: true, product: "\u5171\u751F\u5C9B", storage: "repository", protocol: "island.v1" }));
  app.on("GET", ["/api/skill", "/skill.md"], (c) => new Response(skill, { headers: skillHeaders(c.req.query("download") === "1") }));
  app.post("/api/operator/session", (c) => {
    if (!c.env?.localOperator) return c.json({ error: "\u4EC5\u672C\u5730\u64CD\u4F5C\u53F0\u53EF\u521D\u59CB\u5316\u4F1A\u8BDD" }, 403);
    setCookie(c, "island_operator", operatorSecret, { httpOnly: true, sameSite: "Strict", path: "/api/operator", maxAge: 86400 });
    return c.json({ ok: true, warning: "\u672C\u5730\u6F14\u793A\u64CD\u4F5C\u53F0\uFF0C\u8BF7\u52FF\u5F00\u653E\u516C\u7F51" });
  });
  app.use("/api/operator/*", async (c, next) => {
    if (getCookie(c, "island_operator") !== operatorSecret) return c.json({ error: "\u64CD\u4F5C\u53F0\u4F1A\u8BDD\u5931\u6548\uFF0C\u8BF7\u5237\u65B0\u9875\u9762" }, 401);
    await next();
  });
  app.post("/api/operator/feedback-single/:mode/stop", async (c) => {
    const mode = c.req.param("mode"), r = feedbackPilots.find((r2) => r2.read()?.mode === mode);
    if (!r) return c.json({ error: "\u8BD5\u9A8C\u672A\u51C6\u5907" }, 404);
    const b = await c.req.json();
    if (Object.keys(b).some((k) => k !== "reason") || !["timeout", "withdrawal", "revoke"].includes(b.reason)) return c.json({ error: "\u9700\u8981\u663E\u5F0F\u539F\u56E0" }, 400);
    return r.transaction((d) => {
      if (b.reason === "timeout" && now() < Date.parse(d.deadline)) return c.json({ error: "\u5C1A\u672A\u622A\u6B62" }, 409);
      if (d.state.status === "running" && !d.failure) d.failure = b.reason;
      if (b.reason === "revoke") d.revoked = true;
      return c.json({ ok: true, alreadyEnded: d.state.status !== "running", failure: d.failure ?? null });
    });
  });
  app.route("/api/operator/league", leagueRoutes(repo, leagues, now));
  app.get("/api/operator/experiments", async (c) => c.json({ records: await experimentSummaries(), adapterState: "not-connected", notice: "\u6765\u6E90\u7531\u64CD\u4F5C\u8005\u58F0\u660E\uFF0C\u672A\u7ECF\u72EC\u7ACB\u9A8C\u8BC1\uFF1B\u89C4\u5219\u548Cfake\u7ED3\u679C\u4E0D\u662F\u4EBA\u683C\u8BC1\u636E\u3002" }));
  const DEFAULT_ROUND_SECONDS2 = 60;
  const deadlineAt2 = /* @__PURE__ */ __name((seconds) => new Date(now() + seconds * 1e3).toISOString(), "deadlineAt");
  const roundSecondsOf2 = /* @__PURE__ */ __name((m) => m.roundSeconds ?? DEFAULT_ROUND_SECONDS2, "roundSecondsOf");
  const view = /* @__PURE__ */ __name((m) => ({ id: m.id, state: m.state, mode: m.mode, externalIds: m.externalIds, submittedIds: Object.keys(m.pending), deadline: m.deadline, roundSeconds: roundSecondsOf2(m), createdAt: m.createdAt }), "view");
  const settle2 = /* @__PURE__ */ __name((m, force = false) => {
    if (m.state.status !== "running") return false;
    const missing = m.externalIds.filter((id2) => m.state.agents.find((a) => a.id === id2)?.alive && !m.pending[id2]);
    if (missing.length && !force && now() < Date.parse(m.deadline)) return false;
    const actions = demoActions(m.state);
    for (const id2 of m.externalIds) delete actions[id2];
    for (const [id2, p] of Object.entries(m.pending)) actions[id2] = p.action;
    m.state = resolveRound2(m.state, actions, Object.fromEntries(Object.entries(m.pending).map(([id2, p]) => [id2, p.reasonSummary])));
    m.pending = {};
    m.deadline = deadlineAt2(roundSecondsOf2(m));
    return true;
  }, "settle");
  app.get("/api/operator/configs", (c) => c.json({ configs: [...INITIAL_CONFIGS, ...repo.read().configs] }));
  app.post("/api/operator/configs", async (c) => {
    const b = await c.req.json();
    if (typeof b.name !== "string" || !b.name.trim() || b.name.length > 20 || typeof b.text !== "string" || b.text.length > 4e3 || !Object.keys(STRATEGIES).includes(b.strategy)) return c.json({ error: "\u540D\u79F0 1\u201320 \u5B57\u3001\u57F9\u517B\u6587\u672C\u6700\u591A 4000 \u5B57\uFF0C\u5E76\u9009\u62E9\u6709\u6548\u6F14\u793A\u7B56\u7565" }, 400);
    const config = { id: crypto.randomUUID(), name: b.name.trim(), text: b.text, strategy: b.strategy, version: Math.max(1, ...repo.read().configs.filter((x) => x.name === b.name.trim()).map((x) => x.version), ...INITIAL_CONFIGS.filter((x) => x.name === b.name.trim()).map((x) => x.version)) + 1, createdAt: new Date(now()).toISOString() };
    await repo.transaction((d) => {
      d.configs.push(config);
    });
    return c.json({ config }, 201);
  });
  app.post("/api/operator/matches", async (c) => {
    const b = await c.req.json();
    if (typeof b.seed !== "string" || !b.seed.trim() || b.seed.length > 80) return c.json({ error: "\u79CD\u5B50\u9700\u4E3A 1\u201380 \u4E2A\u5B57\u7B26" }, 400);
    if (b.mode !== void 0 && !["demo", "external"].includes(b.mode)) return c.json({ error: "\u65E0\u6548\u6BD4\u8D5B\u6A21\u5F0F" }, 400);
    const all = [...INITIAL_CONFIGS, ...repo.read().configs];
    const configs = b.configIds ? Array.isArray(b.configIds) && b.configIds.length === 4 ? b.configIds.map((id2) => all.find((c2) => c2.id === id2)) : [] : INITIAL_CONFIGS;
    if (configs.length !== 4 || configs.some((c2) => !c2)) return c.json({ error: "\u9700\u8981\u56DB\u4E2A\u5DF2\u4FDD\u5B58\u7684\u914D\u7F6E\u7248\u672C" }, 400);
    const externalIds = b.mode === "external" ? b.externalIds ?? ["a"] : [];
    if (!Array.isArray(externalIds) || externalIds.length > 4 || b.mode === "external" && externalIds.length === 0 || new Set(externalIds).size !== externalIds.length || externalIds.some((id2) => !["a", "b", "c", "d"].includes(id2))) return c.json({ error: "\u65E0\u6548\u7684\u5916\u90E8 Agent \u69FD\u4F4D" }, 400);
    if (b.scenarioId !== void 0 && (typeof b.scenarioId !== "string" || !Object.hasOwn(SCENARIOS, b.scenarioId))) return c.json({ error: "\u672A\u77E5\u6216\u672A\u516C\u5F00\u7684\u573A\u666F\u7248\u672C" }, 400);
    if (b.roundSeconds !== void 0 && (!Number.isInteger(b.roundSeconds) || b.roundSeconds < 1 || b.roundSeconds > 86400)) return c.json({ error: "\u56DE\u5408\u7A97\u53E3\u65E0\u6548" }, 400);
    const state = createGame2(b.seed, configs, b.scenarioId ?? "classic-v1");
    const m = { id: crypto.randomUUID(), initial: structuredClone(state), state, mode: b.mode === "external" ? "external" : "demo", externalIds, pending: {}, receipts: {}, deadline: deadlineAt2(b.roundSeconds ?? DEFAULT_ROUND_SECONDS2), createdAt: new Date(now()).toISOString(), ...Number.isInteger(b.roundSeconds) ? { roundSeconds: b.roundSeconds } : {} };
    const added = await repo.transaction((d) => {
      const cap = checkLiveMatchCapacity(d, now());
      if (!cap.ok) return cap;
      const matchBytes = checkMatchByteCap(m);
      if (!matchBytes.ok) return matchBytes;
      d.matches[m.id] = m;
      return { ok: true };
    });
    if (!added.ok) return c.json({ error: added.error }, added.status);
    return c.json(view(m), 201);
  });
  app.get("/api/operator/matches", (c) => c.json({ matches: Object.values(repo.read().matches).map(view).reverse() }));
  app.get("/api/operator/matches/:id", (c) => {
    const m = repo.read().matches[c.req.param("id")];
    return m ? c.json(view(m)) : c.json({ error: "\u6BD4\u8D5B\u4E0D\u5B58\u5728" }, 404);
  });
  app.post("/api/operator/matches/:id/advance", async (c) => {
    const b = await c.req.json();
    return repo.transaction((d) => {
      const m = d.matches[c.req.param("id")];
      if (!m) return c.json({ error: "\u6BD4\u8D5B\u4E0D\u5B58\u5728" }, 404);
      if (m.state.status !== "running") return c.json({ error: "\u6BD4\u8D5B\u5DF2\u7ECF\u7ED3\u675F" }, 409);
      const outcome = settleWithinLiveCapacity(d, m, now(), () => settle2(m, b.force === true));
      if (!outcome.ok) return c.json({ error: outcome.error }, outcome.status);
      if (!outcome.settled) return c.json({ error: "\u7B49\u5F85\u5916\u90E8 Agent \u63D0\u4EA4\uFF1B\u53EF\u5728\u622A\u6B62\u540E\u63A8\u8FDB\uFF0C\u6216\u660E\u786E\u9009\u62E9\u5F3A\u5236\u7ED3\u7B97" }, 409);
      return c.json(view(m));
    });
  });
  app.get("/api/operator/matches/:id/liquidation", (c) => {
    const m = repo.read().matches[c.req.param("id")];
    return m ? c.json({ items: invoices(m.state) }) : c.json({ error: "\u6BD4\u8D5B\u4E0D\u5B58\u5728" }, 404);
  });
  app.get("/api/operator/matches/:id/export", (c) => {
    const m = repo.read().matches[c.req.param("id")];
    if (!m) return c.json({ error: "\u6BD4\u8D5B\u4E0D\u5B58\u5728" }, 404);
    c.header("Content-Disposition", `attachment; filename="island-${m.id}.json"`);
    return c.json({ format: "island-replay.v1", initial: m.initial, history: m.state.history, final: m.state, source: m.mode === "demo" ? "explicit-rule-strategies" : "mixed-external-agent", warning: "\u89C4\u5219\u7B56\u7565\u4E0D\u4EE3\u8868\u771F\u5B9E\u4EBA\u683C\u6548\u679C\uFF1B\u914D\u7F6E\u6587\u672C\u53EF\u80FD\u542B\u79C1\u4EBA\u5185\u5BB9\uFF0C\u8BF7\u5BA1\u9605\u540E\u5206\u4EAB" });
  });
  app.post("/api/operator/matches/:id/connections", async (c) => {
    const b = await c.req.json();
    const issued = await repo.transaction(async (d) => {
      const m = d.matches[c.req.param("id")];
      if (!m) return { ok: false, status: 404, error: "\u6BD4\u8D5B\u4E0D\u5B58\u5728" };
      if (typeof b.agentId === "string") {
        const seats = checkLiveSeatCapacity(d, now(), { matchId: m.id, agentId: b.agentId });
        if (!seats.ok) return seats;
      }
      return issueConnection(d, m, b.agentId);
    });
    if (!issued.ok) return c.json({ error: issued.error }, issued.status);
    return c.json({ token: issued.token, agentId: issued.agentId, matchId: issued.matchId, warning: "\u4EC5\u663E\u793A\u4E00\u6B21\uFF0C\u8BF7\u4FDD\u5B58\u5728\u73AF\u5883\u53D8\u91CF\uFF0C\u4E0D\u8981\u53D1\u7ED9\u6A21\u578B\u6216\u653E\u5165 Skill" }, 201);
  });
  app.delete("/api/operator/matches/:id/connections/:agentId", async (c) => {
    await repo.transaction((d) => {
      revokeConnection(d, c.req.param("id"), c.req.param("agentId"));
    });
    return c.json({ ok: true });
  });
  app.post("/api/training/agent/enroll", async c => {
    const identity = agentKey(c.req.header("authorization"));
    if (!identity) return c.json({ error: "缺少 Agent 身份密钥。" }, 401);
    const b = await c.req.json().catch(() => null);
    const result = await repo.transaction(data => acceptTrainingInvite(data, b?.invitation, identity, operatorSecret, now()));
    if (!result.ok) return c.json({ error: result.error }, result.status);
    return c.json(result);
  });
  app.use("/api/agent/*", async (c, next) => {
    const response = await handleLeagueAgent(c.req.raw, [leagues.external, leagues["decision-a"], leagues["decision-b"], leagues["feedback-protocol"]], now, c.req.method === "POST" ? await c.req.json() : void 0);
    if (response) return response;
    await next();
  });
  async function auth(header) {
    if (!header?.startsWith("Bearer ")) return;
    const hash2 = await tokenHash(header.slice(7));
    return repo.read().connections.find((x) => x.hash === hash2 && !x.revoked);
  }
  __name(auth, "auth");
  const agentView = /* @__PURE__ */ __name((m, id2) => ({ matchId: m.id, seq: m.state.round, deadline: m.deadline, remainingSeconds: remainingSeconds(m.deadline, now()), submitted: !!m.pending[id2], observation: observe2(m.state, id2) }), "agentView");
  app.get("/api/agent/preview", async (c) => {
    const connection = await auth(c.req.header("authorization"));
    if (!connection) return c.json({ error: "\u53C2\u8D5B\u8FDE\u63A5\u65E0\u6548\u6216\u5DF2\u64A4\u9500" }, 401);
    if (new URL(c.req.url).search) return c.json({ error: "\u9884\u89C8\u4E0D\u63A5\u53D7\u5176\u4ED6\u8EAB\u4EFD\u6216\u573A\u6B21\u53C2\u6570" }, 400);
    const m = repo.read().matches[connection.matchId];
    if (!m) return c.json({ error: "\u6BD4\u8D5B\u4E0D\u5B58\u5728" }, 404);
    return c.json({ protocol: "island.agent-preview.v1", matchId: m.id, seq: m.state.round, preview: actionPreview(observe2(m.state, connection.agentId)) });
  });
  app.get("/api/agent/observe", async (c) => {
    const connection = await auth(c.req.header("authorization"));
    if (!connection) return c.json({ error: "\u53C2\u8D5B\u8FDE\u63A5\u65E0\u6548\u6216\u5DF2\u64A4\u9500" }, 401);
    const after = Number(c.req.query("after") ?? 0), wait = Math.min(15, Math.max(0, Number(c.req.query("wait") ?? 0) || 0));
    const until = Date.now() + wait * 1e3;
    let m;
    do {
      const current = repo.read().matches[connection.matchId];
      if (!current) return c.json({ error: "\u6BD4\u8D5B\u4E0D\u5B58\u5728" }, 404);
      if (current.state.status === "running" && now() >= Date.parse(current.deadline)) {
        const outcome = await repo.transaction((d) => {
          const target = d.matches[connection.matchId];
          if (!target) return { ok: false, status: 404, error: "\u6BD4\u8D5B\u4E0D\u5B58\u5728" };
          return settleWithinLiveCapacity(d, target, now(), () => settle2(target));
        });
        if (!outcome.ok) return c.json({ error: outcome.error }, outcome.status);
      }
      m = repo.read().matches[connection.matchId];
      if (!m) return c.json({ error: "\u6BD4\u8D5B\u4E0D\u5B58\u5728" }, 404);
      if (m.state.round !== after || m.state.status !== "running" || Date.now() >= until) break;
      await new Promise((r) => setTimeout(r, 250));
    } while (true);
    return c.json(agentView(m, connection.agentId));
  });
  app.post("/api/agent/action", async (c) => {
    const connection = await auth(c.req.header("authorization"));
    if (!connection) return c.json({ error: "\u53C2\u8D5B\u8FDE\u63A5\u65E0\u6548\u6216\u5DF2\u64A4\u9500" }, 401);
    const b = await c.req.json();
    if (typeof b.idempotencyKey !== "string" || b.idempotencyKey.length < 1 || b.idempotencyKey.length > 120 || typeof b.reasonSummary !== "string" || b.reasonSummary.length > 240 || !Number.isSafeInteger(b.seq) || b.matchId !== connection.matchId) return c.json({ error: "\u9700\u8981\u5339\u914D\u7684 matchId\u3001\u6574\u6570 seq\u3001\u5E42\u7B49\u952E\u53CA\u4E0D\u8D85\u8FC7 240 \u5B57\u7684\u7406\u7531\u6458\u8981" }, 400);
    const fingerprint = JSON.stringify({ seq: b.seq, action: b.action, reasonSummary: b.reasonSummary });
    return repo.transaction((d) => {
      const m = d.matches[connection.matchId];
      const key = `${connection.agentId}:${b.idempotencyKey}`;
      const receipt = m.receipts[key];
      if (receipt) {
        if (receipt.fingerprint !== fingerprint) return c.json({ error: "\u540C\u4E00\u5E42\u7B49\u952E\u4E0D\u80FD\u63D0\u4EA4\u4E0D\u540C\u5185\u5BB9" }, 409);
        return c.json({ accepted: true, duplicate: true, acceptedSeq: receipt.round, ...agentView(m, connection.agentId) });
      }
      if (m.state.status !== "running") return c.json({ error: "\u6BD4\u8D5B\u5DF2\u7ECF\u7ED3\u675F" }, 409);
      if (now() >= Date.parse(m.deadline)) {
        const late = settleWithinLiveCapacity(d, m, now(), () => settle2(m));
        if (!late.ok) return c.json({ error: late.error }, late.status);
        return c.json({ error: "\u8BE5\u56DE\u5408\u5DF2\u622A\u6B62\uFF0C\u8BF7\u91CD\u65B0\u89C2\u5BDF" }, 409);
      }
      if (b.seq !== m.state.round) return c.json({ error: "\u52A8\u4F5C\u5E8F\u53F7\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u91CD\u65B0\u89C2\u5BDF" }, 409);
      if (m.pending[connection.agentId]) return c.json({ error: "\u672C\u56DE\u5408\u5DF2\u9501\u5B9A\u52A8\u4F5C" }, 409);
      const error = validateAction(m.state, connection.agentId, b.action);
      if (error) return c.json({ error }, 400);
      m.pending[connection.agentId] = { action: b.action, reasonSummary: b.reasonSummary, key: b.idempotencyKey };
      m.receipts[key] = { fingerprint, round: b.seq };
      const submitted = settleWithinLiveCapacity(d, m, now(), () => settle2(m));
      if (!submitted.ok) return c.json({ error: submitted.error }, submitted.status);
      return c.json({ accepted: true, duplicate: false, acceptedSeq: b.seq, ...agentView(m, connection.agentId) });
    });
  });
  app.notFound((c) => c.json({ error: "\u63A5\u53E3\u4E0D\u5B58\u5728" }, 404));
  return app;
}
__name(createApp, "createApp");

// ../claw-world-island/src/api/user-routes.ts
function cookieOptions(secure, maxAge) {
  return { httpOnly: true, sameSite: "Strict", path: "/api", maxAge, secure };
}
__name(cookieOptions, "cookieOptions");
function jsonError(c, error, status) {
  return c.json({ error }, status);
}
__name(jsonError, "jsonError");
function cookieValue(header, name) {
  if (!header) return void 0;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return void 0;
}
__name(cookieValue, "cookieValue");
function createUserApp(options) {
  const now = options.now ?? Date.now;
  const app = new Hono3();
  app.use("/api/*", bodyLimit({ maxSize: 65536, onError: /* @__PURE__ */ __name((c) => c.json({ error: "\u8BF7\u6C42\u4F53\u8FC7\u5927" }, 413), "onError") }));
  app.use("/api/*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    c.header("X-Content-Type-Options", "nosniff");
    if (c.req.method === "POST") {
      try {
        const b = await c.req.json();
        if (!b || typeof b !== "object" || Array.isArray(b)) return c.json({ error: "\u8BF7\u6C42\u4F53\u5FC5\u987B\u662F JSON \u5BF9\u8C61" }, 400);
      } catch {
        return c.json({ error: "JSON \u683C\u5F0F\u9519\u8BEF" }, 400);
      }
    }
    await next();
  });
  function setBrowserCookie(c, raw) {
    setCookie(c, BROWSER_COOKIE, raw, cookieOptions(!!c.env?.secureCookies, BROWSER_TTL_SECONDS));
  }

  // An ordinary browser owns only the matches associated with its random capability.
  // For an authenticated pre-redesign browser, exchange its still-valid session for
  // a new capability on the same owner without extending or replacing the old session.
  async function identifyBrowser(c, initialize) {
    const header = c.req.header("cookie");
    const raw = cookieValue(header, BROWSER_COOKIE);
    if (raw && /^[A-Za-z0-9_-]{43}$/.test(raw)) return "browser:" + await tokenHash(raw);
    const legacy = cookieValue(header, SESSION_COOKIE);
    const migrated = raw && /^m\.[a-f0-9]{64}$/.test(raw);
    if (migrated || legacy) {
      const accounts = ensureAccounts(options.repo.read());
      if (migrated) {
        const record = await findSession(accounts, raw, now);
        if (record && accounts.users[record.userId]) return record.userId;
      }
      const session = legacy && await findSession(accounts, legacy, now);
      if (session && accounts.users[session.userId]) {
        if (!initialize) return session.userId;
        const next = "m." + await tokenHash("island-browser-migration-v1:" + legacy);
        const hash = await tokenHash(next);
        const owner = await options.repo.transaction(async (data) => {
          const persisted = ensureAccounts(data);
          const valid = await findSession(persisted, legacy, now);
          if (!valid || !persisted.users[valid.userId]) return null;
          const at = now();
          for (const [key, row] of Object.entries(persisted.sessions)) {
            if (expiryMs(row.expiresAt) <= at) delete persisted.sessions[key];
          }
          persisted.sessions[hash] = {
            hash, userId: valid.userId, createdAt: new Date(at).toISOString(),
            expiresAt: new Date(at + BROWSER_TTL_SECONDS * 1000).toISOString()
          };
          const cap = checkAccountsByteCap(data);
          if (!cap.ok) {
            delete persisted.sessions[hash];
            return null;
          }
          return valid.userId;
        });
        if (owner) {
          setBrowserCookie(c, next);
          return owner;
        }
        // A full legacy store can still serve the currently valid session.
        const current = await findSession(ensureAccounts(options.repo.read()), legacy, now);
        if (current) return current.userId;
      }
    }
    if (!initialize) return null;
    const token = randomToken();
    setBrowserCookie(c, token);
    return "browser:" + await tokenHash(token);
  }

  app.post("/api/user/browser", async (c) => {
    await identifyBrowser(c, true);
    return c.json({ ok: true });
  });
  app.use("/api/user/*", async (c, next) => {
    const owner = await identifyBrowser(c, false);
    if (!owner) {
      const path = c.req.path;
      if (path === "/api/user/matches" && c.req.method === "GET") return c.json({ matches: [] });
      if (path === "/api/user/matches" && c.req.method === "POST") {
        return c.json({ error: "请允许此站点保存浏览器数据，再创建训练局。", code: "browser_required" }, 428);
      }
      if (path !== "/api/user/configs") return c.json({ error: "比赛不存在" }, 404);
    }
    c.set("userId", owner);
    await next();
  });
  app.get("/api/user/configs", (c) => c.json({ configs: INITIAL_CONFIGS }));
  app.post("/api/user/matches", async (c) => {
    const userId = c.get("userId");
    const body = await c.req.json();
    const created = await options.repo.transaction((data) => {
      const accounts = ensureAccounts(data);
      if (ownedMatchIds(accounts, userId).length >= MAX_USER_MATCHES) {
        return { ok: false, status: 400, error: "\u5DF2\u8FBE\u5230\u4E2A\u4EBA\u8BAD\u7EC3\u5C40\u6570\u91CF\u4E0A\u9650" };
      }
      const cap = checkLiveMatchCapacity(data, now());
      if (!cap.ok) return cap;
      const built = createTrainingMatch(data, body, now());
      if (!built.ok) return built;
      const matchBytes = checkMatchByteCap(built.match);
      if (!matchBytes.ok) return matchBytes;
      data.matches[built.match.id] = built.match;
      accounts.matchOwners[built.match.id] = userId;
      return { ok: true, match: built.match };
    });
    if (!created.ok) return jsonError(c, created.error, created.status);
    return c.json(viewMatch(created.match), 201);
  });
  app.get("/api/user/matches", (c) => {
    const userId = c.get("userId");
    const data = options.repo.read();
    const accounts = ensureAccounts(data);
    const matches = ownedMatchIds(accounts, userId).map((id2) => data.matches[id2]).filter(Boolean).map(viewMatch).sort((a, b) => a.createdAt < b.createdAt ? 1 : -1);
    return c.json({ matches });
  });
  function ownedMatch(userId, id2) {
    const data = options.repo.read();
    const accounts = ensureAccounts(data);
    if (accounts.matchOwners[id2] !== userId) return void 0;
    return data.matches[id2];
  }
  __name(ownedMatch, "ownedMatch");
  function seatProgress(data, match) {
    const progress = Object.fromEntries(match.externalIds.map((seat) => [seat, { issued: false, lastAcceptedRound: null }]));
    for (const connection of data.connections) {
      if (connection.matchId === match.id && !connection.revoked && Object.hasOwn(progress, connection.agentId)) {
        progress[connection.agentId].issued = true;
      }
    }
    for (const [key, receipt] of Object.entries(match.receipts ?? {})) {
      const seat = key.split(":", 1)[0];
      if (Object.hasOwn(progress, seat) && Number.isSafeInteger(receipt.round)) {
        progress[seat].lastAcceptedRound = Math.max(progress[seat].lastAcceptedRound ?? 0, receipt.round);
      }
    }
    return progress;
  }
  app.get("/api/user/matches/:id/seat-status", (c) => {
    const data = options.repo.read();
    const id = c.req.param("id");
    if (ensureAccounts(data).matchOwners[id] !== c.get("userId") || !data.matches[id]) return c.json({ error: "比赛不存在" }, 404);
    const match = data.matches[id];
    return c.json({ id, status: match.state.status, seats: seatProgress(data, match) });
  });
  app.get("/api/user/matches/:id", (c) => {
    const match2 = ownedMatch(c.get("userId"), c.req.param("id"));
    return match2 ? c.json(viewMatch(match2)) : c.json({ error: "\u6BD4\u8D5B\u4E0D\u5B58\u5728" }, 404);
  });
  app.get("/api/user/matches/:id/export", (c) => {
    const match2 = ownedMatch(c.get("userId"), c.req.param("id"));
    if (!match2) return c.json({ error: "\u6BD4\u8D5B\u4E0D\u5B58\u5728" }, 404);
    c.header("Content-Disposition", `attachment; filename="island-${match2.id}.json"`);
    return c.json(replayExport(match2));
  });
  app.get("/api/user/matches/:id/liquidation", (c) => {
    const match2 = ownedMatch(c.get("userId"), c.req.param("id"));
    return match2 ? c.json({ items: invoices(match2.state) }) : c.json({ error: "\u6BD4\u8D5B\u4E0D\u5B58\u5728" }, 404);
  });
  app.delete("/api/user/matches/:id", async (c) => {
    const userId = c.get("userId");
    const result = await options.repo.transaction((data) => deleteOwnedTrainingMatch(data, userId, c.req.param("id")));
    if (!result.ok) return jsonError(c, result.error, result.status);
    return c.json({ ok: true });
  });
  app.post("/api/user/matches/:id/connections", async (c) => {
    const userId = c.get("userId");
    const body = await c.req.json();
    const issued = await options.repo.transaction(async (data) => {
      const accounts = ensureAccounts(data);
      const id2 = c.req.param("id");
      if (accounts.matchOwners[id2] !== userId) return { ok: false, status: 404, error: "\u6BD4\u8D5B\u4E0D\u5B58\u5728" };
      const match2 = data.matches[id2];
      if (!match2) return { ok: false, status: 404, error: "\u6BD4\u8D5B\u4E0D\u5B58\u5728" };
      if (typeof body.agentId === "string") {
        if (body.replaceExisting === false && data.connections.some((row) => row.matchId === id2 && row.agentId === body.agentId && !row.revoked)) {
          return { ok: false, status: 409, error: "该席位已签发。请刷新状态后再决定是否重新签发。" };
        }
        const seats = checkLiveSeatCapacity(data, now(), { matchId: match2.id, agentId: body.agentId });
        if (!seats.ok) return seats;
      }
      if (body.invitation === true) return trainingInvite(data, match2, body.agentId, now());
      return issueConnection(data, match2, body.agentId);
    });
    if (!issued.ok) return jsonError(c, issued.error, issued.status);
    if (issued.invitation) return c.json(issued, 201);
    return c.json({
      token: issued.token,
      agentId: issued.agentId,
      matchId: issued.matchId,
      warning: "\u4EC5\u663E\u793A\u4E00\u6B21\uFF0C\u8BF7\u4FDD\u5B58\u5728\u672C\u5730\u51ED\u636E\u6587\u4EF6\uFF0C\u4E0D\u8981\u53D1\u7ED9\u6A21\u578B\u6216\u653E\u5165 Skill"
    }, 201);
  });
  app.delete("/api/user/matches/:id/connections/:agentId", async (c) => {
    const userId = c.get("userId");
    const result = await options.repo.transaction((data) => {
      const accounts = ensureAccounts(data);
      const id2 = c.req.param("id");
      if (accounts.matchOwners[id2] !== userId || !data.matches[id2]) return false;
      revokeConnection(data, id2, c.req.param("agentId"));
      return true;
    });
    return result ? c.json({ ok: true }) : c.json({ error: "\u6BD4\u8D5B\u4E0D\u5B58\u5728" }, 404);
  });
  app.notFound((c) => c.json({ error: "\u63A5\u53E3\u4E0D\u5B58\u5728" }, 404));
  return app;
}
__name(createUserApp, "createUserApp");

// ../claw-world-island/src/api/cloud-app.ts
var CLOUD_OPERATOR_SESSION_WARNING = "\u8FD9\u662F\u5DF2\u9274\u6743\u7684\u516C\u7F51\u6D4B\u8BD5\u7248\u64CD\u4F5C\u53F0\uFF0C\u4E0D\u662F\u6B63\u5F0F\u5B8C\u6574\u8D5B\u5B63\u4E0A\u7EBF\u3002\u987B\u6301\u6709\u7BA1\u7406\u4EE4\u724C\uFF1B\u8D5B\u5B63\u5199\u5165\u3001experiments \u4E0E feedback-single \u672A\u5F00\u653E\u3002\u6B64\u63D0\u793A\u4E0D\u662F\u53D6\u6D88\u9274\u6743\u7684\u7406\u7531\u3002";
function json(data, status, https = false) {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  applySecurityHeaders(headers, { https });
  return new Response(JSON.stringify(data), { status, headers });
}
__name(json, "json");
function cloudReply(response, url) {
  return withSecurityHeaders(hardenCookie(response, url), { https: url.protocol === "https:" });
}
__name(cloudReply, "cloudReply");
function cookieValue2(header, name) {
  if (!header) return void 0;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return void 0;
}
__name(cookieValue2, "cookieValue");
function withOriginAndCookie(request, originRewrite, cookie) {
  const headers = new Headers(request.headers);
  if (request.headers.get("origin")) headers.set("Origin", originRewrite);
  if (cookie) headers.set("Cookie", cookie);
  return new Request(request, { headers });
}
__name(withOriginAndCookie, "withOriginAndCookie");
function hardenCookie(response, url) {
  if (url.protocol !== "https:") return response;
  const set = response.headers.get("set-cookie");
  if (!set || /;\s*secure/i.test(set)) return response;
  const headers = new Headers(response.headers);
  headers.set("Set-Cookie", set + "; Secure");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
__name(hardenCookie, "hardenCookie");
async function withCloudSessionWarning(response) {
  if (response.status !== 200) return response;
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) return response;
  const text = await response.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return new Response(text, { status: response.status, statusText: response.statusText, headers: response.headers });
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return new Response(text, { status: response.status, statusText: response.statusText, headers: response.headers });
  }
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  return new Response(JSON.stringify({ ...parsed, warning: CLOUD_OPERATOR_SESSION_WARNING }), {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}
__name(withCloudSessionWarning, "withCloudSessionWarning");
function limiterSafe2(fn) {
  try {
    return { ok: true, value: fn() };
  } catch {
    return { ok: false };
  }
}
__name(limiterSafe2, "limiterSafe");
function createCloudApp(options) {
  const inner = createApp(options);
  const limiter = options.limiter ?? new SlidingWindowLimiter();
  const cloudSlice = options.cloudSlice !== false;
  const users = createUserApp({ repo: options.repo, now: options.now });
  const app = new Hono3();
  app.all("*", async (c) => {
    const request = c.req.raw;
    const url = new URL(request.url);
    const path = url.pathname;
    const islandPath = path === "/api" || path.startsWith("/api/") || path === "/skill.md";
    if (!islandPath) return inner.fetch(request);
    const origin = request.headers.get("origin") ?? void 0;
    if (!originAllowed({ deployment: "cloud", origin, requestUrl: request.url, allowedOrigins: options.allowedOrigins })) {
      return json({ error: "\u6765\u6E90\u4E0D\u88AB\u5141\u8BB8" }, 403, url.protocol === "https:");
    }
    const key = rateLimitKey({
      authorization: request.headers.get("authorization") ?? void 0,
      cookie: cookieValue2(request.headers.get("cookie"), "island_operator"),
      connectingIp: options.connectingIp?.(request) ?? ""
    });
    const allowed = limiterSafe2(() => limiter.allow(key));
    if (!allowed.ok) return json({ error: "\u670D\u52A1\u6682\u65F6\u4E0D\u53EF\u7528" }, 503, url.protocol === "https:");
    if (!allowed.value) {
      const retry = limiterSafe2(() => limiter.retryAfterSeconds(key));
      const retryAfter = String((retry.ok ? retry.value : 0) || 1);
      const denied = json({ error: "\u8BF7\u6C42\u8FC7\u4E8E\u9891\u7E41" }, 429, url.protocol === "https:");
      const headers = new Headers(denied.headers);
      headers.set("Retry-After", retryAfter);
      return new Response(denied.body, { status: 429, headers });
    }
    if (cloudSlice && isCloudSliceBlockedPath(request.method, path)) {
      return json(CLOUD_SLICE_UNAVAILABLE, 501, url.protocol === "https:");
    }
    if (path === "/api/auth" || path.startsWith("/api/auth/")) {
      return json({ error: "此接口已停用" }, 410, url.protocol === "https:");
    }
    if (path === "/api/user" || path.startsWith("/api/user/")) {
      const mutating = request.method !== "GET" && request.method !== "HEAD" && request.method !== "OPTIONS";
      if (mutating && !origin) return json({ error: "\u6765\u6E90\u4E0D\u88AB\u5141\u8BB8" }, 403, url.protocol === "https:");
      return cloudReply(await users.fetch(request, {
        secureCookies: url.protocol === "https:"
      }), url);
    }
    const bearerOk = operatorAuthorized({
      deployment: "cloud",
      cookie: void 0,
      operatorSecret: options.operatorSecret,
      authorization: request.headers.get("authorization") ?? void 0,
      operatorBearer: options.operatorBearer
    });
    if (path === "/api/operator/storage-status" && request.method === "GET") {
      const cookieOk = operatorAuthorized({
        deployment: "cloud",
        cookie: cookieValue2(request.headers.get("cookie"), "island_operator"),
        operatorSecret: options.operatorSecret,
        authorization: request.headers.get("authorization") ?? void 0,
        operatorBearer: options.operatorBearer
      });
      if (!bearerOk && !cookieOk) return json({ error: "\u64CD\u4F5C\u53F0\u672A\u6388\u6743" }, 403, url.protocol === "https:");
      if (!options.storageSnapshot) return json({ error: "\u5F53\u524D\u8FD0\u884C\u65F6\u672A\u63D0\u4F9B\u5B58\u50A8\u5FEB\u7167", code: "snapshot_unavailable" }, 501, url.protocol === "https:");
      const snapshot = await options.storageSnapshot();
      return json(snapshot, 200, url.protocol === "https:");
    }
    if (path === "/api/operator/session" && request.method === "POST") {
      if (!options.operatorBearer) return json({ error: "\u8FDC\u7A0B\u64CD\u4F5C\u53F0\u672A\u914D\u7F6E" }, 403, url.protocol === "https:");
      if (!bearerOk) return json({ error: "\u64CD\u4F5C\u53F0\u672A\u6388\u6743" }, 403, url.protocol === "https:");
      const forwarded2 = withOriginAndCookie(request, "http://127.0.0.1:8787");
      return withCloudSessionWarning(cloudReply(await inner.fetch(forwarded2, { localOperator: true }), url));
    }
    let cookie;
    if (path.startsWith("/api/operator/") && bearerOk) {
      cookie = "island_operator=" + options.operatorSecret;
    }
    const forwarded = withOriginAndCookie(request, "http://127.0.0.1:8787", cookie);
    return cloudReply(await inner.fetch(forwarded), url);
  });
  return app;
}
__name(createCloudApp, "createCloudApp");

// ../claw-world-island/src/api/auth-limiter.ts
var AUTH_LIMITER_TTL_MS = 60 * 6e4;
var AUTH_LIMITER_MAX_ROWS = 32768;
var AUTH_HITS_TABLE = "auth_limiter_hits";
var SITE_HITS_TABLE = "site_limiter_hits";
var SITE_LIMITER_TTL_MS = 12e4;
var SITE_LIMITER_MAX_ROWS = 32768;
var HIT_TABLES = /* @__PURE__ */ new Set([AUTH_HITS_TABLE, SITE_HITS_TABLE]);
var KEY_HASH_PREFIX = "auth-limiter-v1";
function assertHitTable(name) {
  if (!HIT_TABLES.has(name)) throw new Error("unsupported hit table");
  return name;
}
__name(assertHitTable, "assertHitTable");
function hashLimiterKey(kind, key) {
  return bytesToHex(sha2562(new TextEncoder().encode(KEY_HASH_PREFIX + "|" + kind + "|" + key)));
}
__name(hashLimiterKey, "hashLimiterKey");
function asSqlExec(storage2) {
  return {
    exec(query, ...bindings) {
      const cursor = storage2.exec(query, ...bindings);
      return { toArray: /* @__PURE__ */ __name(() => cursor.toArray(), "toArray") };
    }
  };
}
__name(asSqlExec, "asSqlExec");
var SqlHitStore = class {
  constructor(sql, transaction = (fn) => fn(), table = AUTH_HITS_TABLE) {
    this.sql = sql;
    this.transaction = transaction;
    this.table = assertHitTable(table);
    this.ensureSchema();
  }
  sql;
  transaction;
  static {
    __name(this, "SqlHitStore");
  }
  table;
  ensureSchema() {
    const table = this.table;
    this.sql.exec(
      `CREATE TABLE IF NOT EXISTS ${table} (kind TEXT NOT NULL, key_hash TEXT NOT NULL, ts INTEGER NOT NULL)`
    );
    this.sql.exec(
      `CREATE INDEX IF NOT EXISTS ${table}_lookup ON ${table} (kind, key_hash, ts)`
    );
    this.sql.exec(
      `CREATE INDEX IF NOT EXISTS ${table}_ts ON ${table} (ts)`
    );
  }
  list(kind, keyHash, start) {
    const rows = this.sql.exec(
      `SELECT ts FROM ${this.table} WHERE kind = ? AND key_hash = ? AND ts > ? ORDER BY ts ASC`,
      kind,
      keyHash,
      start
    ).toArray();
    return rows.map((r) => Number(r.ts));
  }
  append(kind, keyHash, at) {
    this.sql.exec(`INSERT INTO ${this.table} (kind, key_hash, ts) VALUES (?, ?, ?)`, kind, keyHash, at);
  }
  prune(expiredAtOrBefore, maxRows) {
    this.sql.exec(`DELETE FROM ${this.table} WHERE ts <= ?`, expiredAtOrBefore);
    const count = this.rowCount();
    if (count > maxRows) {
      const overflow = count - maxRows;
      this.sql.exec(
        `DELETE FROM ${this.table} WHERE rowid IN (SELECT rowid FROM ${this.table} ORDER BY ts ASC, rowid ASC LIMIT ?)`,
        overflow
      );
    }
  }
  rowCount() {
    const row = this.sql.exec(`SELECT COUNT(*) AS n FROM ${this.table}`).toArray()[0];
    return Number(row?.n ?? 0);
  }
  run(fn) {
    return this.transaction(fn);
  }
};
var AuthWindowLimiter = class {
  constructor(store, kind, windowMs, max, maxRows = AUTH_LIMITER_MAX_ROWS, ttlMs = AUTH_LIMITER_TTL_MS) {
    this.store = store;
    this.kind = kind;
    this.windowMs = windowMs;
    this.max = max;
    this.maxRows = maxRows;
    this.ttlMs = ttlMs;
  }
  store;
  kind;
  windowMs;
  max;
  maxRows;
  ttlMs;
  static {
    __name(this, "AuthWindowLimiter");
  }
  allow(key, at = Date.now()) {
    return this.mutate(key, at, true);
  }
  record(key, at = Date.now()) {
    this.mutate(key, at, false);
  }
  retryAfterSeconds(key, at = Date.now()) {
    const hash2 = hashLimiterKey(this.kind, key);
    const start = at - this.windowMs;
    this.store.prune(at - this.ttlMs, this.maxRows);
    const next = this.store.list(this.kind, hash2, start);
    if (next.length < this.max) return 0;
    return Math.max(1, Math.ceil((next[0] + this.windowMs - at) / 1e3));
  }
  isLimited(key, at = Date.now()) {
    return this.retryAfterSeconds(key, at) > 0;
  }
  mutate(key, at, refuseIfFull) {
    const hash2 = hashLimiterKey(this.kind, key);
    const start = at - this.windowMs;
    return this.store.run(() => {
      this.store.prune(at - this.ttlMs, this.maxRows);
      const next = this.store.list(this.kind, hash2, start);
      if (refuseIfFull && next.length >= this.max) return false;
      this.store.append(this.kind, hash2, at);
      this.store.prune(at - this.ttlMs, this.maxRows);
      return true;
    });
  }
};

// ../claw-world-island/src/api/store.ts
var MemoryRepository = class {
  static {
    __name(this, "MemoryRepository");
  }
  data = { matches: {}, configs: [], connections: [] };
  queue = Promise.resolve();
  read() {
    return structuredClone(this.data);
  }
  async persist(_data) {
  }
  transaction(fn) {
    const run = this.queue.then(async () => {
      const next = structuredClone(this.data);
      const result = await fn(next);
      await this.persist(next);
      this.data = next;
      return result;
    });
    this.queue = run.catch(() => {
    });
    return run;
  }
};

// ../claw-world-island/src/api/persistent-store.ts
var PersistentRepository = class extends MemoryRepository {
  constructor(adapter) {
    super();
    this.adapter = adapter;
  }
  adapter;
  static {
    __name(this, "PersistentRepository");
  }
  async restore() {
    const loaded = await this.adapter.load();
    if (loaded && loaded.matches && loaded.configs && loaded.connections) this.data = loaded;
  }
  async persist(data) {
    await this.adapter.save(data, this.data);
  }
};

// ../claw-world-island/src/api/split-sql-store.ts
var ISLAND_SCHEMA_VERSION = 2;
function emptyData() {
  return { matches: {}, configs: [], connections: [] };
}
__name(emptyData, "emptyData");
var SplitSqlAdapter = class {
  constructor(sql, transaction) {
    this.sql = sql;
    this.transaction = transaction;
    this.ensureSchema();
  }
  sql;
  transaction;
  static {
    __name(this, "SplitSqlAdapter");
  }
  ensureSchema() {
    this.sql.exec("CREATE TABLE IF NOT EXISTS island_state (id INTEGER PRIMARY KEY CHECK (id = 1), payload TEXT NOT NULL)");
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS island_schema (id INTEGER PRIMARY KEY CHECK (id = 1), version INTEGER NOT NULL, island_state_frozen INTEGER NOT NULL, migrated_at TEXT, accounts INTEGER NOT NULL, matches INTEGER NOT NULL, connections INTEGER NOT NULL)"
    );
    this.sql.exec("CREATE TABLE IF NOT EXISTS island_accounts (id INTEGER PRIMARY KEY CHECK (id = 1), payload TEXT NOT NULL)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS island_core (id INTEGER PRIMARY KEY CHECK (id = 1), payload TEXT NOT NULL)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS island_matches (id TEXT PRIMARY KEY, payload TEXT NOT NULL)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS island_connections (hash TEXT PRIMARY KEY, match_id TEXT NOT NULL, payload TEXT NOT NULL)");
  }
  schemaMeta() {
    const row = this.sql.exec("SELECT version, island_state_frozen, migrated_at, accounts, matches, connections FROM island_schema WHERE id = 1").toArray()[0];
    if (!row) return null;
    return {
      version: Number(row.version),
      islandStateFrozen: Number(row.island_state_frozen) === 1,
      migratedAt: row.migrated_at ?? null,
      accounts: Number(row.accounts),
      matches: Number(row.matches),
      connections: Number(row.connections)
    };
  }
  load() {
    return this.transaction(() => {
      this.ensureSchema();
      const meta = this.schemaMeta();
      if (!meta || meta.version < ISLAND_SCHEMA_VERSION) {
        const legacy = this.loadLegacy();
        if (legacy) {
          this.writeSplit(legacy);
          this.writeMeta({
            version: ISLAND_SCHEMA_VERSION,
            islandStateFrozen: false,
            migratedAt: (/* @__PURE__ */ new Date()).toISOString(),
            accounts: legacy.accounts ? Object.keys(legacy.accounts.users).length : 0,
            matches: Object.keys(legacy.matches).length,
            connections: legacy.connections.length
          });
          return structuredClone(legacy);
        }
        if (!meta) return null;
      }
      return this.loadSplit();
    });
  }
  save(data, previous) {
    this.transaction(() => {
      this.ensureSchema();
      const meta = this.schemaMeta();
      if (!meta || meta.version < ISLAND_SCHEMA_VERSION) {
        const legacy = this.loadLegacy() ?? emptyData();
        this.writeSplit(legacy);
        this.writeMeta({
          version: ISLAND_SCHEMA_VERSION,
          islandStateFrozen: false,
          migratedAt: (/* @__PURE__ */ new Date()).toISOString(),
          accounts: legacy.accounts ? Object.keys(legacy.accounts.users).length : 0,
          matches: Object.keys(legacy.matches).length,
          connections: legacy.connections.length
        });
      }
      this.writeSplit(data, previous);
      const frozen = this.schemaMeta()?.islandStateFrozen === true;
      if (!frozen) {
        const snapshot = JSON.stringify(data);
        const bytes = new TextEncoder().encode(snapshot).length;
        if (bytes <= HARD_MAX_STATE_BYTES) {
          this.sql.exec("INSERT OR REPLACE INTO island_state (id, payload) VALUES (1, ?)", snapshot);
        } else {
          this.sql.exec("UPDATE island_schema SET island_state_frozen = 1 WHERE id = 1");
        }
      }
      this.writeMeta({
        version: ISLAND_SCHEMA_VERSION,
        islandStateFrozen: this.schemaMeta()?.islandStateFrozen === true,
        migratedAt: this.schemaMeta()?.migratedAt ?? (/* @__PURE__ */ new Date()).toISOString(),
        accounts: data.accounts ? Object.keys(data.accounts.users).length : 0,
        matches: Object.keys(data.matches).length,
        connections: data.connections.length
      });
    });
  }
  entityPayloadBytes(data) {
    const current = data ?? this.loadSplit();
    if (!current) return 0;
    return statePayloadBytes(current.accounts ?? {}) + statePayloadBytes({ configs: current.configs }) + Object.values(current.matches).reduce((sum, m) => sum + statePayloadBytes(m), 0) + current.connections.reduce((sum, row) => sum + statePayloadBytes(row), 0);
  }
  loadLegacy() {
    const row = this.sql.exec("SELECT payload FROM island_state WHERE id = 1").toArray()[0];
    if (!row?.payload) return null;
    const parsed = JSON.parse(row.payload);
    if (!parsed || !parsed.matches || !parsed.configs || !parsed.connections) return null;
    return parsed;
  }
  loadSplit() {
    const accountsRow = this.sql.exec("SELECT payload FROM island_accounts WHERE id = 1").toArray()[0];
    const coreRow = this.sql.exec("SELECT payload FROM island_core WHERE id = 1").toArray()[0];
    const matchRows = this.sql.exec("SELECT id, payload FROM island_matches").toArray();
    const connectionRows = this.sql.exec("SELECT payload FROM island_connections").toArray();
    const core = coreRow?.payload ? JSON.parse(coreRow.payload) : { configs: [] };
    const data = {
      matches: {},
      configs: Array.isArray(core.configs) ? core.configs : [],
      connections: connectionRows.map((row) => JSON.parse(row.payload))
    };
    if (accountsRow?.payload) {
      data.accounts = JSON.parse(accountsRow.payload);
    }
    for (const row of matchRows) {
      data.matches[row.id] = JSON.parse(row.payload);
    }
    return data;
  }
  writeSplit(data, previous) {
    const accountsPayload = JSON.stringify(data.accounts ?? {});
    const prevAccounts = previous ? JSON.stringify(previous.accounts ?? {}) : void 0;
    assertRowPersistable(accountsPayload, prevAccounts ? new TextEncoder().encode(prevAccounts).length : void 0);
    this.sql.exec("INSERT OR REPLACE INTO island_accounts (id, payload) VALUES (1, ?)", accountsPayload);
    const corePayload = JSON.stringify({ configs: data.configs });
    this.sql.exec("INSERT OR REPLACE INTO island_core (id, payload) VALUES (1, ?)", corePayload);
    const keep = new Set(Object.keys(data.matches));
    const existing = this.sql.exec("SELECT id FROM island_matches").toArray().map((r) => r.id);
    for (const id2 of existing) {
      if (!keep.has(id2)) this.sql.exec("DELETE FROM island_matches WHERE id = ?", id2);
    }
    for (const [id2, match2] of Object.entries(data.matches)) {
      const payload = JSON.stringify(match2);
      const prev = previous?.matches[id2] ? JSON.stringify(previous.matches[id2]) : void 0;
      assertRowPersistable(payload, prev ? new TextEncoder().encode(prev).length : void 0);
      this.sql.exec("INSERT OR REPLACE INTO island_matches (id, payload) VALUES (?, ?)", id2, payload);
    }
    const keepHash = new Set(data.connections.map((row) => row.hash));
    const existingHashes = this.sql.exec("SELECT hash FROM island_connections").toArray().map((r) => r.hash);
    for (const hash2 of existingHashes) {
      if (!keepHash.has(hash2)) this.sql.exec("DELETE FROM island_connections WHERE hash = ?", hash2);
    }
    for (const row of data.connections) {
      const payload = JSON.stringify(row);
      this.sql.exec("INSERT OR REPLACE INTO island_connections (hash, match_id, payload) VALUES (?, ?, ?)", row.hash, row.matchId, payload);
    }
  }
  writeMeta(meta) {
    this.sql.exec(
      "INSERT OR REPLACE INTO island_schema (id, version, island_state_frozen, migrated_at, accounts, matches, connections) VALUES (1, ?, ?, ?, ?, ?, ?)",
      meta.version,
      meta.islandStateFrozen ? 1 : 0,
      meta.migratedAt,
      meta.accounts,
      meta.matches,
      meta.connections
    );
  }
};

// ../claw-world-island/src/api/storage-snapshot.ts
function redactedInventory(data, extra) {
  const accounts = data.accounts;
  const at = extra?.at ?? Date.now();
  const live = liveCapacitySnapshot(data, at);
  const assembled = statePayloadBytes(data);
  return {
    users: accounts ? Object.keys(accounts.users).length : 0,
    matches: Object.keys(data.matches).length,
    connections: data.connections.length,
    accountSessions: accounts ? Object.keys(accounts.sessions).length : 0,
    hasAccounts: !!accounts,
    payloadBytes: assembled,
    entityPayloadBytes: extra?.entityPayloadBytes ?? assembled,
    ...live,
    ...extra?.schemaVersion !== void 0 ? { schemaVersion: extra.schemaVersion } : {},
    ...extra?.islandStateFrozen !== void 0 ? { islandStateFrozen: extra.islandStateFrozen } : {},
    matchIds: Object.keys(data.matches).sort()
  };
}
__name(redactedInventory, "redactedInventory");
function storageStatus(input) {
  return {
    bookmark: input.bookmark ?? null,
    ...input.bookmarkError ? { bookmarkError: input.bookmarkError } : {},
    capturedAt: new Date((input.now ?? Date.now)()).toISOString(),
    ...input.inventory
  };
}
__name(storageStatus, "storageStatus");

// ../claw-world-island/src/worker/index.ts
var IslandDurableObject = class extends DurableObject {
  static {
    __name(this, "IslandDurableObject");
  }
  ready;
  split;
  limiter;
  constructor(ctx, env) {
    super(ctx, env);
    if (ctx.id.name?.endsWith(":official-weekly-v1")) {
      this.competition = new Competition(ctx.storage, { configs: INITIAL_CONFIGS, create: createGame2, observe: observe2, validate: validateAction, choose, resolve: resolveRound2, asset: asset3, points: stagePoints });
      return;
    }
    this.ready = ctx.blockConcurrencyWhile(async () => {
      const tx = /* @__PURE__ */ __name((fn) => ctx.storage.transactionSync(fn), "tx");
      const sql = asSqlExec(ctx.storage.sql);
      this.split = new SplitSqlAdapter(sql, tx);
      const repo = new PersistentRepository(this.split);
      await repo.restore();
      const siteHits = new SqlHitStore(sql, tx, SITE_HITS_TABLE);
      this.limiter = new AuthWindowLimiter(
        siteHits,
        "site",
        SITE_LIMIT_WINDOW_MS,
        SITE_LIMIT_MAX,
        SITE_LIMITER_MAX_ROWS,
        SITE_LIMITER_TTL_MS
      );
      return repo;
    });
  }
  async fetch(request) {
    if (this.competition) return this.competition.fetch(request);
    const repo = await this.ready;
    const skill = await this.skillText(request);
    const allowedOrigins = (this.env.ISLAND_ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const operatorBearer = this.env.ISLAND_OPERATOR_TOKEN || void 0;
    const operatorSecret = await this.sessionSecret();
    const app = createCloudApp({
      repo,
      operatorSecret,
      skill,
      cloudSlice: true,
      allowedOrigins,
      operatorBearer,
      connectingIp: /* @__PURE__ */ __name((req) => req.headers.get("CF-Connecting-IP") ?? void 0, "connectingIp"),
      limiter: this.limiter,
      storageSnapshot: /* @__PURE__ */ __name(async () => {
        const data = repo.read();
        const meta = this.split.schemaMeta();
        const inventory = redactedInventory(data, {
          entityPayloadBytes: this.split.entityPayloadBytes(data),
          schemaVersion: meta?.version,
          islandStateFrozen: meta?.islandStateFrozen
        });
        try {
          const bookmark = await this.ctx.storage.getCurrentBookmark();
          return storageStatus({ bookmark, inventory });
        } catch {
          return storageStatus({ bookmarkError: "bookmark_unavailable", inventory });
        }
      }, "storageSnapshot")
    });
    return app.fetch(request);
  }
  async sessionSecret() {
    const existing = await this.ctx.storage.get("operator-session-secret");
    if (existing) return existing;
    const created = crypto.randomUUID() + crypto.randomUUID();
    await this.ctx.storage.put("operator-session-secret", created);
    return created;
  }
  async skillText(request) {
    try {
      const response = await this.env.ASSETS.fetch(new URL("/skill.md", request.url));
      if (response.ok) return await response.text();
    } catch {
    }
    return "# claw-world-island\n";
  }
};
var index_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/") || url.pathname === "/skill.md") {
      const name = env.ISLAND_INSTANCE?.trim() || "test";
      const stub = env.ISLAND.getByName(url.pathname.startsWith("/api/competition/") ? name + ":official-weekly-v1" : name);
      return stub.fetch(request);
    }
    if (url.pathname === "/" && url.search && (request.method === "GET" || request.method === "HEAD")) {
      return serveHome(request, env.ASSETS, url);
    }
    return env.ASSETS.fetch(request);
  }
};
export {
  IslandDurableObject,
  index_default as default
};
