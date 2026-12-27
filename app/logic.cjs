var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key2 of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key2) && key2 !== except)
        __defProp(to, key2, { get: () => from[key2], enumerable: !(desc = __getOwnPropDesc(from, key2)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// node_modules/papaparse/papaparse.js
var require_papaparse = __commonJS({
  "node_modules/papaparse/papaparse.js"(exports2, module2) {
    (function(root, factory) {
      if (typeof define === "function" && define.amd) {
        define([], factory);
      } else if (typeof module2 === "object" && typeof exports2 !== "undefined") {
        module2.exports = factory();
      } else {
        root.Papa = factory();
      }
    })(exports2, function moduleFactory() {
      "use strict";
      var global = (function() {
        if (typeof self !== "undefined") {
          return self;
        }
        if (typeof window !== "undefined") {
          return window;
        }
        if (typeof global !== "undefined") {
          return global;
        }
        return {};
      })();
      function getWorkerBlob() {
        var URL = global.URL || global.webkitURL || null;
        var code = moduleFactory.toString();
        return Papa2.BLOB_URL || (Papa2.BLOB_URL = URL.createObjectURL(new Blob(["var global = (function() { if (typeof self !== 'undefined') { return self; } if (typeof window !== 'undefined') { return window; } if (typeof global !== 'undefined') { return global; } return {}; })(); global.IS_PAPA_WORKER=true; ", "(", code, ")();"], { type: "text/javascript" })));
      }
      var IS_WORKER = !global.document && !!global.postMessage, IS_PAPA_WORKER = global.IS_PAPA_WORKER || false;
      var workers = {}, workerIdCounter = 0;
      var Papa2 = {};
      Papa2.parse = CsvToJson;
      Papa2.unparse = JsonToCsv;
      Papa2.RECORD_SEP = String.fromCharCode(30);
      Papa2.UNIT_SEP = String.fromCharCode(31);
      Papa2.BYTE_ORDER_MARK = "\uFEFF";
      Papa2.BAD_DELIMITERS = ["\r", "\n", '"', Papa2.BYTE_ORDER_MARK];
      Papa2.WORKERS_SUPPORTED = !IS_WORKER && !!global.Worker;
      Papa2.NODE_STREAM_INPUT = 1;
      Papa2.LocalChunkSize = 1024 * 1024 * 10;
      Papa2.RemoteChunkSize = 1024 * 1024 * 5;
      Papa2.DefaultDelimiter = ",";
      Papa2.Parser = Parser;
      Papa2.ParserHandle = ParserHandle;
      Papa2.NetworkStreamer = NetworkStreamer;
      Papa2.FileStreamer = FileStreamer;
      Papa2.StringStreamer = StringStreamer;
      Papa2.ReadableStreamStreamer = ReadableStreamStreamer;
      if (typeof PAPA_BROWSER_CONTEXT === "undefined") {
        Papa2.DuplexStreamStreamer = DuplexStreamStreamer;
      }
      if (IS_PAPA_WORKER) {
        global.onmessage = workerThreadReceivedMessage;
      }
      function stripBom(string) {
        if (string.charCodeAt(0) === 65279) {
          return string.slice(1);
        }
        return string;
      }
      function CsvToJson(_input, _config) {
        _config = _config || {};
        var dynamicTyping = _config.dynamicTyping || false;
        if (isFunction(dynamicTyping)) {
          _config.dynamicTypingFunction = dynamicTyping;
          dynamicTyping = {};
        }
        _config.dynamicTyping = dynamicTyping;
        _config.transform = isFunction(_config.transform) ? _config.transform : false;
        if (_config.downloadTimeout !== void 0) {
          var downloadTimeout = parseInt(_config.downloadTimeout);
          if (isNaN(downloadTimeout)) {
            throw new Error("Config downloadTimeout value (" + _config.downloadTimeout + ") not parsable by parseInt(val).");
          }
          _config.downloadTimeout = downloadTimeout;
        }
        if (_config.worker && Papa2.WORKERS_SUPPORTED) {
          var w = newWorker();
          w.userStep = _config.step;
          w.userChunk = _config.chunk;
          w.userComplete = _config.complete;
          w.userError = _config.error;
          _config.step = isFunction(_config.step);
          _config.chunk = isFunction(_config.chunk);
          _config.complete = isFunction(_config.complete);
          _config.error = isFunction(_config.error);
          delete _config.worker;
          w.postMessage({
            input: _input,
            config: _config,
            workerId: w.id
          });
          return;
        }
        var streamer = null;
        if (_input === Papa2.NODE_STREAM_INPUT && typeof PAPA_BROWSER_CONTEXT === "undefined") {
          streamer = new DuplexStreamStreamer(_config);
          return streamer.getStream();
        } else if (typeof _input === "string") {
          _input = stripBom(_input);
          if (_config.download)
            streamer = new NetworkStreamer(_config);
          else
            streamer = new StringStreamer(_config);
        } else if (_input.readable === true && isFunction(_input.read) && isFunction(_input.on)) {
          streamer = new ReadableStreamStreamer(_config);
        } else if (global.File && _input instanceof File || _input instanceof Object)
          streamer = new FileStreamer(_config);
        return streamer.stream(_input);
      }
      function JsonToCsv(_input, _config) {
        var _quotes = false;
        var _writeHeader = true;
        var _delimiter = ",";
        var _newline = "\r\n";
        var _quoteChar = '"';
        var _escapedQuote = _quoteChar + _quoteChar;
        var _skipEmptyLines = false;
        var _columns = null;
        var _escapeFormulae = false;
        unpackConfig();
        var quoteCharRegex = new RegExp(escapeRegExp(_quoteChar), "g");
        if (typeof _input === "string")
          _input = JSON.parse(_input);
        if (Array.isArray(_input)) {
          if (!_input.length)
            return serialize(_columns, _input, _skipEmptyLines);
          else if (Array.isArray(_input[0]))
            return serialize(null, _input, _skipEmptyLines);
          else if (typeof _input[0] === "object")
            return serialize(_columns || Object.keys(_input[0]), _input, _skipEmptyLines);
        } else if (typeof _input === "object") {
          if (typeof _input.data === "string")
            _input.data = JSON.parse(_input.data);
          if (Array.isArray(_input.data)) {
            if (!_input.fields)
              _input.fields = _input.meta && _input.meta.fields || _columns;
            if (!_input.fields)
              _input.fields = Array.isArray(_input.data[0]) ? _input.fields : typeof _input.data[0] === "object" ? Object.keys(_input.data[0]) : [];
            if (!Array.isArray(_input.data[0]) && typeof _input.data[0] !== "object")
              _input.data = [_input.data];
          }
          return serialize(_input.fields || [], _input.data || [], _skipEmptyLines);
        }
        throw new Error("Unable to serialize unrecognized input");
        function unpackConfig() {
          if (typeof _config !== "object")
            return;
          if (typeof _config.delimiter === "string" && !Papa2.BAD_DELIMITERS.filter(function(value) {
            return _config.delimiter.indexOf(value) !== -1;
          }).length) {
            _delimiter = _config.delimiter;
          }
          if (typeof _config.quotes === "boolean" || typeof _config.quotes === "function" || Array.isArray(_config.quotes))
            _quotes = _config.quotes;
          if (typeof _config.skipEmptyLines === "boolean" || typeof _config.skipEmptyLines === "string")
            _skipEmptyLines = _config.skipEmptyLines;
          if (typeof _config.newline === "string")
            _newline = _config.newline;
          if (typeof _config.quoteChar === "string") {
            _quoteChar = _config.quoteChar;
            _escapedQuote = _quoteChar + _quoteChar;
          }
          if (typeof _config.header === "boolean")
            _writeHeader = _config.header;
          if (Array.isArray(_config.columns)) {
            if (_config.columns.length === 0) throw new Error("Option columns is empty");
            _columns = _config.columns;
          }
          if (_config.escapeChar !== void 0) {
            _escapedQuote = _config.escapeChar + _quoteChar;
          }
          if (_config.escapeFormulae instanceof RegExp) {
            _escapeFormulae = _config.escapeFormulae;
          } else if (typeof _config.escapeFormulae === "boolean" && _config.escapeFormulae) {
            _escapeFormulae = /^[=+\-@\t\r].*$/;
          }
        }
        function serialize(fields2, data, skipEmptyLines) {
          var csv = "";
          if (typeof fields2 === "string")
            fields2 = JSON.parse(fields2);
          if (typeof data === "string")
            data = JSON.parse(data);
          var hasHeader = Array.isArray(fields2) && fields2.length > 0;
          var dataKeyedByField = !Array.isArray(data[0]);
          if (hasHeader && _writeHeader) {
            for (var i = 0; i < fields2.length; i++) {
              if (i > 0)
                csv += _delimiter;
              csv += safe(fields2[i], i);
            }
            if (data.length > 0)
              csv += _newline;
          }
          for (var row = 0; row < data.length; row++) {
            var maxCol = hasHeader ? fields2.length : data[row].length;
            var emptyLine = false;
            var nullLine = hasHeader ? Object.keys(data[row]).length === 0 : data[row].length === 0;
            if (skipEmptyLines && !hasHeader) {
              emptyLine = skipEmptyLines === "greedy" ? data[row].join("").trim() === "" : data[row].length === 1 && (data[row][0] === null || data[row][0] === void 0 || data[row][0].length === 0);
            }
            if (skipEmptyLines === "greedy" && hasHeader) {
              var line = [];
              for (var c = 0; c < maxCol; c++) {
                var cx = dataKeyedByField ? fields2[c] : c;
                line.push(data[row][cx]);
              }
              emptyLine = line.join("").trim() === "";
            }
            if (!emptyLine) {
              for (var col = 0; col < maxCol; col++) {
                if (col > 0 && !nullLine)
                  csv += _delimiter;
                var colIdx = hasHeader && dataKeyedByField ? fields2[col] : col;
                csv += safe(data[row][colIdx], col);
              }
              if (row < data.length - 1 && (!skipEmptyLines || maxCol > 0 && !nullLine)) {
                csv += _newline;
              }
            }
          }
          return csv;
        }
        function safe(str, col) {
          if (typeof str === "undefined" || str === null)
            return "";
          if (str.constructor === Date) {
            if (isNaN(str.getTime()))
              return "";
            return str.toISOString();
          }
          var needsQuotes = false;
          var strValue = str.toString();
          if (_escapeFormulae && typeof str !== "number" && typeof str !== "bigint" && typeof str !== "boolean" && _escapeFormulae.test(strValue)) {
            strValue = "'" + strValue;
            str = strValue;
            needsQuotes = true;
          }
          var escapedQuoteStr = strValue.replace(quoteCharRegex, _escapedQuote);
          needsQuotes = needsQuotes || _quotes === true || typeof _quotes === "function" && _quotes(str, col) || Array.isArray(_quotes) && _quotes[col] || hasAny(escapedQuoteStr, Papa2.BAD_DELIMITERS) || escapedQuoteStr.indexOf(_delimiter) > -1 || strValue.indexOf(_quoteChar) > -1 || escapedQuoteStr.charAt(0) === " " || escapedQuoteStr.charAt(escapedQuoteStr.length - 1) === " ";
          return needsQuotes ? _quoteChar + escapedQuoteStr + _quoteChar : escapedQuoteStr;
        }
        function hasAny(str, substrings) {
          for (var i = 0; i < substrings.length; i++)
            if (str.indexOf(substrings[i]) > -1)
              return true;
          return false;
        }
      }
      function ChunkStreamer(config) {
        this._handle = null;
        this._finished = false;
        this._completed = false;
        this._halted = false;
        this._input = null;
        this._baseIndex = 0;
        this._partialLine = "";
        this._rowCount = 0;
        this._start = 0;
        this._nextChunk = null;
        this.isFirstChunk = true;
        this._completeResults = {
          data: [],
          errors: [],
          meta: {}
        };
        replaceConfig.call(this, config);
        this.parseChunk = function(chunk, isFakeChunk) {
          const skipFirstNLines = parseInt(this._config.skipFirstNLines) || 0;
          if (this.isFirstChunk && skipFirstNLines > 0) {
            let _newline = this._config.newline;
            if (!_newline) {
              const quoteChar = this._config.quoteChar || '"';
              _newline = this._handle.guessLineEndings(chunk, quoteChar);
            }
            const splitChunk = chunk.split(_newline);
            chunk = [...splitChunk.slice(skipFirstNLines)].join(_newline);
          }
          if (this.isFirstChunk && isFunction(this._config.beforeFirstChunk)) {
            var modifiedChunk = this._config.beforeFirstChunk(chunk);
            if (modifiedChunk !== void 0)
              chunk = modifiedChunk;
          }
          this.isFirstChunk = false;
          this._halted = false;
          var aggregate = this._partialLine + chunk;
          this._partialLine = "";
          var results = this._handle.parse(aggregate, this._baseIndex, !this._finished);
          if (this._handle.paused() || this._handle.aborted()) {
            this._halted = true;
            return;
          }
          var lastIndex = results.meta.cursor;
          if (!this._finished) {
            this._partialLine = aggregate.substring(lastIndex - this._baseIndex);
            this._baseIndex = lastIndex;
          }
          if (results && results.data)
            this._rowCount += results.data.length;
          var finishedIncludingPreview = this._finished || this._config.preview && this._rowCount >= this._config.preview;
          if (IS_PAPA_WORKER) {
            global.postMessage({
              results,
              workerId: Papa2.WORKER_ID,
              finished: finishedIncludingPreview
            });
          } else if (isFunction(this._config.chunk) && !isFakeChunk) {
            this._config.chunk(results, this._handle);
            if (this._handle.paused() || this._handle.aborted()) {
              this._halted = true;
              return;
            }
            results = void 0;
            this._completeResults = void 0;
          }
          if (!this._config.step && !this._config.chunk) {
            this._completeResults.data = this._completeResults.data.concat(results.data);
            this._completeResults.errors = this._completeResults.errors.concat(results.errors);
            this._completeResults.meta = results.meta;
          }
          if (!this._completed && finishedIncludingPreview && isFunction(this._config.complete) && (!results || !results.meta.aborted)) {
            this._config.complete(this._completeResults, this._input);
            this._completed = true;
          }
          if (!finishedIncludingPreview && (!results || !results.meta.paused))
            this._nextChunk();
          return results;
        };
        this._sendError = function(error) {
          if (isFunction(this._config.error))
            this._config.error(error);
          else if (IS_PAPA_WORKER && this._config.error) {
            global.postMessage({
              workerId: Papa2.WORKER_ID,
              error,
              finished: false
            });
          }
        };
        function replaceConfig(config2) {
          var configCopy = copy(config2);
          configCopy.chunkSize = parseInt(configCopy.chunkSize);
          if (!config2.step && !config2.chunk)
            configCopy.chunkSize = null;
          this._handle = new ParserHandle(configCopy);
          this._handle.streamer = this;
          this._config = configCopy;
        }
      }
      function NetworkStreamer(config) {
        config = config || {};
        if (!config.chunkSize)
          config.chunkSize = Papa2.RemoteChunkSize;
        ChunkStreamer.call(this, config);
        var xhr;
        if (IS_WORKER) {
          this._nextChunk = function() {
            this._readChunk();
            this._chunkLoaded();
          };
        } else {
          this._nextChunk = function() {
            this._readChunk();
          };
        }
        this.stream = function(url) {
          this._input = url;
          this._nextChunk();
        };
        this._readChunk = function() {
          if (this._finished) {
            this._chunkLoaded();
            return;
          }
          xhr = new XMLHttpRequest();
          if (this._config.withCredentials) {
            xhr.withCredentials = this._config.withCredentials;
          }
          if (!IS_WORKER) {
            xhr.onload = bindFunction(this._chunkLoaded, this);
            xhr.onerror = bindFunction(this._chunkError, this);
          }
          xhr.ontimeout = bindFunction(this._chunkTimeout, this);
          xhr.open(this._config.downloadRequestBody ? "POST" : "GET", this._input, !IS_WORKER);
          if (this._config.downloadTimeout && !IS_WORKER) {
            xhr.timeout = this._config.downloadTimeout;
          }
          if (this._config.downloadRequestHeaders) {
            var headers = this._config.downloadRequestHeaders;
            for (var headerName in headers) {
              xhr.setRequestHeader(headerName, headers[headerName]);
            }
          }
          if (this._config.chunkSize) {
            var end = this._start + this._config.chunkSize - 1;
            xhr.setRequestHeader("Range", "bytes=" + this._start + "-" + end);
          }
          try {
            xhr.send(this._config.downloadRequestBody);
          } catch (err) {
            this._chunkError(err.message);
          }
          if (IS_WORKER && xhr.status === 0)
            this._chunkError();
        };
        this._chunkLoaded = function() {
          if (xhr.readyState !== 4)
            return;
          if (xhr.status < 200 || xhr.status >= 400) {
            this._chunkError();
            return;
          }
          this._start += this._config.chunkSize ? this._config.chunkSize : xhr.responseText.length;
          this._finished = !this._config.chunkSize || this._start >= getFileSize(xhr);
          this.parseChunk(xhr.responseText);
        };
        this._chunkError = function(errorMessage) {
          var errorText = xhr.statusText || errorMessage;
          this._sendError(new Error(errorText));
        };
        this._chunkTimeout = function() {
          this._chunkError("Request timed out after " + this._config.downloadTimeout + "ms");
        };
        function getFileSize(xhr2) {
          var contentRange = xhr2.getResponseHeader("Content-Range");
          if (contentRange === null) {
            return -1;
          }
          return parseInt(contentRange.substring(contentRange.lastIndexOf("/") + 1));
        }
      }
      NetworkStreamer.prototype = Object.create(ChunkStreamer.prototype);
      NetworkStreamer.prototype.constructor = NetworkStreamer;
      function FileStreamer(config) {
        config = config || {};
        if (!config.chunkSize)
          config.chunkSize = Papa2.LocalChunkSize;
        ChunkStreamer.call(this, config);
        var reader, slice;
        var usingAsyncReader = typeof FileReader !== "undefined";
        this.stream = function(file) {
          this._input = file;
          slice = file.slice || file.webkitSlice || file.mozSlice;
          if (usingAsyncReader) {
            reader = new FileReader();
            reader.onload = bindFunction(this._chunkLoaded, this);
            reader.onerror = bindFunction(this._chunkError, this);
          } else
            reader = new FileReaderSync();
          this._nextChunk();
        };
        this._nextChunk = function() {
          if (!this._finished && (!this._config.preview || this._rowCount < this._config.preview))
            this._readChunk();
        };
        this._readChunk = function() {
          var input = this._input;
          if (this._config.chunkSize) {
            var end = Math.min(this._start + this._config.chunkSize, this._input.size);
            input = slice.call(input, this._start, end);
          }
          var txt = reader.readAsText(input, this._config.encoding);
          if (!usingAsyncReader)
            this._chunkLoaded({ target: { result: txt } });
        };
        this._chunkLoaded = function(event) {
          this._start += this._config.chunkSize;
          this._finished = !this._config.chunkSize || this._start >= this._input.size;
          this.parseChunk(event.target.result);
        };
        this._chunkError = function() {
          this._sendError(reader.error);
        };
      }
      FileStreamer.prototype = Object.create(ChunkStreamer.prototype);
      FileStreamer.prototype.constructor = FileStreamer;
      function StringStreamer(config) {
        config = config || {};
        ChunkStreamer.call(this, config);
        var remaining;
        this.stream = function(s) {
          remaining = s;
          return this._nextChunk();
        };
        this._nextChunk = function() {
          if (this._finished) return;
          var size = this._config.chunkSize;
          var chunk;
          if (size) {
            chunk = remaining.substring(0, size);
            remaining = remaining.substring(size);
          } else {
            chunk = remaining;
            remaining = "";
          }
          this._finished = !remaining;
          return this.parseChunk(chunk);
        };
      }
      StringStreamer.prototype = Object.create(StringStreamer.prototype);
      StringStreamer.prototype.constructor = StringStreamer;
      function ReadableStreamStreamer(config) {
        config = config || {};
        ChunkStreamer.call(this, config);
        var queue = [];
        var parseOnData = true;
        var streamHasEnded = false;
        this.pause = function() {
          ChunkStreamer.prototype.pause.apply(this, arguments);
          this._input.pause();
        };
        this.resume = function() {
          ChunkStreamer.prototype.resume.apply(this, arguments);
          this._input.resume();
        };
        this.stream = function(stream) {
          this._input = stream;
          this._input.on("data", this._streamData);
          this._input.on("end", this._streamEnd);
          this._input.on("error", this._streamError);
        };
        this._checkIsFinished = function() {
          if (streamHasEnded && queue.length === 1) {
            this._finished = true;
          }
        };
        this._nextChunk = function() {
          this._checkIsFinished();
          if (queue.length) {
            this.parseChunk(queue.shift());
          } else {
            parseOnData = true;
          }
        };
        this._streamData = bindFunction(function(chunk) {
          try {
            queue.push(typeof chunk === "string" ? chunk : chunk.toString(this._config.encoding));
            if (parseOnData) {
              parseOnData = false;
              this._checkIsFinished();
              this.parseChunk(queue.shift());
            }
          } catch (error) {
            this._streamError(error);
          }
        }, this);
        this._streamError = bindFunction(function(error) {
          this._streamCleanUp();
          this._sendError(error);
        }, this);
        this._streamEnd = bindFunction(function() {
          this._streamCleanUp();
          streamHasEnded = true;
          this._streamData("");
        }, this);
        this._streamCleanUp = bindFunction(function() {
          this._input.removeListener("data", this._streamData);
          this._input.removeListener("end", this._streamEnd);
          this._input.removeListener("error", this._streamError);
        }, this);
      }
      ReadableStreamStreamer.prototype = Object.create(ChunkStreamer.prototype);
      ReadableStreamStreamer.prototype.constructor = ReadableStreamStreamer;
      function DuplexStreamStreamer(_config) {
        var Duplex = require("stream").Duplex;
        var config = copy(_config);
        var parseOnWrite = true;
        var writeStreamHasFinished = false;
        var parseCallbackQueue = [];
        var stream = null;
        this._onCsvData = function(results) {
          var data = results.data;
          if (!stream.push(data) && !this._handle.paused()) {
            this._handle.pause();
          }
        };
        this._onCsvComplete = function() {
          stream.push(null);
        };
        config.step = bindFunction(this._onCsvData, this);
        config.complete = bindFunction(this._onCsvComplete, this);
        ChunkStreamer.call(this, config);
        this._nextChunk = function() {
          if (writeStreamHasFinished && parseCallbackQueue.length === 1) {
            this._finished = true;
          }
          if (parseCallbackQueue.length) {
            parseCallbackQueue.shift()();
          } else {
            parseOnWrite = true;
          }
        };
        this._addToParseQueue = function(chunk, callback) {
          parseCallbackQueue.push(bindFunction(function() {
            this.parseChunk(typeof chunk === "string" ? chunk : chunk.toString(config.encoding));
            if (isFunction(callback)) {
              return callback();
            }
          }, this));
          if (parseOnWrite) {
            parseOnWrite = false;
            this._nextChunk();
          }
        };
        this._onRead = function() {
          if (this._handle.paused()) {
            this._handle.resume();
          }
        };
        this._onWrite = function(chunk, encoding, callback) {
          this._addToParseQueue(chunk, callback);
        };
        this._onWriteComplete = function() {
          writeStreamHasFinished = true;
          this._addToParseQueue("");
        };
        this.getStream = function() {
          return stream;
        };
        stream = new Duplex({
          readableObjectMode: true,
          decodeStrings: false,
          read: bindFunction(this._onRead, this),
          write: bindFunction(this._onWrite, this)
        });
        stream.once("finish", bindFunction(this._onWriteComplete, this));
      }
      if (typeof PAPA_BROWSER_CONTEXT === "undefined") {
        DuplexStreamStreamer.prototype = Object.create(ChunkStreamer.prototype);
        DuplexStreamStreamer.prototype.constructor = DuplexStreamStreamer;
      }
      function ParserHandle(_config) {
        var MAX_FLOAT = Math.pow(2, 53);
        var MIN_FLOAT = -MAX_FLOAT;
        var FLOAT = /^\s*-?(\d+\.?|\.\d+|\d+\.\d+)([eE][-+]?\d+)?\s*$/;
        var ISO_DATE = /^((\d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d\.\d+([+-][0-2]\d:[0-5]\d|Z))|(\d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:[0-5]\d([+-][0-2]\d:[0-5]\d|Z))|(\d{4}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d([+-][0-2]\d:[0-5]\d|Z)))$/;
        var self2 = this;
        var _stepCounter = 0;
        var _rowCounter = 0;
        var _input;
        var _parser;
        var _paused = false;
        var _aborted = false;
        var _delimiterError;
        var _fields = [];
        var _results = {
          // The last results returned from the parser
          data: [],
          errors: [],
          meta: {}
        };
        if (isFunction(_config.step)) {
          var userStep = _config.step;
          _config.step = function(results) {
            _results = results;
            if (needsHeaderRow())
              processResults();
            else {
              processResults();
              if (_results.data.length === 0)
                return;
              _stepCounter += results.data.length;
              if (_config.preview && _stepCounter > _config.preview)
                _parser.abort();
              else {
                _results.data = _results.data[0];
                userStep(_results, self2);
              }
            }
          };
        }
        this.parse = function(input, baseIndex, ignoreLastRow) {
          var quoteChar = _config.quoteChar || '"';
          if (!_config.newline)
            _config.newline = this.guessLineEndings(input, quoteChar);
          _delimiterError = false;
          if (!_config.delimiter) {
            var delimGuess = guessDelimiter(input, _config.newline, _config.skipEmptyLines, _config.comments, _config.delimitersToGuess);
            if (delimGuess.successful)
              _config.delimiter = delimGuess.bestDelimiter;
            else {
              _delimiterError = true;
              _config.delimiter = Papa2.DefaultDelimiter;
            }
            _results.meta.delimiter = _config.delimiter;
          } else if (isFunction(_config.delimiter)) {
            _config.delimiter = _config.delimiter(input);
            _results.meta.delimiter = _config.delimiter;
          }
          var parserConfig = copy(_config);
          parserConfig.header = needsHeaderRow();
          if (_config.preview && _config.header)
            parserConfig.preview++;
          _input = input;
          _parser = new Parser(parserConfig);
          _results = _parser.parse(_input, baseIndex, ignoreLastRow);
          processResults();
          return _paused ? { meta: { paused: true } } : _results || { meta: { paused: false } };
        };
        this.paused = function() {
          return _paused;
        };
        this.pause = function() {
          _paused = true;
          _parser.abort();
          _input = isFunction(_config.chunk) ? "" : _input.substring(_parser.getCharIndex());
        };
        this.resume = function() {
          if (self2.streamer._halted) {
            _paused = false;
            self2.streamer.parseChunk(_input, true);
          } else {
            setTimeout(self2.resume, 3);
          }
        };
        this.aborted = function() {
          return _aborted;
        };
        this.abort = function() {
          _aborted = true;
          _parser.abort();
          _results.meta.aborted = true;
          if (isFunction(_config.complete))
            _config.complete(_results);
          _input = "";
        };
        this.guessLineEndings = function(input, quoteChar) {
          input = input.substring(0, 1024 * 1024);
          var re = new RegExp(escapeRegExp(quoteChar) + "([^]*?)" + escapeRegExp(quoteChar), "gm");
          input = input.replace(re, "");
          var r = input.split("\r");
          var n = input.split("\n");
          var nAppearsFirst = n.length > 1 && n[0].length < r[0].length;
          if (r.length === 1 || nAppearsFirst)
            return "\n";
          var numWithN = 0;
          for (var i = 0; i < r.length; i++) {
            if (r[i][0] === "\n")
              numWithN++;
          }
          return numWithN >= r.length / 2 ? "\r\n" : "\r";
        };
        function testEmptyLine(s) {
          return _config.skipEmptyLines === "greedy" ? s.join("").trim() === "" : s.length === 1 && s[0].length === 0;
        }
        function testFloat(s) {
          if (FLOAT.test(s)) {
            var floatValue = parseFloat(s);
            if (floatValue > MIN_FLOAT && floatValue < MAX_FLOAT) {
              return true;
            }
          }
          return false;
        }
        function processResults() {
          if (_results && _delimiterError) {
            addError("Delimiter", "UndetectableDelimiter", "Unable to auto-detect delimiting character; defaulted to '" + Papa2.DefaultDelimiter + "'");
            _delimiterError = false;
          }
          if (_config.skipEmptyLines) {
            _results.data = _results.data.filter(function(d) {
              return !testEmptyLine(d);
            });
          }
          if (needsHeaderRow())
            fillHeaderFields();
          return applyHeaderAndDynamicTypingAndTransformation();
        }
        function needsHeaderRow() {
          return _config.header && _fields.length === 0;
        }
        function fillHeaderFields() {
          if (!_results)
            return;
          function addHeader(header) {
            _fields.push(header);
          }
          if (Array.isArray(_results.data[0])) {
            for (var i = 0; needsHeaderRow() && i < _results.data.length; i++)
              _results.data[i].forEach(addHeader);
            _results.data.splice(0, 1);
          } else
            _results.data.forEach(addHeader);
        }
        function shouldApplyDynamicTyping(field) {
          if (_config.dynamicTypingFunction && _config.dynamicTyping[field] === void 0) {
            _config.dynamicTyping[field] = _config.dynamicTypingFunction(field);
          }
          return (_config.dynamicTyping[field] || _config.dynamicTyping) === true;
        }
        function parseDynamic(field, value) {
          if (shouldApplyDynamicTyping(field)) {
            if (value === "true" || value === "TRUE")
              return true;
            else if (value === "false" || value === "FALSE")
              return false;
            else if (testFloat(value))
              return parseFloat(value);
            else if (ISO_DATE.test(value))
              return new Date(value);
            else
              return value === "" ? null : value;
          }
          return value;
        }
        function applyHeaderAndDynamicTypingAndTransformation() {
          if (!_results || !_config.header && !_config.dynamicTyping && !_config.transform)
            return _results;
          function processRow(rowSource, i) {
            var row = _config.header ? {} : [];
            var j;
            for (j = 0; j < rowSource.length; j++) {
              var field = j;
              var value = rowSource[j];
              if (_config.header)
                field = j >= _fields.length ? "__parsed_extra" : _fields[j];
              if (_config.transform)
                value = _config.transform(value, field);
              value = parseDynamic(field, value);
              if (field === "__parsed_extra") {
                row[field] = row[field] || [];
                row[field].push(value);
              } else
                row[field] = value;
            }
            if (_config.header) {
              if (j > _fields.length)
                addError("FieldMismatch", "TooManyFields", "Too many fields: expected " + _fields.length + " fields but parsed " + j, _rowCounter + i);
              else if (j < _fields.length)
                addError("FieldMismatch", "TooFewFields", "Too few fields: expected " + _fields.length + " fields but parsed " + j, _rowCounter + i);
            }
            return row;
          }
          var incrementBy = 1;
          if (!_results.data.length || Array.isArray(_results.data[0])) {
            _results.data = _results.data.map(processRow);
            incrementBy = _results.data.length;
          } else
            _results.data = processRow(_results.data, 0);
          if (_config.header && _results.meta)
            _results.meta.fields = _fields;
          _rowCounter += incrementBy;
          return _results;
        }
        function guessDelimiter(input, newline, skipEmptyLines, comments, delimitersToGuess) {
          var bestDelim, bestDelta, fieldCountPrevRow, maxFieldCount;
          delimitersToGuess = delimitersToGuess || [",", "	", "|", ";", Papa2.RECORD_SEP, Papa2.UNIT_SEP];
          for (var i = 0; i < delimitersToGuess.length; i++) {
            var delim = delimitersToGuess[i];
            var delta = 0, avgFieldCount = 0, emptyLinesCount = 0;
            fieldCountPrevRow = void 0;
            var preview2 = new Parser({
              comments,
              delimiter: delim,
              newline,
              preview: 10
            }).parse(input);
            for (var j = 0; j < preview2.data.length; j++) {
              if (skipEmptyLines && testEmptyLine(preview2.data[j])) {
                emptyLinesCount++;
                continue;
              }
              var fieldCount = preview2.data[j].length;
              avgFieldCount += fieldCount;
              if (typeof fieldCountPrevRow === "undefined") {
                fieldCountPrevRow = fieldCount;
                continue;
              } else if (fieldCount > 0) {
                delta += Math.abs(fieldCount - fieldCountPrevRow);
                fieldCountPrevRow = fieldCount;
              }
            }
            if (preview2.data.length > 0)
              avgFieldCount /= preview2.data.length - emptyLinesCount;
            if (avgFieldCount > 1.99 && (typeof bestDelta === "undefined" || delta < bestDelta || delta === bestDelta && avgFieldCount > maxFieldCount)) {
              bestDelta = delta;
              bestDelim = delim;
              maxFieldCount = avgFieldCount;
            }
          }
          _config.delimiter = bestDelim;
          return {
            successful: !!bestDelim,
            bestDelimiter: bestDelim
          };
        }
        function addError(type, code, msg, row) {
          var error = {
            type,
            code,
            message: msg
          };
          if (row !== void 0) {
            error.row = row;
          }
          _results.errors.push(error);
        }
      }
      function escapeRegExp(string) {
        return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      }
      function Parser(config) {
        config = config || {};
        var delim = config.delimiter;
        var newline = config.newline;
        var comments = config.comments;
        var step = config.step;
        var preview2 = config.preview;
        var fastMode = config.fastMode;
        var quoteChar;
        var renamedHeaders = null;
        var headerParsed = false;
        if (config.quoteChar === void 0 || config.quoteChar === null) {
          quoteChar = '"';
        } else {
          quoteChar = config.quoteChar;
        }
        var escapeChar = quoteChar;
        if (config.escapeChar !== void 0) {
          escapeChar = config.escapeChar;
        }
        if (typeof delim !== "string" || delim === "" || Papa2.BAD_DELIMITERS.indexOf(delim) > -1)
          delim = ",";
        if (comments === delim)
          throw new Error("Comment character same as delimiter");
        else if (comments === true)
          comments = "#";
        else if (typeof comments !== "string" || Papa2.BAD_DELIMITERS.indexOf(comments) > -1)
          comments = false;
        if (newline !== "\n" && newline !== "\r" && newline !== "\r\n")
          newline = "\n";
        var cursor = 0;
        var aborted = false;
        this.parse = function(input, baseIndex, ignoreLastRow) {
          if (typeof input !== "string")
            throw new Error("Input must be a string");
          var inputLen = input.length, delimLen = delim.length, newlineLen = newline.length, commentsLen = comments.length;
          var stepIsFunction = isFunction(step);
          cursor = 0;
          var data = [], errors = [], row = [], lastCursor = 0;
          if (!input)
            return returnable();
          if (fastMode || fastMode !== false && input.indexOf(quoteChar) === -1) {
            var rows = input.split(newline);
            for (var i = 0; i < rows.length; i++) {
              row = rows[i];
              cursor += row.length;
              if (i !== rows.length - 1)
                cursor += newline.length;
              else if (ignoreLastRow)
                return returnable();
              if (comments && row.substring(0, commentsLen) === comments)
                continue;
              if (stepIsFunction) {
                data = [];
                pushRow(row.split(delim));
                doStep();
                if (aborted)
                  return returnable();
              } else
                pushRow(row.split(delim));
              if (preview2 && i >= preview2) {
                data = data.slice(0, preview2);
                return returnable(true);
              }
            }
            return returnable();
          }
          var nextDelim = input.indexOf(delim, cursor);
          var nextNewline = input.indexOf(newline, cursor);
          var quoteCharRegex = new RegExp(escapeRegExp(escapeChar) + escapeRegExp(quoteChar), "g");
          var quoteSearch = input.indexOf(quoteChar, cursor);
          for (; ; ) {
            if (input[cursor] === quoteChar) {
              quoteSearch = cursor;
              cursor++;
              for (; ; ) {
                quoteSearch = input.indexOf(quoteChar, quoteSearch + 1);
                if (quoteSearch === -1) {
                  if (!ignoreLastRow) {
                    errors.push({
                      type: "Quotes",
                      code: "MissingQuotes",
                      message: "Quoted field unterminated",
                      row: data.length,
                      // row has yet to be inserted
                      index: cursor
                    });
                  }
                  return finish();
                }
                if (quoteSearch === inputLen - 1) {
                  var value = input.substring(cursor, quoteSearch).replace(quoteCharRegex, quoteChar);
                  return finish(value);
                }
                if (quoteChar === escapeChar && input[quoteSearch + 1] === escapeChar) {
                  quoteSearch++;
                  continue;
                }
                if (quoteChar !== escapeChar && quoteSearch !== 0 && input[quoteSearch - 1] === escapeChar) {
                  continue;
                }
                if (nextDelim !== -1 && nextDelim < quoteSearch + 1) {
                  nextDelim = input.indexOf(delim, quoteSearch + 1);
                }
                if (nextNewline !== -1 && nextNewline < quoteSearch + 1) {
                  nextNewline = input.indexOf(newline, quoteSearch + 1);
                }
                var checkUpTo = nextNewline === -1 ? nextDelim : Math.min(nextDelim, nextNewline);
                var spacesBetweenQuoteAndDelimiter = extraSpaces(checkUpTo);
                if (input.substr(quoteSearch + 1 + spacesBetweenQuoteAndDelimiter, delimLen) === delim) {
                  row.push(input.substring(cursor, quoteSearch).replace(quoteCharRegex, quoteChar));
                  cursor = quoteSearch + 1 + spacesBetweenQuoteAndDelimiter + delimLen;
                  if (input[quoteSearch + 1 + spacesBetweenQuoteAndDelimiter + delimLen] !== quoteChar) {
                    quoteSearch = input.indexOf(quoteChar, cursor);
                  }
                  if (nextDelim !== -1 && nextDelim < cursor)
                    nextDelim = input.indexOf(delim, cursor);
                  if (nextNewline !== -1 && nextNewline < cursor)
                    nextNewline = input.indexOf(newline, cursor);
                  break;
                }
                var spacesBetweenQuoteAndNewLine = extraSpaces(nextNewline);
                if (input.substring(quoteSearch + 1 + spacesBetweenQuoteAndNewLine, quoteSearch + 1 + spacesBetweenQuoteAndNewLine + newlineLen) === newline) {
                  row.push(input.substring(cursor, quoteSearch).replace(quoteCharRegex, quoteChar));
                  saveRow(quoteSearch + 1 + spacesBetweenQuoteAndNewLine + newlineLen);
                  if (nextDelim !== -1 && nextDelim < cursor)
                    nextDelim = input.indexOf(delim, cursor);
                  quoteSearch = input.indexOf(quoteChar, cursor);
                  if (stepIsFunction) {
                    doStep();
                    if (aborted)
                      return returnable();
                  }
                  if (preview2 && data.length >= preview2)
                    return returnable(true);
                  break;
                }
                errors.push({
                  type: "Quotes",
                  code: "InvalidQuotes",
                  message: "Trailing quote on quoted field is malformed",
                  row: data.length,
                  // row has yet to be inserted
                  index: cursor
                });
                quoteSearch++;
                continue;
              }
              continue;
            }
            if (comments && row.length === 0 && input.substring(cursor, cursor + commentsLen) === comments) {
              if (nextNewline === -1)
                return returnable();
              cursor = nextNewline + newlineLen;
              nextNewline = input.indexOf(newline, cursor);
              if (nextDelim !== -1 && nextDelim < cursor)
                nextDelim = input.indexOf(delim, cursor);
              continue;
            }
            if (nextDelim !== -1 && (nextDelim < nextNewline || nextNewline === -1)) {
              row.push(input.substring(cursor, nextDelim));
              cursor = nextDelim + delimLen;
              nextDelim = input.indexOf(delim, cursor);
              continue;
            }
            if (nextNewline !== -1) {
              row.push(input.substring(cursor, nextNewline));
              saveRow(nextNewline + newlineLen);
              if (stepIsFunction) {
                doStep();
                if (aborted)
                  return returnable();
              }
              if (preview2 && data.length >= preview2)
                return returnable(true);
              continue;
            }
            break;
          }
          return finish();
          function pushRow(row2) {
            data.push(row2);
            lastCursor = cursor;
          }
          function extraSpaces(index) {
            var spaceLength = 0;
            if (index !== -1) {
              var textBetweenClosingQuoteAndIndex = input.substring(quoteSearch + 1, index);
              if (textBetweenClosingQuoteAndIndex && textBetweenClosingQuoteAndIndex.trimStart() === "") {
                spaceLength = textBetweenClosingQuoteAndIndex.length;
              }
            }
            return spaceLength;
          }
          function finish(value2) {
            if (ignoreLastRow)
              return returnable();
            if (typeof value2 === "undefined")
              value2 = input.substring(cursor);
            row.push(value2);
            cursor = inputLen;
            pushRow(row);
            if (stepIsFunction)
              doStep();
            return returnable();
          }
          function saveRow(newCursor) {
            cursor = newCursor;
            pushRow(row);
            row = [];
            nextNewline = input.indexOf(newline, cursor);
          }
          function returnable(stopped) {
            if (config.header && !baseIndex && data.length && !headerParsed) {
              const result = data[0];
              const headerCount = /* @__PURE__ */ Object.create(null);
              const usedHeaders = new Set(result);
              let duplicateHeaders = false;
              for (let i2 = 0; i2 < result.length; i2++) {
                let header = stripBom(result[i2]);
                if (isFunction(config.transformHeader))
                  header = config.transformHeader(header, i2);
                if (!headerCount[header]) {
                  headerCount[header] = 1;
                  result[i2] = header;
                } else {
                  let newHeader;
                  let suffixCount = headerCount[header];
                  do {
                    newHeader = `${header}_${suffixCount}`;
                    suffixCount++;
                  } while (usedHeaders.has(newHeader));
                  usedHeaders.add(newHeader);
                  result[i2] = newHeader;
                  headerCount[header] = suffixCount;
                  duplicateHeaders = true;
                  if (renamedHeaders === null) {
                    renamedHeaders = {};
                  }
                  renamedHeaders[newHeader] = header;
                }
                usedHeaders.add(header);
              }
              if (duplicateHeaders) {
                console.warn("Duplicate headers found and renamed.");
              }
              headerParsed = true;
            }
            return {
              data,
              errors,
              meta: {
                delimiter: delim,
                linebreak: newline,
                aborted,
                truncated: !!stopped,
                cursor: lastCursor + (baseIndex || 0),
                renamedHeaders
              }
            };
          }
          function doStep() {
            step(returnable());
            data = [];
            errors = [];
          }
        };
        this.abort = function() {
          aborted = true;
        };
        this.getCharIndex = function() {
          return cursor;
        };
      }
      function newWorker() {
        if (!Papa2.WORKERS_SUPPORTED)
          return false;
        var workerUrl = getWorkerBlob();
        var w = new global.Worker(workerUrl);
        w.onmessage = mainThreadReceivedMessage;
        w.id = workerIdCounter++;
        workers[w.id] = w;
        return w;
      }
      function mainThreadReceivedMessage(e) {
        var msg = e.data;
        var worker = workers[msg.workerId];
        var aborted = false;
        if (msg.error)
          worker.userError(msg.error, msg.file);
        else if (msg.results && msg.results.data) {
          var abort = function() {
            aborted = true;
            completeWorker(msg.workerId, { data: [], errors: [], meta: { aborted: true } });
          };
          var handle = {
            abort,
            pause: notImplemented,
            resume: notImplemented
          };
          if (isFunction(worker.userStep)) {
            for (var i = 0; i < msg.results.data.length; i++) {
              worker.userStep({
                data: msg.results.data[i],
                errors: msg.results.errors,
                meta: msg.results.meta
              }, handle);
              if (aborted)
                break;
            }
            delete msg.results;
          } else if (isFunction(worker.userChunk)) {
            worker.userChunk(msg.results, handle, msg.file);
            delete msg.results;
          }
        }
        if (msg.finished && !aborted)
          completeWorker(msg.workerId, msg.results);
      }
      function completeWorker(workerId, results) {
        var worker = workers[workerId];
        if (isFunction(worker.userComplete))
          worker.userComplete(results);
        worker.terminate();
        delete workers[workerId];
      }
      function notImplemented() {
        throw new Error("Not implemented.");
      }
      function workerThreadReceivedMessage(e) {
        var msg = e.data;
        if (typeof Papa2.WORKER_ID === "undefined" && msg)
          Papa2.WORKER_ID = msg.workerId;
        if (typeof msg.input === "string") {
          global.postMessage({
            workerId: Papa2.WORKER_ID,
            results: Papa2.parse(msg.input, msg.config),
            finished: true
          });
        } else if (global.File && msg.input instanceof File || msg.input instanceof Object) {
          var results = Papa2.parse(msg.input, msg.config);
          if (results)
            global.postMessage({
              workerId: Papa2.WORKER_ID,
              results,
              finished: true
            });
        }
      }
      function copy(obj) {
        if (typeof obj !== "object" || obj === null)
          return obj;
        var cpy = Array.isArray(obj) ? [] : {};
        for (var key2 in obj)
          cpy[key2] = copy(obj[key2]);
        return cpy;
      }
      function bindFunction(f, self2) {
        return function() {
          f.apply(self2, arguments);
        };
      }
      function isFunction(func) {
        return typeof func === "function";
      }
      return Papa2;
    });
  }
});

// model.ts
var model_exports = {};
__export(model_exports, {
  activeShift: () => activeShift,
  advanceIndex: () => advanceIndex,
  advanceLeft: () => advanceLeft,
  applyLayouts: () => applyLayouts,
  available: () => available,
  balances: () => balances,
  bankAction: () => bankAction,
  bankNames: () => bankNames,
  bankReport: () => bankReport,
  blank: () => blank,
  books: () => books,
  buyingAction: () => buyingAction,
  calculate: () => calculate,
  cash: () => cash,
  cashFlow: () => cashFlow,
  chart: () => chart,
  collections: () => collections,
  couponUses: () => couponUses,
  date: () => date,
  diningTable: () => diningTable,
  dispatchDraft: () => dispatchDraft,
  distribute: () => distribute,
  fields: () => fields,
  financeAction: () => financeAction,
  fresh: () => fresh,
  fulfil: () => fulfil,
  fulfilmentIndex: () => fulfilmentIndex,
  giftBalance: () => giftBalance,
  groups: () => groups,
  gst: () => gst,
  gstWorking: () => gstWorking,
  gstr1: () => gstr1,
  guardShift: () => guardShift2,
  guardTable: () => guardTable,
  irpPreview: () => irpPreview,
  jobAction: () => jobAction,
  kitchenChanges: () => kitchenChanges,
  liquid: () => liquid,
  lotQty: () => lotQty,
  materialPlan: () => materialPlan,
  money: () => money2,
  nicCandidate: () => nicCandidate,
  openDate: () => openDate,
  orderAction: () => orderAction,
  orderStatus: () => orderStatus,
  paise: () => paise,
  parseAmount: () => parseAmount,
  parseStatement: () => parseStatement,
  payable: () => payable,
  post: () => post,
  preview: () => preview,
  printOptions: () => printOptions,
  printPapers: () => printPapers,
  printThemes: () => printThemes,
  procurementIndex: () => procurementIndex,
  productMargins: () => productMargins,
  production: () => production,
  quote: () => quote,
  reconcile: () => reconcile,
  reorderPlan: () => reorderPlan,
  reprice: () => reprice,
  rewardAction: () => rewardAction,
  rewardBalance: () => rewardBalance,
  rupeeWords: () => rupeeWords,
  salesProgress: () => salesProgress,
  shiftAction: () => shiftAction,
  splitOrder: () => splitOrder,
  stateCode: () => stateCode,
  stockHistory: () => stockHistory,
  sum: () => sum,
  supplierPrices: () => supplierPrices,
  supplyJSON: () => supplyJSON,
  taxKeys: () => taxKeys,
  tenderTotals: () => tenderTotals,
  tier: () => tier,
  types: () => types,
  uid: () => uid,
  unassigned: () => unassigned,
  updateProfile: () => updateProfile,
  uqcCode: () => uqcCode,
  validDay: () => validDay,
  validateFinance: () => validateFinance,
  voucher: () => voucher,
  warehouses: () => warehouses
});
module.exports = __toCommonJS(model_exports);

// sequence.ts
function nextNumber(rows, prefix, width = 4) {
  let last = 0;
  for (const { no } of rows) {
    if (typeof no !== "string" || !no.startsWith(prefix)) continue;
    const suffix = no.slice(prefix.length);
    if (/^\d+$/.test(suffix)) last = Math.max(last, Number(suffix));
  }
  if (!Number.isSafeInteger(last + 1))
    throw Error("Document number out of range");
  return prefix + String(last + 1).padStart(width, "0");
}

// finance.ts
var taxKeys = ["cgst", "sgst", "igst"];
var groups = ["Assets", "Liabilities", "Equity", "Income", "Expenses"];
var builtins = {
  Assets: [
    "Cash",
    "Bank",
    "UPI",
    "Card",
    "Receivables",
    "Supplier advances",
    "Inventory",
    "Work in progress",
    "Fixed assets",
    ...taxKeys.map((k) => "Input " + k.toUpperCase())
  ],
  Liabilities: [
    "Payables",
    "Customer advances",
    "Gift vouchers",
    "Goods received not invoiced",
    "Loans",
    "Accrued expenses",
    ...taxKeys.map((k) => "Output " + k.toUpperCase())
  ],
  Equity: ["Capital", "Drawings", "Opening reserves"],
  Income: ["Sales", "Sales returns", "Other income"],
  Expenses: [
    "Cost of goods sold",
    "Purchased services",
    "Operating expenses",
    "Inventory variance",
    "Production losses",
    "Depreciation",
    "Bank charges",
    "Rent",
    "Salaries"
  ]
};
function chart(db) {
  return new Map([
    ...Object.entries(builtins).flatMap(
      ([g, list]) => list.map((n) => [n, g])
    ),
    ...(db.finance?.accounts || []).map((a) => [a.name, a.group])
  ]);
}
var total = (a, fn) => a.reduce((n, v) => n + fn(v), 0);
var validDay = (d) => /^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
function openDate(db, date2) {
  if (!validDay(date2)) throw Error("Enter a valid posting date");
  if (db.finance?.lock && date2 <= db.finance.lock)
    throw Error("Books closed through " + db.finance.lock);
}
function validateEntry(lines, accounts) {
  if (!Array.isArray(lines) || lines.length < 2 || lines.some(
    (l) => !accounts.has(l.account) || !Number.isSafeInteger(l.amount) || !l.amount
  ))
    throw Error("Choose an account and enter one nonzero amount on each line");
  if (new Set(lines.map((l) => l.account)).size < 2 || total(lines, (l) => l.amount) !== 0 || !Number.isSafeInteger(total(lines, (l) => Math.abs(l.amount))))
    throw Error("Debits and credits must balance across accounts");
}
function financeAction(db, op, user, now = Date.now()) {
  const f = { accounts: [], entries: [], reviews: {}, lock: "", ...db.finance };
  const accounts = chart(db);
  let audit = "";
  if (op.type === "account") {
    const name = op.name?.trim();
    if (!name || !groups.includes(op.group) || [...accounts.keys()].some((n) => n.toLowerCase() === name.toLowerCase()))
      throw Error("Enter a unique account name and group");
    f.accounts = [...f.accounts, { name, group: op.group }];
    audit = "New account \xB7 " + name;
  } else if (op.type === "renameAccount") {
    const from = op.from?.trim(), name = op.name?.trim();
    const target = f.accounts.find((a) => a.name === from);
    if (!target) throw Error("Only custom accounts can be renamed");
    if (!name || [...accounts.keys()].some(
      (n) => n !== from && n.toLowerCase() === name.toLowerCase()
    ))
      throw Error("Enter a unique account name");
    if (f.entries.some((e) => e.lines.some((l) => l.account === from)) || (f.banking?.rows || []).some((r) => r.account === from) || (f.banking?.cheques || []).some((c) => c.account === from) || db.docs.some((d) => d.bankAccount === from))
      throw Error("Cannot rename an account that already has postings");
    f.accounts = f.accounts.map((a) => a.name === from ? { ...a, name } : a);
    audit = "Renamed account \xB7 " + from + " \u2192 " + name;
  } else if (op.type === "deleteAccount") {
    const name = op.name?.trim();
    const target = f.accounts.find((a) => a.name === name);
    if (!target) throw Error("Only custom accounts can be deleted");
    if (f.entries.some((e) => e.lines.some((l) => l.account === name)) || (f.banking?.rows || []).some((r) => r.account === name) || (f.banking?.cheques || []).some((c) => c.account === name) || db.docs.some((d) => d.bankAccount === name))
      throw Error("Cannot delete an account that already has postings");
    f.accounts = f.accounts.filter((a) => a.name !== name);
    audit = "Deleted account \xB7 " + name;
  } else if (op.type === "portal") {
    const doc = db.docs.find((d) => d.kind === "Sale" && d.id === op.id);
    if (!doc) throw Error("Select a sales invoice");
    const old = f.portal?.[op.id];
    if (op.clear) {
      if (!old) throw Error("No reference recorded");
      if (old.nic) throw Error("Cannot clear NIC-issued references");
      const nextPortal = { ...f.portal };
      delete nextPortal[op.id];
      f.portal = nextPortal;
      audit = "Cleared external GST reference \xB7 " + doc.no + " \xB7 " + JSON.stringify(old);
    } else {
      const irn = op.irn?.trim() || "", eway = op.eway?.trim() || "";
      if (!irn && !eway || irn && (!doc.person?.gst || !/^[a-f0-9]{64}$/i.test(irn)) || eway && !/^\d{12}$/.test(eway))
        throw Error(
          "Check registered buyer, 64-character IRN or 12-digit e-way number"
        );
      if (old?.nic && (old.irn && irn && old.irn !== irn || old.eway && eway && old.eway !== eway))
        throw Error("Cannot replace NIC references");
      if (Object.entries(f.portal || {}).some(
        ([id, r]) => id !== op.id && (irn && r.irn?.toLowerCase() === irn.toLowerCase() || eway && r.eway === eway)
      ))
        throw Error("Reference already linked");
      f.portal = {
        ...f.portal,
        [op.id]: {
          ...old,
          irn: irn || old?.irn || "",
          eway: eway || old?.eway || "",
          user,
          now
        }
      };
      audit = "External GST reference \xB7 " + doc.no + " \xB7 " + JSON.stringify(old || {}) + " \u2192 " + JSON.stringify(f.portal[op.id]);
    }
  } else if (op.type === "gstClassify") {
    const doc = db.docs.find(
      (d) => d.id === op.id && ["Sale", "Sales return"].includes(d.kind)
    );
    if (!doc) throw Error("Select an outward invoice or credit note");
    const kind = String(op.kind || "");
    if (kind && !["nil_amt", "expt_amt", "ngsup_amt", "operator"].includes(kind))
      throw Error("Check supply classification");
    const etin = String(op.etin || "").trim().toUpperCase();
    const nextClass = { ...f.gstClassifications || {} };
    if (!kind) delete nextClass[doc.id];
    else {
      if (kind === "operator" && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(etin))
        throw Error("Enter a valid 15-character operator GSTIN");
      nextClass[doc.id] = { kind, ...kind === "operator" ? { etin } : {}, user, now };
    }
    f.gstClassifications = nextClass;
    audit = "GST classification \xB7 " + doc.no + " \xB7 " + (kind || "Taxable");
  } else if (op.type === "gstFix") {
    const doc = db.docs.find(
      (d) => d.id === op.id && ["Sale", "Sales return"].includes(d.kind)
    );
    if (!doc) throw Error("Select an outward invoice or credit note");
    const fixGst = op.gst !== void 0 ? String(op.gst || "").trim().toUpperCase() : void 0;
    if (fixGst && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(fixGst))
      throw Error("Check GSTIN format");
    const lines = Array.isArray(op.lineFixes) ? op.lineFixes.map((lf) => ({
      index: Number(lf.index),
      ...lf.hsn !== void 0 ? { hsn: String(lf.hsn || "").trim() } : {},
      ...lf.unit !== void 0 ? { unit: String(lf.unit || "").trim() } : {}
    })) : [];
    const nextFixes = { ...f.gstFixes || {} };
    const existing = nextFixes[doc.id] || {};
    nextFixes[doc.id] = {
      ...existing,
      ...fixGst !== void 0 ? { gst: fixGst } : {},
      ...lines.length ? { lineFixes: lines } : {},
      user,
      now
    };
    f.gstFixes = nextFixes;
    audit = "GST metadata override \xB7 " + doc.no;
  } else if (op.type === "lock") {
    if (op.date && !validDay(op.date)) throw Error("Invalid closing date");
    const reopening = f.lock && (!op.date || op.date < f.lock);
    if (reopening && op.reason !== void 0 && !String(op.reason).trim())
      throw Error("Enter a reason for reopening or moving the closing date back");
    const reason = String(op.reason || "").trim();
    f.lock = op.date || "";
    audit = (f.lock ? "Closed through " + f.lock : "Reopened books") + (reason ? " \xB7 " + reason : "");
  } else if (op.type === "review") {
    const doc = db.docs.find(
      (d) => d.id === op.id && ["Purchase", "Purchase return"].includes(d.kind)
    );
    if (!doc || !["Pending", "Matched", "Excluded"].includes(op.status))
      throw Error("Choose a purchase and review status");
    openDate(db, doc.date);
    if (op.status !== "Pending" && !op.reference?.trim())
      throw Error("Enter evidence or the reason for exclusion");
    f.reviews = {
      ...f.reviews,
      [doc.id]: {
        status: op.status,
        reference: op.reference?.trim() || "",
        user,
        now
      }
    };
    audit = "GST review \xB7 " + doc.no + " \xB7 " + op.status;
  } else if (["journal", "reverse"].includes(op.type)) {
    openDate(db, op.date);
    const reversal = op.type === "reverse";
    const original = reversal && f.entries.find((e) => e.no === op.no);
    if (reversal && (!original || original.reverses || original.date > op.date || f.entries.some((e) => e.reverses === op.no)))
      throw Error(
        "Choose an unreversed journal and a date on or after the original"
      );
    if (!op.note?.trim()) throw Error("Enter a narration");
    const lines = reversal ? original.lines.map((l) => ({ ...l, amount: -l.amount })) : op.lines.map(({ account, amount }) => ({ account, amount }));
    validateEntry(lines, accounts);
    const no = nextNumber(f.entries, "JV-", 5);
    const entry = {
      no,
      date: op.date,
      note: op.note.trim(),
      user,
      now,
      lines,
      reverses: reversal ? original.no : ""
    };
    f.entries = [...f.entries, entry];
    audit = no + " \xB7 " + entry.note;
  } else throw Error("Unsupported accounting action");
  return { data: { ...db, finance: f, rev: db.rev + 1 }, audit };
}
function validateFinance(db) {
  if (db.finance === void 0) return;
  const f = db.finance;
  if (!Array.isArray(f?.entries) || !Array.isArray(f.accounts) || !f.reviews || f.lock && !validDay(f.lock) || f.accounts.some((a) => !groups.includes(a.group) || !a.name))
    throw Error("Invalid accounting backup");
  const accounts = chart(db);
  if (new Set([...accounts.keys()].map((n) => n.trim().toLowerCase())).size !== chart({}).size + f.accounts.length)
    throw Error("Duplicate ledger account");
  const journalIds = /* @__PURE__ */ new Set();
  for (const e of f.entries) {
    if (!validDay(e.date) || !e.no || journalIds.has(e.no))
      throw Error("Invalid journal");
    journalIds.add(e.no);
    validateEntry(e.lines, accounts);
  }
  if (f.portal) {
    const sales = new Set(
      db.docs.filter((d) => d.kind === "Sale").map((d) => d.id)
    );
    const irns = /* @__PURE__ */ new Set(), bills = /* @__PURE__ */ new Set();
    for (const [id, r] of Object.entries(f.portal)) {
      const irn = r?.irn?.toLowerCase();
      if (!sales.has(id) || !irn && !r?.eway || irn && (!/^[a-f0-9]{64}$/.test(irn) || irns.has(irn)) || r.eway && (!/^\d{12}$/.test(r.eway) || bills.has(r.eway)))
        throw Error("Invalid GST reference");
      if (irn) irns.add(irn);
      if (r.eway) bills.add(r.eway);
    }
  }
  if (f.banking !== void 0) {
    const b = f.banking;
    for (const k of ["rows", "imports", "matches", "cheques"]) {
      if (!Array.isArray(b?.[k])) throw Error("Invalid bank register");
      const ids = /* @__PURE__ */ new Set();
      for (const r of b[k]) {
        const id = k === "imports" ? r.batch : r.id;
        if (!id || ids.has(id) || k !== "imports" && (!Number.isSafeInteger(r.amount) || !r.amount) || k !== "matches" && r.account !== "Bank" && !f.accounts.some((a) => a.bank && a.name === r.account) || ["rows", "cheques"].includes(k) && !validDay(r.date))
          throw Error("Invalid bank record");
        ids.add(id);
      }
    }
    const batches = new Map(b.imports.map((r) => [r.batch, r.account]));
    const rows = /* @__PURE__ */ new Map();
    for (const row of b.rows) {
      if (batches.get(row.batch) !== row.account || typeof row.ref !== "string" || typeof row.detail !== "string")
        throw Error("Invalid statement source");
      rows.set(row.id, { account: row.account, left: row.amount });
    }
    if (b.matches.length) {
      const entries = /* @__PURE__ */ new Map();
      for (const l of books(db).ledger) {
        const id = JSON.stringify([l.account, l.id || l.no]);
        entries.set(id, (entries.get(id) || 0) + l.amount);
      }
      for (const m of b.matches) {
        const row = rows.get(m.row);
        const key2 = JSON.stringify([row?.account, m.entry]);
        const left = entries.get(key2);
        if (!row || !left || Math.sign(m.amount) !== Math.sign(left) || Math.sign(m.amount) !== Math.sign(row.left) || Math.abs(m.amount) > Math.min(Math.abs(left), Math.abs(row.left)))
          throw Error("Invalid bank allocation");
        row.left -= m.amount;
        entries.set(key2, left - m.amount);
      }
    }
  }
}
var saleKinds = ["Sale", "Sales return"];
var purchaseKinds = ["Purchase", "Purchase return"];
function voucher(d) {
  const entries = [];
  function put(account, amount) {
    if (!Number.isSafeInteger(amount)) throw Error("Invalid amount in " + d.no);
    if (amount) entries.push({ account, amount });
  }
  const sale = saleKinds.includes(d.kind), purchase = purchaseKinds.includes(d.kind), sign = d.kind.endsWith("return") ? -1 : 1;
  function money3(dir) {
    const split = Math.round(100 * (d.second || 0));
    const target = (n) => n === "Bank" ? d.bankAccount || "Bank" : n;
    put(target(d.method), dir * (d.paid - split - (d.reward?.gift || 0)));
    if (d.reward?.gift) put("Gift vouchers", dir * d.reward.gift);
    put(target(d.secondary || "UPI"), dir * split);
  }
  if (d.kind === "Advance applied") {
    put("Customer advances", d.total);
    put("Receivables", -d.total);
  } else if (d.kind === "Material issue") {
    put("Work in progress", d.total);
    put("Inventory", -d.total);
  } else if (d.kind === "Production costs") {
    put("Work in progress", d.total);
    put("Accrued expenses", -d.total);
  } else if (d.kind === "Finished goods") {
    put("Inventory", d.total);
    put("Work in progress", -d.total);
  } else if (d.kind === "Production scrap") {
    put("Production losses", d.total);
    put("Work in progress", -d.total);
  } else if (d.kind === "Goods receipt") {
    const services = total(d.lines, (l) => l.service ? l.net : 0);
    put("Inventory", d.net - services);
    put("Purchased services", services);
    put("Goods received not invoiced", -d.net);
  } else if (d.kind === "Gift issue") {
    money3(1);
    put("Gift vouchers", -d.total);
  } else if (sale || purchase) {
    money3(sale ? sign : -sign);
    put(
      sale ? "Receivables" : "Payables",
      (sale ? sign : -sign) * (d.total - d.paid)
    );
    for (const key2 of taxKeys)
      put(
        (sale ? "Output " : "Input ") + key2.toUpperCase(),
        (sale ? -sign : sign) * d[key2]
      );
    if (sale) {
      put(sign === 1 ? "Sales" : "Sales returns", -sign * d.net);
      const cost = total(
        d.lines,
        (l) => l.service ? 0 : Math.round((l.cost || 0) * l.qty)
      );
      put("Cost of goods sold", sign * cost);
      put("Inventory", -sign * cost);
    } else if (d.receiptId) {
      const grnNet = d.receiptNet ?? d.net;
      put("Goods received not invoiced", grnNet);
      put("Inventory variance", d.net - grnNet);
    } else {
      const services = total(d.lines, (l) => l.service ? l.net : 0);
      put("Inventory", sign * (d.net - services));
      put("Purchased services", sign * services);
    }
  } else if (["Receipt", "Supplier payment"].includes(d.kind)) {
    const receipt = d.kind === "Receipt", dir = receipt ? 1 : -1;
    money3(dir);
    const matched = d.allocations ? total(d.allocations, (l) => l.amount) : d.total;
    put(receipt ? "Receivables" : "Payables", -dir * matched);
    put(
      receipt ? "Customer advances" : "Supplier advances",
      -dir * (d.total - matched)
    );
  } else if (d.kind === "Expense") {
    money3(-1);
    put("Operating expenses", d.total);
  } else if (d.kind === "Adjustment") {
    const change = total(
      d.lines,
      (l) => l.service ? 0 : Math.round((l.cost || 0) * l.qty)
    ) * (d.reduce ? -1 : 1);
    put("Inventory", change);
    put("Inventory variance", -change);
  }
  if (total(entries, (l) => l.amount) !== 0)
    throw Error("Unbalanced document " + d.no);
  return entries;
}
function books(db, from = "", to = "") {
  const accounts = chart(db), ledger = [], issues = [];
  const rows = new Map(
    [...accounts].map(([account, group3]) => [
      account,
      { account, group: group3, opening: 0, dr: 0, cr: 0, closing: 0 }
    ])
  );
  function add2(source, lines) {
    for (const line of lines) {
      const row = rows.get(line.account);
      if (!row) throw Error("Unknown account on " + source.no);
      if (from && source.date < from) row.opening += line.amount;
      else {
        if (line.amount > 0) row.dr += line.amount;
        else row.cr -= line.amount;
        ledger.push({ ...source, ...line });
      }
      row.closing += line.amount;
    }
  }
  const docs = db.docs.filter((d) => !to || d.date <= to);
  for (const d of docs) {
    try {
      const lines = voucher(d);
      if (lines.some((l) => !accounts.has(l.account)))
        throw Error("Unknown payment method");
      add2(
        {
          date: d.date,
          time: d.time,
          no: d.no,
          kind: d.kind,
          detail: d.person?.name || d.expenseCategory || d.note || "",
          id: d.id
        },
        lines
      );
      if (["Receipt", "Supplier payment"].includes(d.kind) && !d.allocations)
        issues.push([
          d.no,
          "Legacy payment without allocation. Check control balance."
        ]);
      if (saleKinds.includes(d.kind) && d.lines.some((l) => !l.service && !l.cost))
        issues.push([d.no, "Zero or missing stock cost. Check gross margin."]);
    } catch (e) {
      issues.push([d.no, "Excluded \xB7 " + e.message]);
    }
  }
  for (const j of db.finance?.entries || []) {
    if (to && j.date > to) continue;
    add2(
      {
        date: j.date,
        time: j.now,
        no: j.no,
        kind: j.reverses ? "Reversal" : "Journal",
        detail: (j.reverses ? j.reverses + " \xB7 " : "") + j.note
      },
      j.lines
    );
  }
  ledger.sort((a, b) => a.date.localeCompare(b.date) || a.time - b.time);
  const trial = [...rows.values()].filter((r) => r.opening || r.dr || r.cr);
  const group2 = (g, fn) => total(
    trial.filter((r) => r.group === g),
    fn
  );
  const period = (r) => r.dr - r.cr, close = (r) => r.closing;
  const income = 0 - group2("Income", period), expenses = group2("Expenses", period), profit = income - expenses;
  const prior = 0 - group2("Income", (r) => r.opening) - group2("Expenses", (r) => r.opening);
  const assets = group2("Assets", close), liabilities = 0 - group2("Liabilities", close), equity = 0 - group2("Equity", close) + profit + prior;
  const dr = total(trial, (r) => r.dr), cr = total(trial, (r) => r.cr);
  const stock = total(
    db.items,
    (i) => i.service ? 0 : Math.round(i.stock * i.cost)
  );
  const gap = docs.length === db.docs.length ? stock - rows.get("Inventory").closing : null;
  if (gap)
    issues.push([
      "Inventory",
      "Stock value differs from the ledger. Verify opening balances, manual edits and cost rounding."
    ]);
  for (const name of ["Cash", "Receivables", "Payables"])
    if (rows.get(name).closing * (name === "Payables" ? -1 : 1) < 0)
      issues.push([
        name,
        "Unexpected balance direction. Check opening entries, credits and settlements."
      ]);
  return {
    trial,
    rows,
    ledger,
    issues,
    dr,
    cr,
    income,
    expenses,
    profit,
    prior,
    assets,
    liabilities,
    equity,
    gap,
    stock
  };
}
function gstWorking(db, from = "", to = "") {
  const docs = db.docs.filter(
    (d) => [...saleKinds, ...purchaseKinds].includes(d.kind) && (!from || d.date >= from) && (!to || d.date <= to)
  );
  const outward = [], supplies = /* @__PURE__ */ new Map(), sources = /* @__PURE__ */ new Map();
  const summary = /* @__PURE__ */ new Map(), hsn = /* @__PURE__ */ new Map(), issues = [], checks = [];
  const amounts = { out: [0, 0, 0], input: [0, 0, 0], matched: [0, 0, 0] };
  for (const d of docs) {
    const sale = saleKinds.includes(d.kind), side = sale ? "Outward" : "Inward", sign = d.kind.endsWith("return") ? -1 : 1;
    const gst2 = d.person?.gst?.trim() || "", review = db.finance?.reviews?.[d.id] || { status: "Pending" };
    const segment = sale ? gst2 ? "B2B" : "B2C" : review.status;
    const scope = d.inter ? "Interstate" : "Intrastate";
    const key2 = [side, segment, scope, d.kind].join("|");
    if (!summary.has(key2))
      summary.set(key2, [side, segment, scope, d.kind, 0, 0, 0, 0, 0, 0]);
    const row = summary.get(key2);
    row[4]++;
    row[5] += sign * d.net;
    row[9] += sign * d.total;
    taxKeys.forEach((k, i) => {
      row[6 + i] += sign * d[k];
      amounts[sale ? "out" : "input"][i] += sign * d[k];
      if (!sale && review.status === "Matched")
        amounts.matched[i] += sign * d[k];
    });
    if (!sale) checks.push({ d, review });
    const flag = (msg) => issues.push([d.no, d.date, msg]);
    if (!gst2 && !sale) flag("Missing supplier GSTIN");
    if (!d.place?.trim()) flag("Place of supply missing");
    if (!sale && !d.vendorRef?.trim()) flag("Supplier reference missing");
    if (!sale && d.vendorRef?.trim() && (gst2 || d.party)) {
      const ref = JSON.stringify([
        gst2 || d.party,
        d.vendorRef.trim().toUpperCase(),
        d.kind
      ]);
      if (sources.has(ref))
        flag("Possible duplicate supplier reference \xB7 " + sources.get(ref));
      else sources.set(ref, d.no);
    }
    if (d.kind.endsWith("return") && !d.sourceNo)
      flag("Verify original invoice for return");
    if (!d.tax && d.settings.tax === "Regular")
      flag("Classify nil, exempt or zero-rated supply manually");
    const regular = d.settings.tax === "Regular";
    const category = regular ? sale ? d.tax ? "Outward with GST" : "Outward without GST \xB7 review" : "Purchases \xB7 " + review.status : side + " \xB7 other scheme";
    if (!supplies.has(category))
      supplies.set(category, [category, 0, 0, 0, 0, 0, 0]);
    const section = supplies.get(category);
    for (const [i, k] of ["net", ...taxKeys, "tax", "total"].entries())
      section[i + 1] += sign * d[k];
    if (sale) {
      const rates = /* @__PURE__ */ new Map();
      for (const l of d.lines) {
        if (!rates.has(l.rate)) rates.set(l.rate, [0, 0]);
        const r = rates.get(l.rate);
        r[0] += l.net;
        r[1] += l.tax;
      }
      let taxSoFar = 0, centralSoFar = 0;
      for (const [rate, [net, tax]] of rates) {
        taxSoFar += tax;
        const central = d.inter ? 0 : Math.floor(taxSoFar / 2) - centralSoFar;
        centralSoFar += central;
        outward.push([
          d.date,
          d.no,
          d.kind,
          d.sourceNo || "",
          regular ? segment : "Other scheme",
          gst2,
          d.place || "Review",
          scope,
          rate,
          sign * net,
          sign * central,
          d.inter ? 0 : sign * (tax - central),
          d.inter ? sign * tax : 0,
          sign * (net + tax)
        ]);
      }
    }
    if (gst2 && !/^\d{2}[A-Z0-9]{13}$/.test(gst2)) flag("Review GSTIN format");
    if (!d.settings.gst && d.tax) flag("Seller GSTIN missing");
    if (d.lines.some((l) => !l.hsn)) flag("Missing HSN / SAC");
    if (d.inter && (d.cgst || d.sgst) || !d.inter && d.igst || d.tax !== d.cgst + d.sgst + d.igst || d.total !== d.net + d.tax || total(d.lines, (l) => l.tax) !== d.tax || total(d.lines, (l) => l.net) !== d.net)
      flag("Check tax split or document totals");
    if (d.settings.tax !== "Regular")
      flag("Separate non-regular scheme before filing");
    for (const l of d.lines) {
      const fields2 = [side, l.hsn || "Unclassified", l.unit || "", l.rate];
      const id = JSON.stringify(fields2);
      if (!hsn.has(id)) hsn.set(id, [...fields2, 0, 0, 0]);
      const r = hsn.get(id);
      r[4] = Math.round((r[4] + sign * l.qty) * 1e3) / 1e3;
      r[5] += sign * l.net;
      r[6] += sign * l.tax;
    }
  }
  return {
    docs,
    outward,
    supplies: [...supplies.values()],
    summary: [...summary.values()],
    hsn: [...hsn.values()],
    issues,
    checks,
    amounts
  };
}

// banking.ts
var import_papaparse = __toESM(require_papaparse());
var bankNames = (db) => [
  "Bank",
  ...(db.finance?.accounts || []).filter((a) => a.bank).map((a) => a.name)
];
var liquid = (db) => ["Cash", "UPI", "Card", ...bankNames(db)];
var amountOK = (n) => Number.isSafeInteger(n) && n > 0 && n <= 1e13;
function parseAmount(value) {
  const s = String(value ?? "").trim().replace(/^₹\s*/, "");
  if (!s || s === "-") return 0;
  if (!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/.test(
    s
  ))
    throw Error("Invalid amount " + s);
  const n = Math.round(Number(s.replaceAll(",", "")) * 100);
  if (n && !amountOK(Math.abs(n))) throw Error("Amount out of range");
  return n;
}
var key = (r) => JSON.stringify([
  r.date,
  r.amount,
  r.ref.trim().toUpperCase(),
  r.detail.trim().toUpperCase()
]);
var monthMap = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  sept: "09",
  oct: "10",
  nov: "11",
  dec: "12"
};
function parseBankDate(rawDate) {
  const s = String(rawDate || "").trim();
  if (validDay(s)) return s;
  let m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) return m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2})$/);
  if (m)
    return "20" + m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
  m = s.match(/^(\d{1,2})[\s/-]+([A-Za-z]{3,4})[\s/-]+(\d{2,4})$/);
  if (m) {
    const mon = monthMap[m[2].toLowerCase()];
    const yr = m[3].length === 2 ? "20" + m[3] : m[3];
    if (mon) return yr + "-" + mon + "-" + m[1].padStart(2, "0");
  }
  return s;
}
function matchColumns(header) {
  const headings = header.map(
    (s) => String(s || "").toLowerCase().replace(/[^a-z]/g, "")
  );
  const col = (...names) => headings.findIndex((n) => names.includes(n));
  const day2 = col(
    "date",
    "txndate",
    "txndt",
    "transactiondate",
    "valuedate",
    "valuedt",
    "postingdate"
  );
  const desc = col(
    "description",
    "narration",
    "narrationdescription",
    "particulars",
    "remarks",
    "details",
    "transactionremarks"
  );
  const ref = col(
    "reference",
    "ref",
    "refno",
    "utr",
    "transactionid",
    "chequeno",
    "chqrefno",
    "chqno",
    "chequerefno",
    "referenceno"
  );
  const signed = col("amount", "signedamount", "amountinr", "amountrs", "txnamount");
  const dr = col(
    "debit",
    "debitinr",
    "debitrs",
    "withdrawal",
    "withdrawalamt",
    "withdrawalamtinr",
    "withdrawalamtrs",
    "debitamount",
    "debitamountinr",
    "dr",
    "dramt"
  );
  const cr = col(
    "credit",
    "creditinr",
    "creditrs",
    "deposit",
    "depositamt",
    "depositamtinr",
    "depositamtrs",
    "creditamount",
    "creditamountinr",
    "cr",
    "cramt"
  );
  const drcr = col("drcr", "crdr", "type", "transactiontype", "ind");
  return { day: day2, desc, ref, signed, dr, cr, drcr };
}
function parseStatement(raw, prior = [], mapping) {
  if (typeof raw !== "string" || raw.length > 5e6)
    throw Error("Choose a CSV up to 5 MB");
  const parsed = import_papaparse.default.parse(raw, {
    skipEmptyLines: "greedy",
    delimitersToGuess: [",", ";", "	"]
  });
  if (parsed.errors.length) throw Error(parsed.errors[0].message);
  const allRows = parsed.data;
  if (!allRows.length || allRows.length > 20025)
    throw Error("Choose 1\u201320,000 statement rows");
  let headerIdx = mapping?.headerRow ?? -1;
  let cols = mapping?.day !== void 0 ? mapping : null;
  if (headerIdx < 0) {
    for (let i = 0; i < Math.min(25, allRows.length); i++) {
      const m = matchColumns(allRows[i]);
      if (m.day >= 0 && (m.desc >= 0 || m.ref >= 0) && (m.signed >= 0 || m.dr >= 0 && m.cr >= 0)) {
        headerIdx = i;
        cols = m;
        break;
      }
      if (m.signed >= 0 && (m.dr >= 0 || m.cr >= 0)) {
        headerIdx = i;
        cols = m;
        break;
      }
    }
  }
  if (headerIdx < 0) {
    headerIdx = 0;
    cols = matchColumns(allRows[0]);
  }
  const header = allRows[headerIdx];
  const data = allRows.slice(headerIdx + 1);
  if (!data.length || data.length > 2e4)
    throw Error("Choose 1\u201320,000 statement rows");
  const { day: day2, desc, ref, signed, dr, cr, drcr = -1 } = cols;
  if (signed >= 0 && (dr >= 0 || cr >= 0))
    throw Error("Choose one amount format per file");
  if (day2 < 0 || desc < 0 && ref < 0 || signed < 0 && (dr < 0 || cr < 0))
    throw Error(
      "Use Date, Description, Reference and either Amount or Debit and Credit"
    );
  if (signed >= 0 && dr < 0 && cr < 0 && drcr >= 0)
    throw Error(
      "Convert to signed amounts or separate debit and credit columns first"
    );
  const seen = /* @__PURE__ */ new Map();
  for (const r of prior) seen.set(key(r), (seen.get(key(r)) || 0) + 1);
  const occurrences = /* @__PURE__ */ new Map();
  const rows = [], errors = [];
  data.forEach((row, j) => {
    const lineNo = headerIdx + j + 2;
    const joined = row.map((c) => String(c ?? "").trim()).join(" ").trim();
    if (!joined || /^(total|grand total|closing balance|opening balance|end of statement|statement summary|generated on|\*+)/i.test(
      joined
    ))
      return;
    if (row.length < header.length && !String(row[day2] ?? "").trim() && !String(row[ref] ?? "").trim())
      return;
    try {
      if (row.length !== header.length) {
        if (!String(row[day2] ?? "").trim()) return;
        throw Error("Unexpected column count");
      }
      const iso = parseBankDate(row[day2]);
      const debit = dr >= 0 ? parseAmount(row[dr]) : 0, credit = cr >= 0 ? parseAmount(row[cr]) : 0;
      if (debit < 0 || credit < 0 || debit && credit)
        throw Error("Check debit and credit");
      const amount = dr >= 0 && cr >= 0 ? credit - debit : parseAmount(row[signed]);
      const r = {
        date: iso,
        detail: desc >= 0 ? row[desc]?.trim() || "" : "",
        ref: ref >= 0 ? row[ref]?.trim() || "" : "",
        amount,
        line: lineNo
      };
      if (!validDay(iso) || !amount || !r.detail && !r.ref)
        throw Error("Check date, amount and reference");
      const k = key(r), number = (occurrences.get(k) || 0) + 1;
      occurrences.set(k, number);
      rows.push({
        ...r,
        duplicate: number <= (seen.get(k) || 0),
        repeated: number > 1
      });
    } catch (e) {
      if (errors.length < 50) errors.push("Row " + lineNo + " \xB7 " + e.message);
    }
  });
  if (errors.length) {
    throw Error(
      errors.slice(0, 5).join("; ") + (errors.length > 5 ? ` (+${errors.length - 5} more errors)` : "")
    );
  }
  if (!rows.length) throw Error("No valid statement rows found");
  return rows;
}
function bankReport(db, account, to = "") {
  const report = books(db, "", to), b = db.finance?.banking || {};
  const statement = (b.rows || []).filter((r) => r.account === account && (!to || r.date <= to)).map((r) => ({ ...r, left: r.amount }));
  const entries = /* @__PURE__ */ new Map();
  for (const l of report.ledger.filter((l2) => l2.account === account)) {
    const id = l.id || l.no;
    const row = entries.get(id) || { ...l, id, amount: 0, left: 0 };
    row.amount += l.amount;
    row.left = row.amount;
    entries.set(id, row);
  }
  const byId = new Map(statement.map((r) => [r.id, r]));
  const matches = [];
  for (const m of b.matches || []) {
    const r = byId.get(m.row), l = entries.get(m.entry);
    if (!r || !l) continue;
    r.left -= m.amount;
    l.left -= m.amount;
    matches.push({ ...m, ref: r.ref || r.detail, no: l.no, date: r.date });
  }
  const ledger = [...entries.values()].filter((l) => l.amount);
  return {
    statement,
    ledger,
    matches,
    closing: report.rows.get(account)?.closing || 0,
    bookOpen: sum(ledger, (l) => l.left),
    bankOpen: sum(statement, (r) => r.left)
  };
}
function cashFlow(db, from = "", to = "") {
  const r = books(db, from, to), names = liquid(db), lines = /* @__PURE__ */ new Map();
  for (const l of r.ledger.filter((l2) => names.includes(l2.account))) {
    const id = l.id || l.no;
    const row = lines.get(id) || { ...l, amount: 0 };
    row.amount += l.amount;
    lines.set(id, row);
  }
  const rows = [...lines.values()].filter((l) => l.amount);
  const opening = sum(names, (n) => r.rows.get(n).opening), closing = sum(names, (n) => r.rows.get(n).closing);
  return {
    rows,
    opening,
    closing,
    inflow: sum(rows, (l) => Math.max(l.amount, 0)),
    outflow: sum(rows, (l) => Math.max(-l.amount, 0))
  };
}
function bankAction(db, op, user) {
  const { action, account, amount } = op;
  const b = {
    rows: [],
    matches: [],
    cheques: [],
    imports: [],
    ...db.finance?.banking || {}
  };
  const bank = bankNames(db);
  let next = db;
  let audit = "Banking \xB7 " + action + " \xB7 " + (account || "");
  if (action === "account") {
    next = financeAction(
      db,
      { type: "account", group: "Assets", name: op.name },
      user
    ).data;
    next.finance.accounts.at(-1).bank = true;
    audit += " " + op.name.trim();
  } else if (action === "transfer") {
    const { from, to, note } = op;
    if (from === to || ![from, to].every((n) => liquid(db).includes(n)) || !amountOK(amount) || !note?.trim())
      throw Error("Choose different accounts, amount and reference");
    if ([from, to].includes("Cash") && activeShift(db)) {
      if (op.date !== date())
        throw Error("Use today for an open drawer transfer");
      next = shiftAction(
        db,
        {
          type: from === "Cash" ? "out" : "in",
          amount,
          note: "Transfer \xB7 " + note
        },
        user,
        "Owner"
      );
    }
    const result = financeAction(
      next,
      {
        type: "journal",
        date: op.date,
        note: "Transfer \xB7 " + note,
        lines: [
          { account: from, amount: -amount },
          { account: to, amount }
        ]
      },
      user
    );
    next = result.data;
    audit = result.audit;
  } else {
    if (!bank.includes(account)) throw Error("Select a bank account");
    if (action === "import") {
      const prior = b.rows.filter((r) => r.account === account);
      const rows = parseStatement(op.raw, prior, op.mapping).filter((r) => !r.duplicate);
      if (!rows.length) throw Error("All rows already imported");
      const batch = uid();
      b.imports = [
        {
          batch,
          account,
          name: op.file,
          now: Date.now(),
          user,
          count: rows.length
        },
        ...b.imports
      ];
      b.rows = [
        ...b.rows,
        ...rows.map((r) => ({ ...r, id: uid(), batch, account }))
      ];
      audit += " \xB7 " + rows.length + " rows";
    } else if (action === "removeImport") {
      const target = b.imports.find(
        (i) => i.batch === op.batch && i.account === account
      );
      if (!target) throw Error("Import batch not found");
      const ids = new Set(
        b.rows.filter((r) => r.batch === target.batch).map((r) => r.id)
      );
      if (b.matches.some((m) => ids.has(m.row)))
        throw Error("Unmatch rows from this import first");
      b.rows = b.rows.filter((r) => r.batch !== target.batch);
      b.imports = b.imports.filter((i) => i.batch !== target.batch);
      audit += " \xB7 removed " + target.name + " (" + target.count + " rows)";
    } else if (action === "match" || action === "undo") {
      const r = bankReport(db, account);
      const original = action === "undo" ? r.matches.find((m) => m.id === op.id) : null;
      if (action === "undo" && !original) throw Error("Match not found");
      const row = r.statement.find((l) => l.id === (original?.row || op.row)), entry = r.ledger.find((l) => l.id === (original?.entry || op.entry));
      if (!row || !entry)
        throw Error("Select a statement row and ledger entry");
      openDate(db, row.date);
      openDate(db, entry.date);
      if (original) b.matches = b.matches.filter((m) => m.id !== original.id);
      else {
        if (!amountOK(amount) || Math.sign(row.left) !== Math.sign(entry.left) || amount > Math.min(Math.abs(entry.left), Math.abs(row.left)))
          throw Error("Check direction and remaining amounts");
        b.matches = [
          {
            id: uid(),
            row: row.id,
            entry: entry.id,
            amount: amount * Math.sign(row.left),
            user,
            now: Date.now()
          },
          ...b.matches
        ];
      }
      audit += " \xB7 " + entry.no + " \xB7 " + row.line;
    } else if (action === "cheque") {
      const number = String(op.number || "").trim();
      if (!number || !amountOK(amount) || !validDay(op.date) || !["Received", "Issued"].includes(op.direction) || !db.parties.some((p) => p.id === op.party))
        throw Error("Check cheque details");
      if (b.cheques.some(
        (c) => c.account === account && c.number === number && c.direction === op.direction && (op.direction === "Issued" || c.party === op.party)
      ))
        throw Error("Cheque already registered");
      b.cheques = [
        {
          id: uid(),
          account,
          number,
          party: op.party,
          amount,
          direction: op.direction,
          date: op.date,
          note: op.note,
          status: "Pending",
          user
        },
        ...b.cheques
      ];
      audit += " \xB7 " + number;
    } else if (action === "resolve") {
      const c = b.cheques.find(
        (c2) => c2.id === op.id && c2.account === account && c2.status === "Pending"
      );
      if (!c || !["Cleared", "Bounced", "Cancelled"].includes(op.status))
        throw Error("Select a pending cheque");
      openDate(db, op.date);
      if (op.date > date()) throw Error("Resolution date is in the future");
      if (op.status === "Cleared") {
        if (op.date < c.date) throw Error("Clearance precedes cheque date");
        const kind = c.direction === "Received" ? "Receipt" : "Supplier payment";
        next = post(db, {
          ...blank(kind),
          method: "Bank",
          bankAccount: account,
          party: c.party,
          date: op.date,
          amount: c.amount / 100,
          note: "Cheque " + c.number,
          target: op.target || ""
        });
      } else if (!op.note?.trim()) throw Error("Give a reason");
      b.cheques = b.cheques.map(
        (x) => x === c ? {
          ...c,
          status: op.status,
          resolved: op.date,
          reason: op.note,
          resolvedBy: user,
          document: next === db ? "" : next.docs[0].no
        } : x
      );
      audit += " \xB7 " + c.number + " \xB7 " + op.status;
    } else throw Error("Unknown bank action");
  }
  return {
    data: {
      ...next,
      rev: db.rev + 1,
      finance: {
        accounts: [],
        entries: [],
        reviews: {},
        lock: "",
        ...next.finance,
        banking: b
      }
    },
    audit
  };
}

// gst-export.ts
var money = (n) => n / 100;
var day = (s) => s.split("-").reverse().join("-");
var states = "|Jammu and Kashmir|Himachal Pradesh|Punjab|Chandigarh|Uttarakhand|Haryana|Delhi|Rajasthan|Uttar Pradesh|Bihar|Sikkim|Arunachal Pradesh|Nagaland|Manipur|Mizoram|Tripura|Meghalaya|Assam|West Bengal|Jharkhand|Odisha|Chhattisgarh|Madhya Pradesh|Gujarat||Dadra and Nagar Haveli and Daman and Diu|Maharashtra||Karnataka|Goa|Lakshadweep|Kerala|Tamil Nadu|Puducherry|Andaman and Nicobar Islands|Telangana|Andhra Pradesh|Ladakh".split(
  "|"
);
function stateCode(value) {
  const s = String(value ?? "").trim().toLowerCase().replaceAll("&", "and");
  const n = /^\d{1,2}$/.test(s) ? Number(s) : states.findIndex((x) => x.toLowerCase() === s);
  if (!states[n])
    throw Error("Enter a valid place of supply (state name or code)");
  return String(n).padStart(2, "0");
}
function gst(value) {
  const id = String(value || "").trim().toUpperCase();
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/.test(id))
    throw Error("Check GSTIN format");
  const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const checksum = [...id.slice(0, 14)].reduce((total2, c, i) => {
    const value2 = alphabet.indexOf(c) * (i % 2 + 1);
    return total2 + Math.floor(value2 / 36) + value2 % 36;
  }, 0);
  if (id[14] !== alphabet[(36 - checksum % 36) % 36])
    throw Error("Check GSTIN checksum");
  stateCode(id.slice(0, 2));
  return id;
}
function uqcCode(value, service = false) {
  if (service) return "OTH";
  const key2 = String(value || "").trim().toUpperCase();
  const code = {
    PC: "PCS",
    PIECE: "PCS",
    PIECES: "PCS",
    KG: "KGS",
    KILO: "KGS",
    KILOS: "KGS",
    G: "GMS",
    GM: "GMS",
    GRAM: "GMS",
    GRAMS: "GMS",
    L: "LTR",
    LITER: "LTR",
    LITERS: "LTR",
    LITRE: "LTR",
    LITRES: "LTR",
    ML: "MLT",
    CM: "CMS",
    M: "MTR",
    METER: "MTR",
    METRE: "MTR",
    NO: "NOS",
    UNIT: "NOS",
    UNITS: "NOS",
    PAIR: "PRS",
    PAIRS: "PRS",
    DOZEN: "DOZ",
    PKT: "PAC",
    PKTS: "PAC",
    PACK: "PAC",
    PACKS: "PAC",
    PACKET: "PAC",
    PACKETS: "PAC",
    BOTTLE: "BTL",
    BOTTLES: "BTL",
    CARTON: "CTN",
    CARTONS: "CTN",
    BOXES: "BOX",
    BAGS: "BAG",
    ROLL: "ROL",
    ROLLS: "ROL",
    TUBE: "TUB",
    TUBES: "TUB",
    TIN: "CAN",
    TINS: "CAN"
  }[key2] || key2;
  if (!"BAG BAL BDL BKL BOU BOX BTL BUN CAN CBM CCM CMS CTN DOZ DRM GGK GMS GRS GYD KGS KLR KME MLT MTR MTS NOS PAC PCS PRS QTL ROL SET SQF SQM SQY TBS TGM THD TON TUB UGS UNT YDS OTH LTR".split(" ").includes(code))
    return "";
  return code;
}
function unit(l) {
  const code = uqcCode(l.unit, l.service);
  if (!code)
    throw Error(
      `Review GST unit '${l.unit || ""}' for ${l.name} (use UQC e.g. PCS, KGS, LTR, NOS, BOX, PAC)`
    );
  return code;
}
function check(d, zero = false) {
  if (d.settings.tax !== "Regular") throw Error("Regular GST only");
  const seller = gst(d.settings.gst), buyer = d.person?.gst?.trim() ? gst(d.person.gst) : "", pos = stateCode(d.place);
  if (buyer === seller) throw Error("Seller and buyer GSTIN are identical");
  if (pos !== seller.slice(0, 2) !== !!d.inter)
    throw Error("Place of supply conflicts with tax split");
  if (!validDay(d.date) || !/^([a-zA-Z1-9])[a-zA-Z0-9/-]{0,15}$/.test(d.no))
    throw Error("Check document number and date");
  let net = 0, tax = 0;
  const lines = d.lines.map((l) => {
    if (!zero && !/^(?:\d{4}|\d{6}|\d{8})$/.test(l.hsn || ""))
      throw Error("Check HSN/SAC for " + l.name);
    if (!((zero ? l.rate === 0 && l.tax === 0 : l.rate > 0) && l.rate <= 100 && l.net > 0 && l.qty > 0) || !Number.isSafeInteger(l.tax) || Math.abs(l.net * l.rate / 100 - l.tax) > 1)
      throw Error("Review zero, exempt or inconsistent line \xB7 " + l.name);
    const c = d.inter ? 0 : Math.floor((tax + l.tax) / 2) - Math.floor(tax / 2);
    tax += l.tax;
    net += l.net;
    return {
      ...l,
      uqc: zero ? "" : unit(l),
      cgst: c,
      sgst: d.inter ? 0 : l.tax - c,
      igst: d.inter ? l.tax : 0
    };
  });
  if (!lines.length || net !== d.net || tax !== d.tax || net + tax !== d.total || d.igst !== (d.inter ? tax : 0) || d.cgst !== (d.inter ? 0 : Math.floor(tax / 2)) || d.sgst !== (d.inter ? 0 : Math.ceil(tax / 2)))
    throw Error("Invoice totals do not reconcile");
  return { seller, buyer, pos, lines };
}
function group(map, key2, seed) {
  if (!map.has(key2)) map.set(key2, seed);
  return map.get(key2);
}
function add(target, l, sign = 1) {
  for (const [field, key2] of Object.entries({
    txval: "net",
    iamt: "igst",
    camt: "cgst",
    samt: "sgst"
  }))
    target[field] = (target[field] || 0) + sign * l[key2];
  target.csamt = 0;
}
function rupees(r) {
  const result = { ...r };
  for (const key2 of ["txval", "iamt", "camt", "samt", "val"])
    if (key2 in r) result[key2] = money(r[key2]);
  return result;
}
function gstr1(db, month, format = "GST3.2.4", classifications = {}, excludeFlagged = false) {
  const sample = format === "GST3.2.4", nil = /* @__PURE__ */ new Map(), operators = /* @__PURE__ */ new Map(), descriptions = /* @__PURE__ */ new Map();
  const issues = [], issueDocs = {}, excluded = [], rows = [], b2b = /* @__PURE__ */ new Map(), cdnr = /* @__PURE__ */ new Map(), b2cl = /* @__PURE__ */ new Map(), b2cs = /* @__PURE__ */ new Map(), hsn = /* @__PURE__ */ new Map(), series = /* @__PURE__ */ new Map();
  const seen = /* @__PURE__ */ new Set();
  const mergedClass = { ...db.finance?.gstClassifications || {}, ...classifications };
  const fixes = db.finance?.gstFixes || {};
  let gstin = "", fatalIssue = false;
  if (!/^\d{4}-(0[1-9]|1[012])$/.test(month) || sample && month < "2025-05") {
    issues.push([
      "Period",
      sample ? "Choose May 2025 or later (or switch to Previous Omega format)" : "Choose a valid month"
    ]);
    fatalIssue = true;
  }
  try {
    gstin = gst(db.settings.gst);
    if (db.settings.tax !== "Regular") throw Error("Regular GST only");
  } catch (e) {
    issues.push(["Company", e.message]);
    fatalIssue = true;
  }
  const docs = db.docs.filter(
    (d) => ["Sale", "Sales return"].includes(d.kind) && d.date.slice(0, 7) === month
  );
  const originals = /* @__PURE__ */ new Map();
  if (docs.some((d) => d.kind === "Sales return")) {
    for (const sale of db.docs)
      if (sale.kind === "Sale") originals.set(sale.no, sale);
  }
  for (const rawDoc of docs) {
    const fix = fixes[rawDoc.id];
    const d = fix ? {
      ...rawDoc,
      person: fix.gst !== void 0 ? { ...rawDoc.person, gst: fix.gst } : rawDoc.person,
      lines: Array.isArray(fix.lineFixes) ? rawDoc.lines.map((l, idx) => {
        const lf = fix.lineFixes.find((x) => x.index === idx);
        return lf ? {
          ...l,
          ...lf.hsn !== void 0 ? { hsn: lf.hsn } : {},
          ...lf.unit !== void 0 ? { unit: lf.unit } : {}
        } : l;
      }) : rawDoc.lines
    } : rawDoc;
    try {
      const review = sample ? mergedClass[d.id] : void 0;
      const kind = review?.kind || "";
      if (kind && !["nil_amt", "expt_amt", "ngsup_amt", "operator"].includes(kind))
        throw Error("Check supply classification");
      const zero = !!kind && kind !== "operator";
      const { seller, buyer, pos, lines } = check(d, zero);
      if (seller !== gstin)
        throw Error("GSTIN differs from current registration");
      if (seen.has(d.no)) throw Error("Duplicate document");
      seen.add(d.no);
      const credit = d.kind === "Sales return", sign = credit ? -1 : 1;
      const large = !buyer && d.inter && d.total > 1e7;
      if (credit) {
        const source = originals.get(d.sourceNo);
        if (!source || source.date > d.date || source.person?.gst !== d.person?.gst || stateCode(source.place) !== pos)
          throw Error("Review original invoice for credit note");
        if (!buyer && source.inter && source.total > 1e7)
          throw Error("B2CL credit note requires CDNUR review");
      }
      if (zero) {
        if (credit) throw Error("Review zero-rate credit separately");
        const sply_ty = (d.inter ? "INTER" : "INTRA") + (buyer ? "B2B" : "B2C");
        const n = group(nil, sply_ty, {
          sply_ty,
          nil_amt: 0,
          expt_amt: 0,
          ngsup_amt: 0
        });
        n[kind] += d.net;
        group(series, 1, []).push(d.no);
        rows.push([d.no, "NIL \xB7 " + kind, pos, 0, 0, d.total]);
        continue;
      }
      if (kind === "operator") {
        const etin = gst(review.etin);
        if (etin === gstin) throw Error("Check operator GSTIN");
        const op = group(operators, etin, {
          etin,
          suppval: 0,
          igst: 0,
          cgst: 0,
          sgst: 0,
          cess: 0
        });
        op.suppval += sign * d.net;
        for (const key2 of ["igst", "cgst", "sgst"]) op[key2] += sign * d[key2];
      }
      const section = buyer ? credit ? "CDNR" : "B2B" : large ? "B2CL" : "B2CS";
      const rates = /* @__PURE__ */ new Map();
      for (const l of lines) {
        add(group(rates, l.rate, { rt: l.rate }), l);
        const type = buyer ? "hsn_b2b" : "hsn_b2c", uqc = l.service ? "NA" : l.uqc;
        const h = group(hsn, [type, l.hsn, l.rate, uqc].join("|"), {
          type,
          hsn_sc: String(l.hsn),
          rt: l.rate,
          uqc,
          qty: 0,
          val: 0
        });
        if (sample && !descriptions.has(h))
          descriptions.set(h, l.name || String(l.hsn));
        h.qty += l.service ? 0 : sign * Math.round(l.qty * 1e3);
        h.val += sign * (l.net + l.tax);
        add(h, l, sign);
        if (section === "B2CS")
          add(
            group(b2cs, pos + "-" + l.rate, {
              sply_ty: d.inter ? "INTER" : "INTRA",
              ...sample ? { typ: "OE" } : { ty: "OE" },
              pos,
              rt: l.rate
            }),
            l,
            sign
          );
      }
      const itms = [...rates.values()].map((r, i) => ({
        num: i + 1,
        itm_det: rupees(r)
      }));
      if (sample && section === "B2CL")
        for (const item of itms) {
          delete item.itm_det.camt;
          delete item.itm_det.samt;
        }
      const invoice = {
        inum: d.no,
        idt: day(d.date),
        val: money(d.total),
        itms
      };
      if (section === "B2B")
        group(b2b, buyer, { ctin: buyer, inv: [] }).inv.push({
          ...invoice,
          pos,
          rchrg: "N",
          inv_typ: "R"
        });
      if (section === "CDNR")
        group(cdnr, buyer, { ctin: buyer, nt: [] }).nt.push({
          ntty: "C",
          nt_num: d.no,
          nt_dt: day(d.date),
          val: invoice.val,
          pos,
          rchrg: "N",
          inv_typ: "R",
          itms
        });
      if (section === "B2CL")
        group(b2cl, pos, { pos, inv: [] }).inv.push(invoice);
      group(series, credit ? 5 : 1, []).push(d.no);
      rows.push([
        d.no,
        section,
        pos,
        sign * d.net,
        sign * d.tax,
        sign * d.total
      ]);
    } catch (e) {
      issues.push([d.no, e.message]);
      issueDocs[d.no] = d.id;
      if (excludeFlagged) excluded.push([d.no, e.message]);
    }
  }
  const doc_det = [];
  for (const [doc_num, numbers] of series) {
    numbers.sort((a, b) => a.localeCompare(b, void 0, { numeric: true }));
    const docs2 = [];
    for (const n of numbers) {
      const prev = docs2.at(-1), match = n.match(/^(.*-)(\d+)$/);
      if (prev && match && prev.to.startsWith(match[1]) && Number(prev.to.slice(match[1].length)) + 1 === Number(match[2])) {
        prev.to = n;
        prev.totnum++;
        prev.net_issue++;
      } else
        docs2.push({
          num: docs2.length + 1,
          from: n,
          to: n,
          totnum: 1,
          cancel: 0,
          net_issue: 1
        });
    }
    doc_det.push({ doc_num, docs: docs2 });
  }
  const payload = {
    gstin,
    fp: month.slice(5) + month.slice(0, 4),
    ...sample ? { version: "GST3.2.4", hash: "hash" } : {},
    doc_issue: { doc_det },
    hsn: {}
  };
  if (nil.size)
    payload.nil = {
      inv: [...nil.values()].map(
        ({ sply_ty, expt_amt, nil_amt, ngsup_amt }) => ({
          sply_ty,
          expt_amt: money(expt_amt),
          nil_amt: money(nil_amt),
          ngsup_amt: money(ngsup_amt)
        })
      )
    };
  if (operators.size)
    payload.supeco = {
      clttx: [...operators.values()].map(
        ({ etin, suppval, igst, cgst, sgst, cess }) => ({
          etin,
          suppval: money(suppval),
          igst: money(igst),
          cgst: money(cgst),
          sgst: money(sgst),
          cess: money(cess)
        })
      )
    };
  for (const type of ["hsn_b2b", "hsn_b2c"]) {
    const list = [...hsn.values()].filter((h) => h.type === type).map((entry, i) => {
      const { type: type2, qty, val, ...h } = entry;
      return {
        ...rupees(h),
        ...sample ? { desc: descriptions.get(entry) } : { val: money(val) },
        qty: qty / 1e3,
        num: i + 1
      };
    });
    if (list.length) payload.hsn[type] = list;
  }
  for (const [key2, map] of Object.entries({ b2b, cdnr, b2cl, b2cs }))
    if (map.size) payload[key2] = [...map.values()].map(rupees);
  if (!docs.length) {
    issues.push([
      "Period",
      "No outward invoices. Nil returns require separate review."
    ]);
    fatalIssue = true;
  }
  const canExport = !fatalIssue && rows.length > 0 && (!issues.length || excludeFlagged);
  return {
    rows,
    issues,
    issueDocs,
    excluded,
    json: canExport ? payload : null
  };
}
function supplyJSON(d, v, mode) {
  if (d.kind !== "Sale") throw Error("Select a sales invoice");
  const { seller, buyer, pos, lines } = check(d);
  const text = (s, label, min = 1, max = 100) => {
    const value = String(s || "").trim();
    if (value.length < min || value.length > max)
      throw Error("Check " + label + " (" + min + "\u2013" + max + " characters)");
    return value;
  };
  function party(id, name, address, loc, pin, state) {
    if (!/^[1-9]\d{5}$/.test(pin)) throw Error("Enter six-digit PIN codes");
    return {
      Gstin: id || "URP",
      LglNm: text(name, "legal name", 3),
      Addr1: text(address, "address", 3),
      Loc: text(loc, "city", 3, 50),
      Pin: Number(pin),
      Stcd: state
    };
  }
  const a = party(
    seller,
    d.settings.name,
    v.fromAddress,
    v.fromCity,
    v.fromPin,
    seller.slice(0, 2)
  );
  const b = party(
    buyer,
    d.person?.name || v.buyerName,
    v.toAddress,
    v.toCity,
    v.toPin,
    buyer ? buyer.slice(0, 2) : pos
  );
  if (b.Stcd !== pos)
    throw Error(
      "Different billing and shipping states require separate review"
    );
  let transport;
  if (mode !== "E-invoice") {
    if (!lines.some((l) => !l.service)) throw Error("No goods to transport");
    if (!/^\d{1,4}$/.test(v.distance) || Number(v.distance) > 4e3)
      throw Error("Check distance in km");
    const vehicle = String(v.vehicle || "").toUpperCase().replace(/[ -]/g, "");
    if (!/^[A-Z0-9]{4,15}$/.test(vehicle)) throw Error("Check vehicle number");
    transport = {
      TransMode: "1",
      Distance: Number(v.distance),
      VehNo: vehicle,
      VehType: v.vehicleType === "O" ? "O" : "R"
    };
  }
  if (mode === "E-way bill") {
    if (lines.some((l) => String(l.hsn).startsWith("0")))
      throw Error("Review leading zero HSN in the transport utility");
    if (d.settings.irn && buyer)
      throw Error("Use the IRP workflow for this invoice");
    if (lines.some((l) => l.service))
      throw Error("Separate goods and services for transport review");
    return {
      version: "1.0.0621",
      billLists: [
        {
          userGstin: seller,
          supplyType: "O",
          subSupplyType: "1",
          docType: "INV",
          docNo: d.no,
          docDate: day(d.date).replaceAll("-", "/"),
          transactionType: 1,
          fromGstin: seller,
          fromTrdName: a.LglNm,
          fromAddr1: a.Addr1,
          fromPlace: a.Loc,
          fromPincode: a.Pin,
          fromStateCode: +a.Stcd,
          actualFromStateCode: +a.Stcd,
          toGstin: b.Gstin,
          toTrdName: b.LglNm,
          toAddr1: b.Addr1,
          toPlace: b.Loc,
          toPincode: b.Pin,
          toStateCode: +b.Stcd,
          actualToStateCode: +b.Stcd,
          totalValue: money(d.net),
          cgstValue: money(d.cgst),
          sgstValue: money(d.sgst),
          igstValue: money(d.igst),
          cessValue: 0,
          cessNonAdvolValue: 0,
          otherValue: 0,
          totInvValue: money(d.total),
          transMode: 1,
          transDistance: String(transport.Distance),
          vehicleNo: transport.VehNo,
          vehicleType: transport.VehType,
          itemList: lines.map((l) => ({
            productName: l.name,
            productDesc: l.name,
            hsnCode: +l.hsn,
            quantity: l.qty,
            qtyUnit: l.uqc,
            taxableAmount: money(l.net),
            cgstRate: d.inter ? 0 : l.rate / 2,
            sgstRate: d.inter ? 0 : l.rate / 2,
            igstRate: d.inter ? l.rate : 0,
            cessRate: 0,
            cessNonAdvol: 0
          }))
        }
      ]
    };
  }
  if (!buyer) throw Error("A registered B2B buyer is required");
  const ItemList = lines.map((l, i) => {
    const gross = d.settings.inclusive ? l.net : l.net + l.part;
    return {
      SlNo: String(i + 1),
      PrdDesc: l.name,
      IsServc: l.service ? "Y" : "N",
      HsnCd: String(l.hsn),
      Qty: l.qty,
      Unit: l.uqc,
      UnitPrice: +(money(gross) / l.qty).toFixed(3),
      TotAmt: money(gross),
      Discount: money(gross - l.net),
      AssAmt: money(l.net),
      GstRt: l.rate,
      IgstAmt: money(l.igst),
      CgstAmt: money(l.cgst),
      SgstAmt: money(l.sgst),
      TotItemVal: money(l.net + l.tax)
    };
  });
  return [
    {
      Version: "1.1",
      TranDtls: { TaxSch: "GST", SupTyp: "B2B", RegRev: "N", IgstOnIntra: "N" },
      DocDtls: { Typ: "INV", No: d.no, Dt: day(d.date).replaceAll("-", "/") },
      SellerDtls: a,
      BuyerDtls: { ...b, Pos: pos },
      ItemList,
      ValDtls: {
        AssVal: money(d.net),
        CgstVal: money(d.cgst),
        SgstVal: money(d.sgst),
        IgstVal: money(d.igst),
        TotInvVal: money(d.total)
      },
      ...transport ? { EwbDtls: transport } : {}
    }
  ];
}

// migration.ts
var fields = {
  items: "name sku barcode category price cost stock unit rate hsn warehouse batch expiry service".split(
    " "
  ),
  parties: "name type phone gst address limit".split(" ")
};
var aliases = {
  itemname: "name",
  productname: "name",
  partyname: "name",
  customername: "name",
  suppliername: "name",
  itemcode: "sku",
  sellingprice: "price",
  saleprice: "price",
  purchaseprice: "cost",
  openingstock: "stock",
  taxrate: "rate",
  gstrate: "rate",
  gstin: "gst",
  creditlimit: "limit",
  mobile: "phone",
  hsncode: "hsn",
  partytype: "type"
};
function normalizeDate(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (validDay(s)) return s;
  const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) return m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
  return s;
}
function preview(db, kind, grid) {
  const inventory = kind === "items", cols = fields[kind];
  if (!grid.length || grid.length > 10001)
    throw Error("Use a header and up to 10,000 rows");
  const keys = grid[0].map((c) => {
    const k = String(c ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
    return aliases[k] || k;
  });
  const missing = (inventory ? ["name", "sku", "price"] : ["name", "type"]).filter((k) => !keys.includes(k));
  if (missing.length) throw Error("Missing columns \xB7 " + missing.join(", "));
  if (cols.some((k) => keys.indexOf(k) !== keys.lastIndexOf(k)))
    throw Error("Duplicate columns");
  const ids = /* @__PURE__ */ new Set();
  function reserve(r) {
    const values = (inventory ? [r.sku, r.barcode] : ["name:" + r.name, r.gst && "gst:" + r.gst]).filter(Boolean).map((x) => String(x).trim().toUpperCase());
    if (values.some((x) => ids.has(x))) return false;
    values.forEach((x) => ids.add(x));
    return true;
  }
  db[kind].forEach(reserve);
  const siteList = inventory ? warehouses(db) : [];
  const records = [], errors = [];
  grid.slice(1).forEach((row, i) => {
    if (!row?.some((c) => String(c ?? "").trim())) return;
    try {
      let number = function(k, digits = 2) {
        const s = (r[k] || "0").replace(/^₹\s*/i, "").replaceAll(",", "").trim(), n = Number(s);
        if (!/^\d+(\.\d+)?$/.test(s) || (s.split(".")[1]?.length || 0) > digits || n > 1e10)
          throw Error("Invalid " + k);
        return n;
      };
      const r = { id: uid() };
      for (const k of cols) {
        const cell = row[keys.indexOf(k)];
        r[k] = cell instanceof Date ? cell.toISOString().slice(0, 10) : String(cell ?? "").trim();
      }
      if (!r.name) throw Error("Missing name");
      if (inventory) {
        if (!r.sku || !r.price) throw Error("Missing SKU or price");
        r.price = paise(number("price"));
        r.cost = paise(number("cost"));
        r.rate = number("rate");
        r.stock = number("stock", 3);
        r.expiry = normalizeDate(r.expiry);
        if (r.rate > 100 || r.expiry && !validDay(r.expiry))
          throw Error("Check tax rate (0\u2013100) or expiry date");
        if (!/^(yes|no|true|false|1|0)?$/i.test(r.service))
          throw Error("Use yes or no for service");
        r.service = /^(true|yes|1)$/i.test(r.service);
        if (r.service && r.stock) throw Error("Services cannot have stock");
        r.unit ||= r.service ? "service" : "pcs";
        if (!r.service && r.hsn && !/^(?:\d{4}|\d{6}|\d{8})$/.test(r.hsn))
          throw Error("HSN must be 4, 6 or 8 digits");
        if (!r.service && r.unit && !uqcCode(r.unit, false))
          throw Error(`Invalid GST unit '${r.unit}' (use e.g. pcs, kgs, ltr, box, pac)`);
        if (r.warehouse) {
          const wh = siteList.find(
            (s) => s.id.toLowerCase() === r.warehouse.toLowerCase() || s.name.toLowerCase() === r.warehouse.toLowerCase()
          );
          if (!wh)
            throw Error(
              `Unknown warehouse '${r.warehouse}'. Create it in Warehouses first.`
            );
          if (wh.id && r.stock > 0) r.locations = { [wh.id]: r.stock };
          r.warehouse = wh.name;
        }
      } else {
        r.type = ["Customer", "Supplier", "Both"].find(
          (t) => t.toLowerCase() === r.type.toLowerCase()
        );
        if (!r.type) throw Error("Use Customer, Supplier or Both");
        r.limit = number("limit");
        r.gst = r.gst.toUpperCase();
        if (r.gst) gst(r.gst);
      }
      if (!reserve(r))
        throw Error(
          inventory ? "Duplicate SKU or barcode" : "Duplicate name or GSTIN"
        );
      records.push(r);
    } catch (e) {
      errors.push([i + 2, e.message]);
    }
  });
  if (!records.length && !errors.length) throw Error("No data rows");
  return {
    records,
    errors,
    ignored: keys.filter((k) => k && !cols.includes(k))
  };
}

// model.ts
var date = (d = /* @__PURE__ */ new Date()) => new Date(+d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
var uid = () => crypto.randomUUID();
var money2 = (v) => (v < 0 ? "-" : "") + "\u20B9" + (Math.abs(v) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
var paise = (v) => Math.round(+v * 100);
var sum = (arr, fn) => arr.reduce((s, x) => s + fn(x), 0);
var types = [
  "Sale",
  "Quotation",
  "Proforma",
  "Delivery challan",
  "Purchase",
  "Purchase order",
  "Sales return",
  "Purchase return",
  "Receipt",
  "Supplier payment",
  "Expense",
  "Production",
  "Adjustment",
  "KOT",
  "Sales order"
];
var cash = ["Receipt", "Supplier payment", "Expense"];
function blank(kind = "Sale") {
  return {
    kind,
    lines: [],
    party: "",
    discount: 0,
    table: "",
    note: "",
    inter: false,
    method: "Cash",
    paid: "",
    second: 0,
    amount: 0,
    id: uid(),
    date: date()
  };
}
function calculate(x, s) {
  const subtotal = sum(
    x.lines,
    (l) => x.kind === "Production" ? l.materialCost : Math.round(l.price * l.qty)
  ), discount = paise(x.discount);
  if (x.lines.some((l) => !(l.qty > 0)))
    throw Error("Check quantity");
  if (discount < 0 || discount > subtotal || !Number.isSafeInteger(subtotal))
    throw Error("Check discount and prices");
  let running = 0, allocated = 0;
  const lines = x.lines.map((l) => {
    if (!(l.qty > 0) || l.price < 0 || !(l.rate >= 0 && l.rate <= 100))
      throw Error("Check quantity, price and tax");
    const gross = x.kind === "Production" ? l.materialCost : Math.round(l.price * l.qty);
    running += gross;
    const part = subtotal ? Math.round(discount * running / subtotal) - allocated : 0;
    allocated += part;
    const r = s.tax === "Regular" && !["Production", "Adjustment", "KOT"].includes(x.kind) ? +l.rate : 0;
    const base = gross - part, tax2 = Math.round(base * r / (s.inclusive ? 100 + r : 100)), net2 = base - (s.inclusive ? tax2 : 0);
    return { ...l, net: net2, tax: tax2, part, rate: r };
  });
  const tax = sum(lines, (l) => l.tax), net = sum(lines, (l) => l.net), total2 = cash.includes(x.kind) ? paise(x.amount) : net + tax;
  if (!Number.isSafeInteger(total2) || total2 < 0) throw Error("Invalid amount");
  return {
    subtotal,
    lines,
    tax,
    net,
    total: total2,
    cgst: x.inter ? 0 : Math.floor(tax / 2),
    sgst: x.inter ? 0 : Math.ceil(tax / 2),
    igst: x.inter ? tax : 0
  };
}
function balances(docs) {
  const due = /* @__PURE__ */ new Map();
  for (const d of docs)
    if (["Sale", "Purchase"].includes(d.kind)) due.set(d.id, d.total - d.paid);
  for (const d of docs)
    for (const part of d.allocations || [])
      if (due.has(part.id)) due.set(part.id, due.get(part.id) - part.amount);
  return due;
}
function payable(docs, due, x) {
  const kind = x.kind === "Receipt" ? "Sale" : "Purchase";
  return docs.filter(
    (d) => d.kind === kind && d.party === x.party && d.date <= x.date && (due.get(d.id) || 0) > 0
  ).reverse().sort((a, b) => a.date.localeCompare(b.date));
}
function allocate(docs, x, total2) {
  const result = [];
  if (!["Receipt", "Supplier payment"].includes(x.kind) || x.target === "advance")
    return result;
  const due = balances(docs);
  for (const d of payable(docs, due, x)) {
    if (x.target && x.target !== d.id) continue;
    const amount = Math.min(total2, due.get(d.id));
    result.push({ id: d.id, no: d.no, amount });
    total2 -= amount;
    if (!total2) break;
  }
  if (total2 && x.target)
    throw Error("Check the party, invoice date and open balance");
  return result;
}
var units = (value) => Math.round(value * 1e3) / 1e3;
function stockHistory(item, docs) {
  let balance = item.stock;
  const rows = [];
  for (const doc of docs) {
    for (const move of [...doc.movements || []].reverse()) {
      if (move.id !== item.id) continue;
      rows.push([doc.date, doc.no, doc.kind, move.q, balance]);
      balance = units(balance - move.q);
    }
  }
  rows.push(["", "", "Opening / prior edits", balance, balance]);
  return rows;
}
function production(x, items) {
  if (x.kind !== "Production") return x;
  if (+x.discount || x.waste < 0 || !Number.isFinite(+x.waste || 0))
    throw Error("Check production inputs");
  const byId = new Map(items.map((i) => [i.id, i]));
  const outputs = new Set(x.lines.map((l) => l.id));
  return {
    ...x,
    lines: x.lines.map((l) => {
      const product = byId.get(l.id);
      if (!product?.bom?.length || product.service || !(l.qty > 0))
        throw Error("Select a finished product with a recipe");
      const inputs = product.bom.map((part) => {
        const material = byId.get(part.id);
        if (!material || material.service || outputs.has(part.id) || !(part.qty > 0))
          throw Error("Use a separate component for " + product.name);
        const used = units(part.qty * l.qty * (1 + (+x.waste || 0) / 100));
        if (!used) throw Error("Material requirement is below 0.001 units");
        return {
          id: part.id,
          name: material.name,
          unit: material.unit,
          ...l.components?.[part.id] && {
            batch: l.components[part.id].batch,
            serials: l.components[part.id].serials
          },
          used,
          cost: Math.round(used * (material.cost ?? 0))
        };
      });
      const materialCost = sum(inputs, (p) => p.cost);
      return {
        ...l,
        bom: product.bom,
        inputs,
        materialCost,
        price: Math.round(materialCost / l.qty)
      };
    })
  };
}
function post(db, x) {
  return prepareDocument(db, x, false);
}
function nicCandidate(db, x) {
  if (x.kind !== "Sale") throw Error("Choose a sale");
  return prepareDocument(db, x, true);
}
function irpPreview(db, x) {
  if (x.kind !== "Sale") throw Error("Choose a sale");
  return prepareDocument(db, x, true).docs[0];
}
function prepareDocument(db, x, previewOnly) {
  if (x.bankAccount && x.bankAccount !== "Bank" && !db.finance?.accounts?.some((a) => a.bank && a.name === x.bankAccount))
    throw Error("Unknown bank account");
  if (x.kind !== "KOT") openDate(db, x.date);
  if (!warehouses(db).some((w) => w.id === (x.site ?? "")))
    throw Error("Unknown warehouse");
  x = production(x, db.items);
  const t = quote(db, x), k = x.kind, items = db.items.slice(), person = db.parties.find((p) => p.id === x.party);
  if (x.salesOrderId || x.advanceId || x.invoiceId)
    throw Error("Use fulfilment controls");
  if (k === "Sales order" && !person) throw Error("Choose a customer");
  const deadline = k === "Sale" ? x.dueDate : k === "Sales order" ? x.promised : "";
  if (deadline) {
    openDate({}, deadline);
    if (deadline < x.date) throw Error("Due date precedes document date");
  }
  if (x.jobId) throw Error("Use production controls");
  if (x.receiptId || x.purchaseOrderId)
    throw Error("Use procurement for linked receipts");
  if (k === "Purchase order" && !person) throw Error("Choose a supplier");
  if (k === "Purchase" && x.vendorRef?.trim() && db.docs.some(
    (d) => d.kind === k && d.receiptId && d.party === x.party && d.vendorRef?.trim().toLowerCase() === x.vendorRef.trim().toLowerCase()
  ))
    throw Error("Supplier reference already billed");
  if (db.docs.some((d) => d.id === x.id)) throw Error("Already posted");
  if (cash.includes(k) ? !t.total : !t.lines.length)
    throw Error("Enter an amount or add items");
  if (x.waste < 0 || !Number.isFinite(+x.discount))
    throw Error("Invalid amounts");
  if (!x.date) throw Error("Date required");
  if (!previewOnly && db.settings.irn && k === "Sale" && person?.gst)
    throw Error(
      "IRN required. Ask the owner to use Payment \u2192 E-invoice \u2192 NIC Direct."
    );
  const gift = t.reward?.gift || 0;
  const paid = k === "Sales order" ? 0 : x.method === "Credit" ? gift : x.paid === "" ? t.total : paise(x.paid) + gift;
  if (!Number.isSafeInteger(paid) || paid < gift || !Number.isSafeInteger(paise(x.second)) || paise(x.second) < 0 || paise(x.second) > Math.min(paid, t.total) - gift)
    throw Error("Invalid payment");
  if (!person && (["Receipt", "Supplier payment"].includes(k) || paid < t.total))
    throw Error("Choose a party");
  if (k === "Sale" && person?.limit && paid < t.total) {
    const balance = sum(
      db.docs.filter((d) => d.party === x.party),
      (d) => d.kind === "Sale" ? d.total - d.paid : d.kind === "Sales return" ? d.paid - d.total : d.kind === "Receipt" ? -d.total : 0
    );
    if (balance + t.total - paid > paise(person.limit))
      throw Error("Credit limit exceeded");
  }
  if (cash.includes(k) && (x.method === "Credit" || paid !== t.total || x.lines.length))
    throw Error("Record the actual payment amount in full");
  if (+x.second && (x.method === (x.secondary || "UPI") || !["Cash", "Card", "Bank", "UPI"].includes(x.secondary || "UPI")))
    throw Error("Choose a different primary method for split payments");
  const allocations = allocate(db.docs, x, t.total);
  const movements = [];
  const positions = t.lines.length > 8 ? new Map(items.map((i, j) => [i.id, j])) : null;
  function itemById(id) {
    const j = positions ? positions.get(id) : items.findIndex((i) => i.id === id);
    if (j === void 0 || j < 0) throw Error("Unknown item");
    if (items[j] === db.items[j]) items[j] = { ...items[j] };
    return items[j];
  }
  function move(id, q, line) {
    const i = itemById(id);
    if (i.service) return;
    if (!Number.isFinite(q) || units(q) !== q || !q)
      throw Error("Use up to three decimal places for stock");
    track(i, x.site || "", q, line, x.date, k);
    locate(i, x.site, q);
    i.stock = units(+i.stock + q);
    if (!Number.isFinite(i.stock) || i.stock < 0)
      throw Error("Insufficient stock: " + i.name);
    movements.push({
      id,
      q,
      ...i.tracking ? { code: line.serials || line.batch } : {}
    });
  }
  for (const l of t.lines) {
    const factor = {
      Sale: -1,
      Purchase: 1,
      "Sales return": 1,
      "Purchase return": -1,
      Production: 1,
      Adjustment: x.reduce ? -1 : 1
    }[k];
    if (k === "Production") {
      for (const part of l.inputs) move(part.id, -part.used, part);
      const output = itemById(l.id);
      output.cost = Math.round(
        (output.stock * (output.cost ?? 0) + l.materialCost) / (output.stock + l.qty)
      );
    }
    if (k === "Purchase") {
      const input = itemById(l.id);
      if (input && !input.service)
        input.cost = Math.round(
          (input.stock * (input.cost ?? 0) + l.net) / (input.stock + l.qty)
        );
    }
    if (factor) move(l.id, factor * l.qty, l);
  }
  const y = +x.date.slice(0, 4) - (+x.date.slice(5, 7) < 4 ? 1 : 0), prefix = [
    "INV",
    "QT",
    "PF",
    "DC",
    "PUR",
    "PO",
    "CN",
    "DN",
    "RC",
    "PAY",
    "EX",
    "PR",
    "AD",
    "KT",
    "SO"
  ][types.indexOf(k)] + "-" + y + "-";
  const no = nextNumber(db.docs, prefix);
  const doc = {
    ...x,
    ...t,
    ...k === "Purchase order" ? { approvalRequired: true } : {},
    reward: t.reward,
    no,
    person,
    settings: db.settings,
    movements,
    allocations,
    paid: Math.min(paid, t.total),
    change: Math.max(0, paid - t.total),
    time: Date.now()
  };
  return {
    ...db,
    items,
    docs: [doc, ...db.docs],
    held: db.held.filter((h) => h.id !== x.id)
  };
}
function fresh(name, demo = false) {
  let db = {
    settings: {
      name,
      tax: "Regular",
      state: "Manipur",
      paper: "A4",
      template: "Minimal",
      industry: "Retail",
      terms: "Thank you for your business."
    },
    rev: 0,
    docs: [],
    parties: [],
    items: [],
    held: []
  };
  if (!demo) return db;
  db.items = [
    "Studio Headphones",
    "Smart Watch",
    "Air Notebook",
    "Mobile Phone",
    "Magic Keyboard",
    "Wireless Mouse",
    "Digital Camera",
    "USB-C Adapter",
    "Desk Printer",
    "Smart TV",
    "Cappuccino",
    "Club Sandwich",
    "Classic Burger",
    "Margherita",
    "Green Tea",
    "Berry Cake",
    "Installation",
    "Spare Parts"
  ].map((name2, i) => ({
    name: name2,
    id: uid(),
    sku: "10" + String(i + 1).padStart(2, "0"),
    img: "img/" + [
      "Headphone",
      "Watch",
      "Laptop",
      "Mobile phone",
      "Keyboard",
      "Computer mouse",
      "Camera",
      "Electric plug",
      "Printer",
      "Television",
      "Hot beverage",
      "Sandwich",
      "Hamburger",
      "Pizza",
      "Teacup without handle",
      "Shortcake",
      "Toolbox",
      "Package"
    ][i] + ".png",
    price: [
      2499,
      3999,
      58e3,
      21900,
      1850,
      899,
      32e3,
      650,
      12500,
      31900,
      160,
      220,
      210,
      350,
      80,
      175,
      500,
      100
    ][i] * 100,
    cost: 5e3,
    stock: 500,
    unit: "pcs",
    rate: i >= 10 && i < 16 ? 5 : 18,
    category: i < 10 ? "Electronics" : i < 16 ? "Caf\xE9" : i === 16 ? "Services" : "Parts",
    service: i === 16
  }));
  db.items[0].bom = [{ id: db.items[17].id, qty: 2 }];
  db.parties = [
    "Aarav Sharma",
    "Nina Kapoor",
    "Rohan Singh",
    "Meera Das",
    "Kabir Shah",
    "Ananya Roy"
  ].map((name2) => ({ name: name2, id: uid() }));
  for (let n = 59; n >= 0; n--) {
    const d = /* @__PURE__ */ new Date();
    d.setDate(d.getDate() - Math.floor(n / 6));
    let i = [0, 1, 5, 4, 7, 0, 5, 0, 1, 10, 4, 7, 3, 5, 0, 1, 4][n % 17];
    db = post(db, {
      ...blank(n % 13 === 4 ? "Purchase" : "Sale"),
      date: date(d),
      party: db.parties[n % 6].id,
      method: ["UPI", "Cash", "Credit", "Card"][n % 4],
      lines: [{ ...db.items[i], qty: 1 + n % 3 }]
    });
  }
  return db;
}
var diningTable = (s) => /^Table [1-9]\d*$/.test(s);
function guardTable(db, x) {
  if (x.kind !== "Sale" || !diningTable(x.table)) return;
  if (db.held.some(
    (h) => h.kind === "Sale" && h.id !== x.id && h.table === x.table
  ))
    throw Error("Table occupied. Recall its order first.");
}
function kitchenChanges(x) {
  const before = new Map((x.sent || []).map((l) => [l.id, l]));
  const changes = [];
  for (const l of x.lines) {
    const old = before.get(l.id);
    if (old && (old.instruction || "") !== (l.instruction || "")) {
      changes.push({ ...old, cancel: true }, { ...l, cancel: false });
      before.delete(l.id);
      continue;
    }
    const q = units(l.qty - (old?.qty || 0));
    if (q) changes.push({ ...l, qty: Math.abs(q), cancel: q < 0 });
    before.delete(l.id);
  }
  for (const old of before.values()) changes.push({ ...old, cancel: true });
  return changes;
}
function checkOrder(db, x) {
  if (x.kind !== "Sale" || !x.id || db.docs.some((d) => d.id === x.id))
    throw Error("Select an open sale");
  const saved = db.held.find((h) => h.id === x.id);
  if (saved && diningTable(saved.table) && saved.table !== x.table)
    throw Error("Table changed. Recall the current order.");
  guardTable(db, x);
  calculate(x, db.settings);
  for (const l of x.lines)
    if (units(l.qty) !== l.qty || !db.items.some((i) => i.id === l.id))
      throw Error("Check product and quantity");
}
function splitOrder(db, x, counts) {
  if (x.coupon || x.giftCode || +x.points)
    throw Error("Apply codes and points after splitting the order");
  checkOrder(db, x);
  if (x.sent?.length && kitchenChanges(x).length)
    throw Error("Send outstanding kitchen changes before splitting");
  const selected = [], rest = [];
  x.lines.forEach((line, idx) => {
    const key2 = Object.prototype.hasOwnProperty.call(counts, String(idx)) ? String(idx) : Object.prototype.hasOwnProperty.call(counts, `${line.id}::${idx}`) ? `${line.id}::${idx}` : line.id;
    const qty = Number(counts[key2] || 0);
    if (!Number.isFinite(qty) || qty < 0 || qty > line.qty || units(qty) !== qty)
      throw Error("Check the selected quantities");
    const serials = line.serials?.split(",").map((c) => c.trim());
    if (serials?.length && (!Number.isInteger(qty) || serials.length !== line.qty))
      throw Error("Check serials before splitting");
    if (qty)
      selected.push({
        ...line,
        qty,
        ...serials ? { serials: serials.slice(0, qty).join(", ") } : {}
      });
    if (qty < line.qty)
      rest.push({
        ...line,
        qty: units(line.qty - qty),
        ...serials ? { serials: serials.slice(qty).join(", ") } : {}
      });
  });
  if (!selected.length || !rest.length)
    throw Error("Choose part of the order and leave at least one item");
  const gross = (lines) => sum(lines, (l) => Math.round(l.qty * l.price));
  const total2 = gross(selected) + gross(rest);
  const discount = paise(x.discount);
  const share = total2 ? Math.round(discount * gross(selected) / total2) : 0;
  const bill = {
    ...x,
    lines: selected,
    discount: share / 100,
    sent: [],
    parentOrder: x.id
  };
  const remaining = {
    ...x,
    lines: rest,
    discount: (discount - share) / 100,
    paid: "",
    method: "Cash",
    second: 0,
    sent: x.sent?.length ? rest : []
  };
  const original = calculate(x, db.settings).total;
  if (calculate(bill, db.settings).total + calculate(remaining, db.settings).total !== original)
    throw Error(
      "Rounding changes this total. Select different quantities or settle together."
    );
  return { bill, remaining };
}
function orderAction(db, op) {
  const { order: x, type, now, id } = op;
  checkOrder(db, x);
  const kept = db.held.filter((h) => h.id !== x.id);
  const base = { ...x, opened: x.opened || now };
  function store(h) {
    return { ...db, held: [h, ...kept] };
  }
  if (["move", "stage"].includes(type) && !db.held.some((h) => h.id === x.id))
    throw Error("Recall an open table");
  if (type === "move") {
    if (!diningTable(op.to) || +op.to.slice(6) > (db.settings.tables || 10) || op.to === x.table)
      throw Error("Choose a different available table");
    const moved = { ...base, table: op.to };
    guardTable(db, moved);
    return store(moved);
  }
  if (type === "stage") {
    if (!["Preparing", "Ready", "Served"].includes(op.stage))
      throw Error("Invalid order status");
    return store({ ...base, stage: op.stage });
  }
  if (type === "split") {
    const { bill, remaining } = splitOrder(db, base, op.counts);
    if (!["Cash", "UPI", "Card", "Bank"].includes(op.method))
      throw Error("Choose payment method");
    const result2 = post(db, {
      ...bill,
      id,
      method: op.method,
      paid: "",
      second: 0
    });
    result2.docs[0].time = now;
    return { ...result2, held: [remaining, ...kept] };
  }
  if (type !== "ticket" && type !== "void") throw Error("Unknown operation");
  const voided = type === "void";
  if (voided && !op.reason?.trim()) throw Error("Enter a cancellation reason");
  const lines = kitchenChanges(voided ? { ...x, lines: [] } : x);
  if (!lines.length) {
    if (voided) return { ...db, held: kept };
    throw Error(
      "No kitchen changes. Reprint from Restaurant history if needed."
    );
  }
  const result = post(db, {
    ...blank("KOT"),
    id,
    date: x.date,
    table: x.table,
    lines,
    note: voided ? op.reason : x.note,
    orderId: x.id,
    guests: x.guests
  });
  result.docs[0].time = now;
  const next = {
    ...base,
    sent: x.lines,
    stage: "Preparing",
    lastTicket: result.docs[0].no
  };
  return {
    ...result,
    held: voided || !x.lines.length ? kept : [next, ...kept]
  };
}
function tenderTotals(docs) {
  const totals = { Cash: 0, UPI: 0, Card: 0, Bank: 0 };
  for (const d of docs) {
    const sign = ["Gift issue", "Sale", "Receipt", "Purchase return"].includes(
      d.kind
    ) ? 1 : ["Sales return", "Purchase", "Expense", "Supplier payment"].includes(
      d.kind
    ) ? -1 : 0;
    if (!sign || !d.paid) continue;
    const extra = paise(d.second || 0);
    if (Object.hasOwn(totals, d.method))
      totals[d.method] += sign * (d.paid - extra - (d.reward?.gift || 0));
    if (extra && Object.hasOwn(totals, d.secondary || "UPI"))
      totals[d.secondary || "UPI"] += sign * extra;
  }
  return totals;
}
var printPapers = [
  "A4",
  "A5",
  "A4 landscape",
  "A5 landscape",
  "80 mm",
  "58 mm"
];
var printThemes = [
  "Minimal",
  "Classic GST",
  "Modern",
  "Compact",
  "Premium",
  "Retail POS",
  "Restaurant"
];
function printOptions(settings, kind, paper) {
  const profile = settings.printProfiles?.[kind] || {};
  const requested = paper || profile.defaultPaper || (kind === "KOT" ? "80 mm" : settings.paper);
  const size = printPapers.includes(requested) ? requested : "A4";
  const roll = size.endsWith("mm"), small = size.startsWith("A5");
  const config = profile.sizes?.[size] || {};
  const theme = config.template || settings.template;
  return {
    header: "Template",
    logoSize: "Medium",
    spacing: "Standard",
    gridStyle: "Template",
    columnOrder: "Standard",
    monochrome: false,
    contact: true,
    message: "",
    itemLabel: "",
    qtyLabel: "",
    font: "Inter",
    fontSize: roll ? 10 : small ? 11 : 13,
    margin: roll ? 3 : small ? 7 : 10,
    color: "#1764c0",
    serial: !roll,
    hsn: true,
    taxRate: true,
    sku: false,
    unit: true,
    itemDiscount: false,
    taxable: false,
    taxAmount: false,
    batch: false,
    expiry: false,
    words: !roll,
    logo: true,
    signature: !roll,
    bank: true,
    qr: true,
    terms: true,
    copy: "Unlabelled",
    copies: 1,
    ...config,
    paper: size,
    template: kind === "KOT" ? "Kitchen ticket" : printThemes.includes(theme) ? theme : "Minimal"
  };
}
function applyLayouts(settings, drafts, kind, design) {
  let next = settings;
  for (const [doc, papers] of Object.entries(drafts || {})) {
    const configs = Object.values(papers || {}).filter(Boolean);
    if (!configs.length) continue;
    const previous = printOptions(settings, doc).paper;
    for (const config of configs)
      next = updateProfile(next, doc, config);
    if (next.printProfiles?.[doc])
      next.printProfiles[doc].defaultPaper = previous;
  }
  return updateProfile(next, kind, design);
}
function updateProfile(settings, kind, config) {
  const profiles = settings.printProfiles || {}, profile = profiles[kind] || {};
  return {
    ...settings,
    printProfiles: {
      ...profiles,
      [kind]: {
        defaultPaper: config.paper,
        sizes: { ...profile.sizes, [config.paper]: config }
      }
    }
  };
}
function rupeeWords(amount) {
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw Error("Invalid amount");
  const small = "Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen".split(
    " "
  );
  const tens = "  Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety".split(
    " "
  );
  function say(n) {
    if (n < 20) return small[n];
    if (n < 100)
      return tens[Math.floor(n / 10)] + (n % 10 ? " " + small[n % 10] : "");
    const unit2 = n >= 1e7 ? 1e7 : n >= 1e5 ? 1e5 : n >= 1e3 ? 1e3 : 100;
    return say(Math.floor(n / unit2)) + " " + { 100: "Hundred", 1e3: "Thousand", 1e5: "Lakh", 1e7: "Crore" }[unit2] + (n % unit2 ? " " + say(n % unit2) : "");
  }
  const r = Math.floor(amount / 100), p = amount % 100;
  return say(r) + (r === 1 ? " Rupee" : " Rupees") + (p ? " and " + say(p) + (p === 1 ? " Paisa" : " Paise") : "") + " Only";
}
function warehouses(db) {
  return [{ id: "", name: "Main" }, ...db.distribution?.sites || []];
}
function available(i, site = "") {
  return site ? i.locations?.[site] ?? 0 : units(i.stock - sum(Object.values(i.locations || {}), Number));
}
function locate(i, site, q) {
  const next = units(available(i, site) + q);
  if (!Number.isFinite(next) || next < 0)
    throw Error("Insufficient stock: " + i.name + " in selected warehouse");
  if (site) i.locations = { ...i.locations, [site]: next };
}
function distribute(db, a) {
  const { sites = [], rules = [], transfers = [] } = db.distribution || {};
  let distribution = { ...db.distribution, sites, rules, transfers }, items = db.items;
  const item = items.find((i) => i.id === a.item);
  if (["track", "count"].includes(a.type)) return inventoryAction(db, a, item);
  if (a.type === "site") {
    const name = String(a.name || "").trim();
    if (!name || name.length > 60 || warehouses(db).some((s) => s.name.toLowerCase() === name.toLowerCase()))
      throw Error("Enter a unique warehouse name");
    distribution.sites = [...sites, { id: "W" + (sites.length + 1), name }];
  } else if (a.type === "renameWarehouse") {
    const name = String(a.name || "").trim();
    const target = sites.find((s) => s.id === a.id);
    if (!target || !name || name.length > 60 || warehouses(db).some(
      (s) => s.id !== a.id && s.name.toLowerCase() === name.toLowerCase()
    ))
      throw Error("Enter a unique warehouse name");
    distribution.sites = sites.map((s) => s.id === a.id ? { ...s, name } : s);
  } else if (a.type === "transfer") {
    openDate(db, a.date);
    if (!item || item.service || a.from === a.to || ![a.from, a.to].every((w) => warehouses(db).some((s) => s.id === w)))
      throw Error("Choose an item and two different warehouses");
    if (!(a.qty > 0) || !Number.isSafeInteger(Math.round(a.qty * 1e3)) || units(a.qty) !== a.qty)
      throw Error("Use a positive quantity with up to three decimals");
    const copy = { ...item };
    if (available(item, a.from) < a.qty)
      throw Error("Insufficient stock: " + item.name);
    const tag = { ...a };
    track(copy, a.from, -a.qty, tag, a.date, "Transfer");
    track(copy, a.to, a.qty, tag, a.date, "Transfer");
    if (a.from) locate(copy, a.from, -a.qty);
    if (a.to) locate(copy, a.to, a.qty);
    items = items.map((i) => i === item ? copy : i);
    distribution.transfers = [
      {
        ...a,
        no: nextNumber(transfers, "TR-", 1),
        name: item.name,
        unit: item.unit
      },
      ...transfers
    ];
  } else if (a.type === "rate" || a.type === "remove") {
    const rest = rules.filter((r) => {
      if (r.item === a.item && r.party === a.party && r.min === a.min)
        return false;
      if (a.type === "rate" && a.replace && r.item === a.replace.item && r.party === a.replace.party && r.min === a.replace.min)
        return false;
      return true;
    });
    if (a.type === "rate") {
      if (!item || a.party !== "" && !db.parties.some((p) => p.id === a.party) || !(a.min > 0) || !Number.isFinite(a.min) || units(a.min) !== a.min || !Number.isSafeInteger(a.price) || a.price <= 0)
        throw Error("Choose an item and enter a positive quantity and price");
      rest.unshift({
        item: a.item,
        party: a.party,
        min: a.min,
        price: a.price
      });
    }
    distribution.rules = rest;
  } else throw Error("Invalid warehouse action");
  return { ...db, items, distribution };
}
function tier(db, x, item, qty) {
  if (![
    "Sale",
    "Quotation",
    "Proforma",
    "Delivery challan",
    "Sales order",
    "KOT"
  ].includes(x.kind))
    return;
  return db.distribution?.rules?.filter(
    (r) => r.item === item.id && (!r.party || r.party === x.party) && qty >= r.min
  ).sort((a, b) => Number(!!b.party) - Number(!!a.party) || b.min - a.min)[0];
}
function reprice(db, x) {
  if (![
    "Sale",
    "Quotation",
    "Proforma",
    "Delivery challan",
    "Sales order",
    "KOT"
  ].includes(x.kind))
    return x;
  return {
    ...x,
    lines: x.lines.map((l) => {
      if (l.manualPrice) return l;
      const r = tier(db, x, l, l.qty);
      if (!r && !l.priceTier) return l;
      return {
        ...l,
        basePrice: l.basePrice ?? l.price,
        price: r?.price ?? l.basePrice ?? l.price,
        priceTier: r ? (r.party ? "Customer" : "Wholesale") + " \xB7 " + r.min + "+" : ""
      };
    })
  };
}
function lotQty(i, site, code) {
  return i.lots?.find((l) => l.site === site && l.code === code)?.qty ?? 0;
}
function unassigned(i, site) {
  return units(
    available(i, site) - sum(
      (i.lots || []).filter((l) => l.site === site),
      (l) => l.qty
    )
  );
}
function track(i, site, q, line, day2, kind) {
  if (!i.tracking) {
    if (i.expiry && i.expiry < day2 && ["Sale", "Production"].includes(kind) && q < 0)
      throw Error("Expired: " + i.name);
    return;
  }
  const serial = i.tracking === "Serial";
  const codes = String((serial ? line.serials : line.batch) || "").split(",").map((c) => c.trim());
  if (codes.some((c) => !c || c.length > 80) || new Set(codes).size !== codes.length || codes.length !== (serial ? Math.abs(q) : 1))
    throw Error(
      i.name + ": enter " + (serial ? "one unique serial per unit" : "one batch per line")
    );
  const lots = (i.lots || []).map((l) => ({ ...l }));
  const knownCodes = /* @__PURE__ */ new Map(), localCodes = /* @__PURE__ */ new Map(), inStock = /* @__PURE__ */ new Set();
  for (const lot of lots) {
    if (!knownCodes.has(lot.code)) knownCodes.set(lot.code, lot);
    if (lot.site === site) localCodes.set(lot.code, lot);
    if (lot.qty > 0) inStock.add(lot.code);
  }
  for (const code of codes) {
    const known = knownCodes.get(code);
    const lot = localCodes.get(code);
    if (serial && q > 0 && inStock.has(code))
      throw Error("Serial already in stock: " + code);
    if (serial && known && kind === "Purchase")
      throw Error("Serial already recorded. Use a return.");
    const expiry = known?.expiry ?? (line.expiry || "");
    if (expiry) openDate({}, expiry);
    if (known && q > 0 && line.expiry && line.expiry !== expiry)
      throw Error("Expiry differs for " + code);
    if (expiry && expiry < day2 && q < 0 && ["Sale", "Production"].includes(kind))
      throw Error("Expired: " + code);
    const qty = units((lot?.qty || 0) + (serial ? Math.sign(q) : q));
    if (qty < 0)
      throw Error("Insufficient stock for " + code + " in selected warehouse");
    if (lot) lot.qty = qty;
    else lots.push({ site, code, qty, expiry });
    if (!serial) line.expiry = expiry;
  }
  if (serial) {
    line.serials = codes.join(", ");
    line.batch = "";
    line.expiry = codes.length === 1 ? lots.find((l) => l.code === codes[0]).expiry : "";
  } else line.batch = codes[0];
  i.lots = lots;
}
function inventoryAction(db, a, item) {
  if (!item || item.service || !warehouses(db).some((w) => w.id === a.site))
    throw Error("Select a product and warehouse");
  openDate(db, a.date);
  const copy = { ...item }, line = { batch: a.batch, serials: a.serials, expiry: a.expiry };
  if (a.type === "track") {
    if (!["Batch", "Serial"].includes(a.mode) || item.tracking && item.tracking !== a.mode)
      throw Error("Check tracking mode");
    if (!(a.qty >= 0) || !Number.isFinite(a.qty) || units(a.qty) !== a.qty || a.qty > unassigned(item, a.site) || !a.qty && item.tracking)
      throw Error("Check unassigned quantity");
    if (a.mode === "Serial" && warehouses(db).some((w) => !Number.isSafeInteger(available(item, w.id))))
      throw Error("Serial tracking requires whole units in every warehouse");
    copy.tracking = a.mode;
    if (a.qty) track(copy, a.site, a.qty, line, a.date, "Opening");
    return { ...db, items: db.items.map((i) => i === item ? copy : i) };
  }
  const code = item.tracking === "Serial" ? a.serials?.trim() : a.batch?.trim();
  if (item.tracking && (!code || code.includes(",")))
    throw Error("Count one batch or serial at a time");
  const before = item.tracking ? lotQty(item, a.site, code) : available(item, a.site);
  if (!Number.isFinite(a.qty) || a.qty < 0 || units(a.qty) !== a.qty || item.tracking === "Serial" && ![0, 1].includes(a.qty) || !a.note?.trim())
    throw Error("Check count and enter a reason");
  if (item.tracking && unassigned(item, a.site) > 0)
    throw Error("Assign remaining stock before counting");
  if (!a.id || !Number.isSafeInteger(a.time) || db.distribution?.counts?.some((c) => c.id === a.id))
    throw Error("Invalid count reference");
  const delta = units(a.qty - before);
  let result = db;
  if (delta) {
    const entry = {
      ...blank("Adjustment"),
      id: a.id,
      date: a.date,
      site: a.site,
      reduce: delta < 0,
      note: "Stock count \xB7 " + a.note,
      lines: [
        {
          id: item.id,
          name: item.name,
          sku: item.sku,
          unit: item.unit,
          price: item.cost || 0,
          cost: item.cost || 0,
          rate: 0,
          qty: Math.abs(delta),
          ...line
        }
      ]
    };
    result = post(db, entry);
    result.docs[0].time = a.time;
  }
  return {
    ...result,
    distribution: {
      ...db.distribution,
      counts: [
        { ...a, before, delta, no: delta ? result.docs[0].no : "Verified" },
        ...db.distribution?.counts || []
      ]
    }
  };
}
function activeShift(db) {
  const s = db?.shifts?.[0];
  return s && !s.closed ? s : null;
}
function guardShift2(db, user, kind) {
  const shift = activeShift(db);
  if (shift && shift.user !== user && [
    "Gift issue",
    "Sale",
    "Purchase",
    "Sales return",
    "Purchase return",
    ...cash
  ].includes(kind))
    throw Error(
      "Drawer assigned to " + shift.user + ". Close that shift first."
    );
}
function reconcile(db, shift) {
  const end = shift.end ?? db.docs.length;
  if (end > db.docs.length || end < shift.start || shift.start < 0)
    throw Error("Invalid shift history");
  const docs = db.docs.slice(db.docs.length - end, db.docs.length - shift.start).filter(
    (d) => [
      "Gift issue",
      "Sale",
      "Purchase",
      "Sales return",
      "Purchase return",
      ...cash
    ].includes(d.kind)
  );
  const tenders = tenderTotals(docs);
  const sales = sum(
    docs,
    (d) => d.kind === "Sale" ? d.total : d.kind === "Sales return" ? -d.total : 0
  );
  const movement = sum(shift.moves, (m) => m.amount);
  const expected = shift.opening + tenders.Cash + movement;
  if (!Number.isSafeInteger(expected)) throw Error("Invalid drawer balance");
  return {
    docs,
    tenders,
    sales,
    movement,
    expected,
    variance: shift.counted == null ? null : shift.counted - expected
  };
}
function shiftAction(db, op, user, role, now = Date.now()) {
  const current = activeShift(db), shifts = db.shifts || [];
  const amount = op.amount, note = String(op.note || "").trim();
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > 1e12 || note.length > 250)
    throw Error("Check amount and note");
  if (!current) {
    if (op.type !== "open") throw Error("Open a shift first");
    return {
      ...db,
      rev: db.rev + 1,
      shifts: [
        {
          no: shifts.length + 1,
          user,
          opened: now,
          start: db.docs.length,
          opening: amount,
          moves: []
        },
        ...shifts
      ]
    };
  }
  if (current.user !== user && !(op.type === "close" && role === "Owner"))
    throw Error("Drawer assigned to " + current.user);
  const { expected } = reconcile(db, current);
  let next;
  if (op.type === "close") {
    if ((expected !== amount || current.user !== user) && !note)
      throw Error("Explain the difference or owner override");
    next = {
      ...current,
      closed: now,
      closedBy: user,
      end: db.docs.length,
      counted: amount,
      note
    };
  } else if (["in", "out"].includes(op.type)) {
    if (!amount || !note) throw Error("Enter an amount and a reason");
    if (op.type === "out" && amount > expected)
      throw Error("Insufficient drawer cash");
    next = {
      ...current,
      moves: [
        { time: now, note, amount: op.type === "out" ? -amount : amount },
        ...current.moves
      ]
    };
  } else throw Error("Shift already open");
  return { ...db, rev: db.rev + 1, shifts: [next, ...shifts.slice(1)] };
}
function rewardBalance(db, party) {
  return sum(
    db.docs.filter((d) => d.party === party && d.reward),
    (d) => d.reward.earned - d.reward.used
  );
}
var codeOf = (v) => String(v || "").trim().toUpperCase();
function giftBalance(db, code) {
  const key2 = codeOf(code);
  return sum(
    db.docs,
    (d) => d.kind === "Gift issue" && d.giftId === key2 ? d.total : d.reward?.giftCode === key2 ? -d.reward.gift : 0
  );
}
function couponUses(db, code) {
  return db.docs.filter((d) => d.reward?.coupon === code).length;
}
function rewardAction(db, a, user, now = Date.now()) {
  const { members = [], coupons = [] } = db.rewards || {};
  const next = { ...db, rev: db.rev + 1 };
  const code = codeOf(a.code);
  const valid = (n) => Number.isSafeInteger(n) && n > 0 && n <= 1e10;
  if (a.type === "member") {
    if (!db.parties.some((p) => p.id === a.party) || !Number.isInteger(a.rate) || a.rate < 0 || a.rate > 1e4 || !valid(a.step) || a.step < 100)
      throw Error("Select a customer and check discount and earning rate");
    next.rewards = {
      members: [
        { party: a.party, rate: a.rate, step: a.step, active: !!a.active },
        ...members.filter((m) => m.party !== a.party)
      ],
      coupons
    };
  } else {
    if (!/^[A-Z0-9_-]{3,32}$/.test(code))
      throw Error("Use 3\u201332 letters, digits, dashes or underscores");
    const existing = coupons.find((c) => c.code === code);
    if (a.type === "disable" && existing) {
      next.rewards = {
        members,
        coupons: coupons.map(
          (c) => c === existing ? { ...c, disabled: true } : c
        )
      };
      return next;
    }
    if (existing || db.docs.some((d) => d.giftId === code))
      throw Error("Code already issued");
    if (a.expiry) {
      openDate({}, a.expiry);
      if (a.expiry < date()) throw Error("Expiry is in the past");
    }
    if (!valid(a.amount)) throw Error("Enter a positive amount");
    if (a.type === "coupon") {
      if (!valid(a.limit) || !Number.isSafeInteger(a.min) || a.min < 0 || a.percent && a.amount > 1e4)
        throw Error("Check usage limit, minimum and value");
      next.rewards = {
        members,
        coupons: [
          {
            code,
            amount: a.amount,
            percent: !!a.percent,
            expiry: a.expiry,
            min: a.min,
            limit: a.limit
          },
          ...coupons
        ]
      };
    } else if (a.type === "gift") {
      guardShift2(db, user, "Gift issue");
      openDate(db, date());
      if (!["Cash", "Card", "UPI", "Bank"].includes(a.method))
        throw Error("Payment method required");
      const d = {
        ...blank("Gift issue"),
        no: nextNumber(db.docs, "GV-", 1),
        time: now,
        settings: db.settings,
        giftId: code,
        expiry: a.expiry,
        method: a.method,
        paid: a.amount,
        total: a.amount,
        net: 0,
        subtotal: 0,
        tax: 0,
        cgst: 0,
        sgst: 0,
        igst: 0,
        change: 0,
        movements: [],
        allocations: [],
        issuedBy: user
      };
      next.docs = [d, ...db.docs];
    } else throw Error("Unknown rewards action");
  }
  return next;
}
function quote(db, x) {
  const sale = x.kind === "Sale", returned = x.kind === "Sales return";
  if (returned) {
    const t2 = calculate(x, db.settings);
    if (!x.rewardSource) return t2;
    const original = db.docs.find(
      (d) => d.kind === "Sale" && d.id === x.rewardSource && d.party === x.party && d.reward
    );
    if (!original || x.date < original.date)
      throw Error("Check original rewards invoice and return date");
    const past = db.docs.filter(
      (d) => d.kind === "Sales return" && d.reward?.source === original.id
    );
    const history = past.flatMap((d) => d.lines);
    const qty = (lines, id) => units(
      sum(
        lines.filter((l) => l.id === id),
        (l) => l.qty
      )
    );
    const value = (lines) => sum(
      original.lines,
      (l) => Math.round(l.price * l.qty) * qty(lines, l.id) / qty(original.lines, l.id)
    );
    const all = [...history, ...t2.lines];
    for (const l of t2.lines)
      if (qty(all, l.id) > qty(original.lines, l.id))
        throw Error("Return quantity exceeds original sale");
    if (sum(past, (d) => d.total) + t2.total > original.total)
      throw Error("Return exceeds invoice value. Check original discounts.");
    const undo = (n) => original.subtotal ? Math.round(n * value(history) / original.subtotal) - Math.round(n * value(all) / original.subtotal) : 0;
    return {
      ...t2,
      reward: {
        source: original.id,
        earned: undo(original.reward.earned),
        used: undo(original.reward.used),
        membership: 0,
        coupon: "",
        saving: 0,
        gift: 0,
        giftCode: ""
      }
    };
  }
  const member = db.rewards?.members?.find(
    (m) => m.party === x.party && m.active
  );
  const coupon = codeOf(x.coupon), giftCode = codeOf(x.giftCode), used = Number(x.points || 0);
  if (!sale || !member && !coupon && !giftCode && !used)
    return calculate(x, db.settings);
  const manual = paise(x.manualDiscount ?? x.discount);
  const base = calculate({ ...x, discount: manual / 100 }, db.settings);
  const remaining = base.subtotal - manual;
  const membership = sale && member ? Math.round(remaining * member.rate / 1e4) : 0;
  let saving = 0, gift = 0;
  if (coupon) {
    const c = db.rewards?.coupons?.find((c2) => c2.code === coupon);
    if (!sale || !c || c.disabled || c.expiry && (c.expiry < x.date || c.expiry < date()) || couponUses(db, coupon) >= c.limit)
      throw Error("Coupon unavailable or expired");
    if (remaining - membership < c.min)
      throw Error("Coupon minimum " + money2(c.min));
    saving = Math.min(
      remaining - membership,
      c.percent ? Math.round((remaining - membership) * c.amount / 1e4) : c.amount
    );
    if (!saving) throw Error("No coupon discount available");
  }
  if (used && (!sale || !member || !Number.isSafeInteger(used) || used < 0 || used > rewardBalance(db, x.party)))
    throw Error("Check available points");
  const discount = (manual + membership + saving + used * 100) / 100;
  const t = calculate({ ...x, discount }, db.settings);
  if (giftCode) {
    const v = db.docs.find(
      (d) => d.kind === "Gift issue" && d.giftId === giftCode
    );
    if (!sale || !v || x.date < v.date || v.expiry && (v.expiry < x.date || v.expiry < date()))
      throw Error("Invalid or expired voucher");
    gift = Math.min(t.total, giftBalance(db, giftCode));
    if (!(gift > 0)) throw Error("No voucher balance available");
  }
  const earned = member ? Math.floor(t.net / member.step) : 0;
  return {
    ...t,
    discount,
    manualDiscount: manual / 100,
    reward: {
      membership,
      coupon,
      saving,
      earned,
      used,
      giftCode,
      gift,
      remaining: gift ? giftBalance(db, giftCode) - gift : 0
    }
  };
}
function linked(rows, key2) {
  const index = /* @__PURE__ */ new Map();
  for (const r of rows) {
    if (r[key2] == null) continue;
    if (!index.has(r[key2])) index.set(r[key2], []);
    index.get(r[key2]).push(r);
  }
  return index;
}
function remainingLines(order, documents, key2) {
  const used = /* @__PURE__ */ new Map();
  for (const d of documents)
    for (const l of d.lines) used.set(l[key2], (used.get(l[key2]) || 0) + l.qty);
  return order.lines.map((l, i) => units(l.qty - (used.get(i) || 0)));
}
function procurementIndex(db) {
  const legacy = /* @__PURE__ */ new Map();
  for (const d of db.docs) {
    if (d.kind !== "Purchase" || !d.note?.trim().startsWith("From ")) continue;
    const key2 = JSON.stringify([d.party, d.note.trim().slice(5)]);
    if (!legacy.has(key2)) legacy.set(key2, d);
  }
  return {
    legacy,
    events: linked(db.buying?.events || [], "order"),
    receipts: linked(
      db.docs.filter((d) => d.kind === "Goods receipt"),
      "purchaseOrderId"
    )
  };
}
function orderStatus(db, order, index = procurementIndex(db)) {
  const events = index.events.get(order.id) || [], receipts = index.receipts.get(order.id) || [];
  const remaining = remainingLines(order, receipts, "orderLine");
  const legacy = !order.approvalRequired && !events.length && index.legacy.get(JSON.stringify([order.party, order.no]));
  if (legacy)
    return {
      events,
      receipts,
      remaining: remaining.map(() => 0),
      status: "Previously converted",
      legacy
    };
  const status = remaining.every((q) => !q) ? "Received" : events[0]?.type === "close" ? "Closed" : events[0]?.type === "reject" ? "Rejected" : receipts.length ? "Partial" : events.length ? "Approved" : "Pending";
  return { events, receipts, remaining, status };
}
function priceIndex(db, wanted) {
  const index = /* @__PURE__ */ new Map();
  function bucket(id) {
    if (!index.has(id)) index.set(id, /* @__PURE__ */ new Map());
    return index.get(id);
  }
  for (const d of db.docs) {
    if (d.kind !== "Purchase" || !d.party) continue;
    const totals = /* @__PURE__ */ new Map();
    for (const l of d.lines) {
      if (!wanted.has(l.id) || bucket(l.id).get(d.party)?.date >= d.date)
        continue;
      const t = totals.get(l.id) || { net: 0, qty: 0 };
      t.net += l.net;
      t.qty += l.qty;
      totals.set(l.id, t);
    }
    for (const [id, t] of totals)
      bucket(id).set(d.party, {
        party: d.party,
        date: d.date,
        source: d.no,
        price: Math.round(t.net / t.qty)
      });
  }
  const today = date();
  for (const o of db.buying?.offers || [])
    if (wanted.has(o.item) && (!o.expiry || o.expiry >= today))
      bucket(o.item).set(o.party, { ...o, source: "Quote" });
  return index;
}
function sortedPrices(prices) {
  return prices ? [...prices.values()].sort((a, b) => a.price - b.price) : [];
}
function supplierPrices(db, item) {
  return sortedPrices(priceIndex(db, /* @__PURE__ */ new Set([item])).get(item));
}
function reorderPlan(db, site) {
  const pending = /* @__PURE__ */ new Map(), index = procurementIndex(db);
  for (const d of db.docs.filter(
    (d2) => d2.kind === "Purchase order" && (d2.site || "") === site
  )) {
    const { status, remaining } = orderStatus(db, d, index);
    if (!["Pending", "Approved", "Partial"].includes(status)) continue;
    d.lines.forEach(
      (l, j) => pending.set(l.id, units((pending.get(l.id) || 0) + remaining[j]))
    );
  }
  const rows = db.items.filter((i) => !i.service).map((i) => {
    const stock = available(i, site), level = i.reorder ?? 5, incoming = pending.get(i.id) || 0;
    const qty = units(Math.max(1, level * 2) - stock - incoming);
    return {
      i,
      stock,
      level,
      incoming,
      qty
    };
  }).filter((r) => r.stock + r.incoming <= r.level && r.qty > 0);
  if (!rows.length) return [];
  const prices = priceIndex(db, new Set(rows.map((r) => r.i.id)));
  return rows.map((r) => ({
    ...r,
    offer: sortedPrices(prices.get(r.i.id))[0]
  }));
}
function buyingAction(db, a, user, role) {
  if (!["Owner", "Manager"].includes(role))
    throw Error("Manager or owner required");
  const { events = [], offers = [] } = db.buying || {};
  const next = { ...db, rev: db.rev + 1 };
  if (a.type === "quote") {
    if (!db.items.some((i) => i.id === a.item) || !db.parties.some((p) => p.id === a.party) || !Number.isSafeInteger(a.price) || a.price <= 0)
      throw Error("Select a supplier and enter a positive price");
    if (a.expiry) {
      openDate({}, a.expiry);
      if (a.expiry < date()) throw Error("Quote already expired");
    }
    next.buying = {
      events,
      offers: [
        {
          item: a.item,
          party: a.party,
          price: a.price,
          expiry: a.expiry,
          date: date()
        },
        ...offers.filter((o) => o.party !== a.party || o.item !== a.item)
      ]
    };
    return next;
  }
  const source = db.docs.find((d) => d.id === a.id);
  if (a.type === "bill") {
    guardShift2(db, user, "Purchase");
    openDate(db, a.date);
    const ref = String(a.ref || "").trim();
    if (!ref || source?.kind !== "Goods receipt" || a.date < source.date)
      throw Error("Check receipt, bill date and supplier reference");
    if (db.docs.some(
      (d) => d.receiptId === source.id || d.kind === "Purchase" && d.party === source.party && d.vendorRef?.trim().toLowerCase() === ref.toLowerCase()
    ))
      throw Error("Receipt or supplier reference already billed");
    const y = +a.date.slice(0, 4) - (+a.date.slice(5, 7) < 4 ? 1 : 0);
    const prefix = "PUR-" + y + "-";
    const no2 = nextNumber(db.docs, prefix);
    let billTotals = {};
    if (Array.isArray(a.prices) && a.prices.length === source.lines.length) {
      const updatedLines = source.lines.map((l, idx) => {
        const nextPrice = Number(a.prices[idx]);
        if (!Number.isSafeInteger(nextPrice) || nextPrice < 0)
          throw Error("Check supplier bill unit prices");
        return { ...l, price: nextPrice };
      });
      const calc = calculate(
        {
          ...source,
          kind: "Purchase",
          discount: a.discount ?? source.discount ?? 0,
          lines: updatedLines
        },
        source.settings
      );
      billTotals = {
        lines: calc.lines,
        subtotal: calc.subtotal,
        net: calc.net,
        tax: calc.tax,
        cgst: calc.cgst,
        sgst: calc.sgst,
        igst: calc.igst,
        total: calc.total,
        discount: a.discount ?? source.discount ?? 0,
        ...calc.net !== source.net ? { receiptNet: source.net } : {}
      };
    }
    const bill = {
      ...source,
      ...billTotals,
      kind: "Purchase",
      no: no2,
      id: uid(),
      receiptId: source.id,
      sourceNo: source.no,
      date: a.date,
      time: Date.now(),
      method: "Credit",
      paid: 0,
      vendorRef: ref,
      movements: [],
      note: "Matched to " + source.no + " \xB7 " + source.sourceNo + (billTotals.receiptNet !== void 0 ? " (variance " + money2(billTotals.net - source.net) + ")" : "")
    };
    next.docs = [bill, ...db.docs];
    return next;
  }
  if (source?.kind !== "Purchase order") throw Error("Select a purchase order");
  const { remaining, status } = orderStatus(db, source);
  if (a.type !== "receive") {
    if (role !== "Owner") throw Error("Owner approval required");
    if (!(status === "Pending" && ["approve", "reject"].includes(a.type) || ["Partial", "Approved"].includes(status) && a.type === "close"))
      throw Error("Order status changed");
    const note = String(a.note || "").trim();
    if (a.type !== "approve" && !note) throw Error("Enter a reason");
    if (a.type === "approve" && !source.person)
      throw Error("Recreate this order with a supplier");
    next.buying = {
      offers,
      events: [
        { order: a.id, type: a.type, note, user, time: Date.now() },
        ...events
      ]
    };
    return next;
  }
  if (!["Approved", "Partial"].includes(status) || !source.person || a.date < source.date)
    throw Error("Check approval and receipt date");
  if (source.settings.inclusive !== db.settings.inclusive || source.settings.tax !== db.settings.tax)
    throw Error("Tax settings changed. Review the order first.");
  let discount = 0;
  const lines = source.lines.flatMap((l, j) => {
    const input = a.rows?.[j], qty = input?.qty ?? 0;
    if (!Number.isFinite(qty) || qty < 0 || qty > remaining[j] || units(qty) !== qty)
      throw Error("Check receipt quantity for " + l.name);
    if (!qty) return [];
    const i = db.items.find((i2) => i2.id === l.id);
    if (!i || !!i.service !== !!l.service)
      throw Error("Check product type for " + l.name);
    const part = l.part || 0;
    discount += Math.round(part * remaining[j] / l.qty) - Math.round(part * (remaining[j] - qty) / l.qty);
    return [
      {
        ...l,
        qty,
        orderLine: j,
        batch: input.batch || "",
        expiry: input.expiry || "",
        serials: input.serials || ""
      }
    ];
  });
  const receipt = post(db, {
    ...blank("Purchase"),
    lines,
    date: a.date,
    party: source.party,
    site: source.site,
    place: source.place,
    inter: source.inter,
    method: "Credit",
    discount: discount / 100,
    note: String(a.note || "").trim()
  });
  const no = nextNumber(db.docs, "GRN-", 5);
  receipt.docs[0] = {
    ...receipt.docs[0],
    kind: "Goods receipt",
    no,
    sourceNo: source.no,
    purchaseOrderId: source.id,
    receivedBy: user
  };
  receipt.rev = next.rev;
  return receipt;
}
function materialPlan(db, site) {
  const totals = /* @__PURE__ */ new Map();
  for (const job of db.jobs || []) {
    if (job.status !== "Planned" || job.site !== site) continue;
    for (const part of job.parts) {
      const row = totals.get(part.id) || {
        id: part.id,
        name: part.name,
        unit: part.unit,
        required: 0,
        stock: 0,
        short: 0
      };
      row.required = units(row.required + part.used);
      totals.set(part.id, row);
    }
  }
  return [...totals.values()].map((row) => {
    const i = db.items.find((i2) => i2.id === row.id);
    const stock = i ? available(i, site) : 0;
    return { ...row, stock, short: Math.max(0, units(row.required - stock)) };
  });
}
function jobAction(db, a, user, role) {
  if (!["Manager", "Owner"].includes(role) || db.settings.manufacturing === false)
    throw Error("Manufacturing unavailable");
  const jobs = db.jobs || [], next = { ...db, rev: db.rev + 1 };
  const validQty = (q) => Number.isFinite(q) && q > 0 && units(q) === q && Number.isSafeInteger(Math.round(q * 1e3));
  const check2 = (n) => {
    if (!Number.isSafeInteger(n) || n < 0)
      throw Error("Check production costs");
    return n;
  };
  const note = String(a.note || "").trim();
  openDate(db, a.date);
  if (a.type === "plan") {
    const product = db.items.find((i) => i.id === a.item);
    if (!product || !validQty(a.qty) || !warehouses(db).some((w) => w.id === a.site) || !Number.isFinite(a.waste) || a.waste < 0)
      throw Error("Check product, quantity, allowance and warehouse");
    if (a.due) {
      openDate({}, a.due);
      if (a.due < a.date) throw Error("Due date precedes order");
    }
    const line = production(
      {
        ...blank("Production"),
        waste: a.waste,
        lines: [{ id: a.item, qty: a.qty }]
      },
      db.items
    ).lines[0];
    if (line.inputs.some((p) => !validQty(p.used)) || new Set(line.inputs.map((p) => p.id)).size !== line.inputs.length)
      throw Error("Check recipe quantities");
    const job2 = {
      id: uid(),
      no: nextNumber(jobs, "WO-", 5),
      createdBy: user,
      date: a.date,
      last: a.date,
      due: a.due,
      site: a.site,
      note,
      item: product.id,
      name: product.name,
      unit: product.unit,
      qty: a.qty,
      waste: a.waste,
      parts: line.inputs,
      estimate: check2(line.materialCost),
      finished: 0,
      rejected: 0,
      materials: 0,
      labour: 0,
      overhead: 0,
      wip: 0,
      absorbed: 0,
      status: "Planned"
    };
    next.jobs = [job2, ...jobs];
    return next;
  }
  const original = jobs.find((j) => j.id === a.id);
  if (!original || a.date < original.last)
    throw Error("Check job and posting date");
  const job = { ...original, last: a.date }, items = db.items.map((i) => ({ ...i }));
  const lines = [], movements = [];
  let value = 0, kind = "";
  function move(id, q, tags) {
    const i = items.find((i2) => i2.id === id);
    if (!i || i.service || !validQty(Math.abs(q)))
      throw Error("Check stock item and quantity");
    const line = {
      id,
      name: i.name,
      unit: i.unit,
      sku: i.sku,
      qty: Math.abs(q),
      rate: 0,
      batch: tags?.batch || "",
      serials: tags?.serials || "",
      expiry: tags?.expiry || ""
    };
    track(i, job.site, q, line, a.date, "Production");
    locate(i, job.site, q);
    i.stock = units(i.stock + q);
    if (!Number.isFinite(i.stock) || i.stock < 0)
      throw Error("Insufficient stock: " + i.name);
    movements.push({ id, q, code: line.serials || line.batch });
    return { i, line };
  }
  function row(line, cost) {
    check2(cost);
    lines.push({
      ...line,
      price: Math.round(cost / line.qty),
      net: cost,
      tax: 0,
      part: 0
    });
    value = check2(value + cost);
  }
  if (job.status === "Planned" && a.type === "cancel") {
    if (!note) throw Error("Enter cancellation reason");
    job.status = "Cancelled";
    job.reason = note;
    job.cancelledBy = user;
  } else if (job.status === "Planned" && a.type === "start") {
    kind = "Material issue";
    for (const part of job.parts) {
      const used = a.tags?.[part.id]?.actual ?? part.used;
      if (!validQty(used) || used !== part.used && !note)
        throw Error("Check usage and explain any difference from plan");
      const { i, line } = move(part.id, -used, a.tags?.[part.id]);
      row(line, Math.round(used * i.cost));
    }
    job.materials = value;
    job.wip = value;
    job.status = "In progress";
  } else if (job.status === "In progress" && a.type === "cost") {
    kind = "Production costs";
    const labour = check2(a.labour), overhead = check2(a.overhead);
    if (!(labour + overhead) || !note) throw Error("Enter cost and reference");
    for (const [name, amount] of [
      ["Labour", labour],
      ["Overhead", overhead]
    ])
      if (amount) row({ name, qty: 1, unit: "job", rate: 0 }, amount);
    job.labour = check2(job.labour + labour);
    job.overhead = check2(job.overhead + overhead);
    job.wip = check2(job.wip + value);
  } else if (job.status === "In progress" && a.type === "finish") {
    const left = units(job.qty - job.finished);
    if (!validQty(a.qty) || a.qty > left || !a.checked)
      throw Error("Confirm quality and accepted quantity");
    if (a.final && a.qty < left && !note) throw Error("Explain rejected units");
    const final = a.final || a.qty === left;
    kind = "Finished goods";
    const { i, line } = move(job.item, a.qty, a.tags);
    const cost = final ? job.wip : Math.round(job.wip * (a.qty / left));
    row(line, cost);
    i.cost = check2(
      Math.round((units(i.stock - a.qty) * i.cost + cost) / i.stock)
    );
    job.wip -= value;
    job.absorbed += value;
    job.finished = units(job.finished + a.qty);
    if (final) {
      job.status = "Completed";
      job.rejected = units(job.qty - job.finished);
    }
  } else if (job.status === "In progress" && a.type === "scrap" && role === "Owner") {
    if (!note) throw Error("Enter a write-off reason");
    kind = "Production scrap";
    job.rejected = units(job.qty - job.finished);
    row(
      { name: job.name, qty: job.rejected, unit: job.unit, rate: 0 },
      job.wip
    );
    job.wip = 0;
    job.status = "Written off";
  } else throw Error("Action unavailable for this job");
  next.jobs = jobs.map((j) => j === original ? job : j);
  if (kind) {
    const doc = {
      ...blank(kind),
      no: nextNumber(db.docs, job.no + "-", 1),
      jobId: job.id,
      jobName: job.name,
      warehouseName: warehouses(db).find((w) => w.id === job.site)?.name,
      operator: user,
      site: job.site,
      date: a.date,
      settings: db.settings,
      note,
      lines,
      movements,
      allocations: [],
      net: value,
      total: value,
      subtotal: value,
      tax: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
      paid: 0,
      change: 0,
      time: Date.now()
    };
    next.items = items;
    next.docs = [doc, ...db.docs];
  }
  return next;
}
function productMargins(db) {
  const result = /* @__PURE__ */ new Map();
  for (const i of db.items)
    if (i.bom?.length || db.jobs?.some((j) => j.item === i.id))
      result.set(i.id, { name: i.name, qty: 0, revenue: 0, cost: 0 });
  for (const d of db.docs) {
    const sign = d.kind === "Sale" ? 1 : d.kind === "Sales return" ? -1 : 0;
    if (!sign) continue;
    for (const l of d.lines) {
      const row = result.get(l.id);
      if (row) {
        row.qty = units(row.qty + sign * l.qty);
        row.revenue += sign * l.net;
        row.cost += sign * Math.round((l.cost || 0) * l.qty);
      }
    }
  }
  return [...result.values()];
}
function fulfilmentIndex(db) {
  return {
    shipments: linked(
      db.docs.filter((d) => d.kind === "Sale"),
      "salesOrderId"
    ),
    closures: linked(db.fulfilment?.closures || [], "id")
  };
}
function salesProgress(db, order, index = fulfilmentIndex(db)) {
  const shipments = index.shipments.get(order.id) || [];
  const remaining = remainingLines(order, shipments, "salesLine");
  const closed = index.closures.get(order.id)?.[0];
  return {
    shipments,
    remaining,
    closed,
    status: closed ? "Closed" : remaining.every((n) => !n) ? "Delivered" : shipments.length ? "Partial" : "Open"
  };
}
function advanceIndex(docs) {
  const applied = /* @__PURE__ */ new Map();
  for (const d of docs)
    if (d.kind === "Advance applied")
      applied.set(d.advanceId, (applied.get(d.advanceId) || 0) + d.total);
  return applied;
}
function advanceLeft(docs, receipt, applied = advanceIndex(docs)) {
  if (receipt.kind !== "Receipt" || !Array.isArray(receipt.allocations))
    return 0;
  return receipt.total - sum(receipt.allocations, (p) => p.amount) - (applied.get(receipt.id) || 0);
}
function collections(db, today = date()) {
  const due = balances(db.docs), notes = linked(db.fulfilment?.notes || [], "id");
  return db.docs.filter((d) => d.kind === "Sale" && due.get(d.id) > 0).map((d) => {
    const last = notes.get(d.id)?.[0];
    const days = d.dueDate ? Math.round((Date.parse(today) - Date.parse(d.dueDate)) / 864e5) : null;
    return {
      d,
      amount: due.get(d.id),
      last,
      followUpDue: last?.next ? last.next <= today : days !== null && days >= 0,
      days,
      status: days === null ? "No due date" : days > 0 ? days + " days overdue" : days === 0 ? "Due today" : "Upcoming"
    };
  }).sort((a, b) => (b.days ?? -Infinity) - (a.days ?? -Infinity));
}
function dispatchDraft(db, order, a) {
  if (order?.kind !== "Sales order" || a.date < order.date)
    throw Error("Check order and dispatch date");
  const { remaining, status } = salesProgress(db, order);
  if (!["Open", "Partial"].includes(status))
    throw Error("Order already fulfilled or closed");
  if (order.settings.tax !== db.settings.tax || order.settings.inclusive !== db.settings.inclusive)
    throw Error("Tax settings changed. Review this order first.");
  let discount = 0;
  const lines = order.lines.flatMap((l, j) => {
    const r = a.rows?.[j], qty = r?.qty ?? 0;
    if (!Number.isFinite(qty) || qty < 0 || qty > remaining[j] || units(qty) !== qty)
      throw Error("Check dispatch quantity for " + l.name);
    if (!qty) return [];
    const i = db.items.find((i2) => i2.id === l.id);
    if (!i || !!i.service !== !!l.service)
      throw Error("Review product " + l.name);
    const part = l.part || 0;
    discount += Math.round(part * remaining[j] / l.qty) - Math.round(part * (remaining[j] - qty) / l.qty);
    return [
      {
        ...l,
        salesLine: j,
        qty,
        cost: i.cost,
        batch: i.tracking ? r.batch || "" : i.batch,
        serials: r.serials || "",
        expiry: i.tracking ? "" : i.expiry
      }
    ];
  });
  return {
    ...blank("Sale"),
    party: order.party,
    site: order.site,
    inter: order.inter,
    place: order.place,
    method: "Credit",
    date: a.date,
    dueDate: a.dueDate,
    lines,
    discount: discount / 100,
    note: a.note || ""
  };
}
function fulfil(db, a, user, role) {
  if (!["Owner", "Manager"].includes(role))
    throw Error("Manager or owner required");
  const source = db.docs.find((d) => d.id === a.id);
  if (!source) throw Error("Document unavailable");
  const f = db.fulfilment || {}, next = { ...db, rev: db.rev + 1 };
  const note = String(a.note || "").trim();
  if (a.type === "follow") {
    if (!note || source.kind !== "Sale" || !(balances(db.docs).get(a.id) > 0))
      throw Error("Enter a note for an outstanding invoice");
    if (a.next) {
      openDate({}, a.next);
      if (a.next < date())
        throw Error("Choose today or a later follow-up date");
    }
    next.fulfilment = {
      ...f,
      notes: [
        { id: a.id, note, next: a.next, user, date: date() },
        ...f.notes || []
      ]
    };
    return next;
  }
  openDate(db, a.date);
  if (a.date < source.date) throw Error("Date precedes original document");
  if (a.type === "close") {
    if (!note || source.kind !== "Sales order" || !["Open", "Partial"].includes(salesProgress(db, source).status))
      throw Error("Select an open order and enter a reason");
    next.fulfilment = {
      ...f,
      closures: [{ id: a.id, note, date: a.date, user }, ...f.closures || []]
    };
    return next;
  }
  if (a.type === "advance") {
    const sale = db.docs.find((d2) => d2.id === a.invoice && d2.kind === "Sale");
    if (!sale || sale.party !== source.party || sale.date > a.date || !Number.isSafeInteger(a.amount) || a.amount <= 0 || a.amount > advanceLeft(db.docs, source) || a.amount > balances(db.docs).get(sale.id))
      throw Error("Check invoice, customer, date and available advance");
    const d = {
      ...blank("Advance applied"),
      no: nextNumber(db.docs, "AA-", 5),
      party: source.party,
      person: source.person,
      date: a.date,
      time: Date.now(),
      method: "Advance",
      settings: db.settings,
      net: 0,
      tax: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
      total: a.amount,
      paid: 0,
      change: 0,
      advanceId: source.id,
      sourceNo: source.no,
      allocations: [{ id: sale.id, no: sale.no, amount: a.amount }],
      movements: [],
      note,
      operator: user
    };
    next.docs = [d, ...db.docs];
    return next;
  }
  if (a.type !== "dispatch") throw Error("Unknown action");
  guardShift2(db, user, "Sale");
  const draft = dispatchDraft(db, source, a);
  const result = post(db, draft);
  const invoice = result.docs[0];
  const challan = post(db, {
    ...draft,
    id: uid(),
    kind: "Delivery challan",
    discount: invoice.discount,
    lines: invoice.lines
  }).docs[0];
  Object.assign(challan, {
    invoiceId: invoice.id,
    sourceNo: invoice.no,
    salesOrderId: source.id,
    orderNo: source.no,
    operator: user,
    dueDate: ""
  });
  Object.assign(invoice, {
    salesOrderId: source.id,
    orderNo: source.no,
    sourceNo: challan.no,
    operator: user
  });
  return { ...result, rev: next.rev, docs: [invoice, challan, ...db.docs] };
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  activeShift,
  advanceIndex,
  advanceLeft,
  applyLayouts,
  available,
  balances,
  bankAction,
  bankNames,
  bankReport,
  blank,
  books,
  buyingAction,
  calculate,
  cash,
  cashFlow,
  chart,
  collections,
  couponUses,
  date,
  diningTable,
  dispatchDraft,
  distribute,
  fields,
  financeAction,
  fresh,
  fulfil,
  fulfilmentIndex,
  giftBalance,
  groups,
  gst,
  gstWorking,
  gstr1,
  guardShift,
  guardTable,
  irpPreview,
  jobAction,
  kitchenChanges,
  liquid,
  lotQty,
  materialPlan,
  money,
  nicCandidate,
  openDate,
  orderAction,
  orderStatus,
  paise,
  parseAmount,
  parseStatement,
  payable,
  post,
  preview,
  printOptions,
  printPapers,
  printThemes,
  procurementIndex,
  productMargins,
  production,
  quote,
  reconcile,
  reorderPlan,
  reprice,
  rewardAction,
  rewardBalance,
  rupeeWords,
  salesProgress,
  shiftAction,
  splitOrder,
  stateCode,
  stockHistory,
  sum,
  supplierPrices,
  supplyJSON,
  taxKeys,
  tenderTotals,
  tier,
  types,
  uid,
  unassigned,
  updateProfile,
  uqcCode,
  validDay,
  validateFinance,
  voucher,
  warehouses
});
/*! Bundled license information:

papaparse/papaparse.js:
  (* @license
  Papa Parse
  v5.7.2
  https://github.com/mholt/PapaParse
  License: MIT
  *)
*/
