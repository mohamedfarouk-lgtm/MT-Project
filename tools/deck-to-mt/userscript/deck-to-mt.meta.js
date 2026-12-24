// ==UserScript==
// @name         Deck → MT
// @namespace    nagwa-deck-to-mt
// @version      1.43.0
// @description  Builds Nagwa MT packages from a Google Slides deck in the Session Authoring Tool, then validates the exported package. Uses your own sign-in; no API keys.
// @match        https://content-tools.nagwa.com/session-authoring-tool*
// @match        https://qms.nagwa.com/*
// @grant        GM_xmlhttpRequest
// @grant        GM_info
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @grant        GM_addValueChangeListener
// @grant        GM_removeValueChangeListener
// @grant        GM_openInTab
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @connect      docs.google.com
// @connect      googleusercontent.com
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @connect      raw.githubusercontent.com
// @connect      images.nagwa.com
// @connect      self
// @connect      127.0.0.1
// @connect      12digit.nagwa.com
// @connect      classes-resources.nagwa.com
// @connect      session-authoring-tool-assets.nagwa.com
// @updateURL    https://raw.githubusercontent.com/mohamedfarouk-lgtm/MT-Project/main/tools/deck-to-mt/userscript/deck-to-mt.meta.js
// @downloadURL  https://raw.githubusercontent.com/mohamedfarouk-lgtm/MT-Project/main/tools/deck-to-mt/userscript/deck-to-mt.user.js
// @run-at       document-idle
// ==/UserScript==
