(function () {
  "use strict";

  var PAGE_TOKEN = document.querySelector('meta[name="clam-page"]').getAttribute("content");
  var POLL_MS = 3000;
  var POLL_HIDDEN_MS = 15000;
  var ACTIVITY_PAGE = 25;
  var MAX_CREDENTIALS = 20 * 1024;

  var el = {
    statusLine: document.getElementById("status-line"),
    stopStartBtn: document.getElementById("stop-start-btn"),
    offlineBanner: document.getElementById("offline-banner"),
    actionBanner: document.getElementById("action-banner"),
    actionError: document.getElementById("action-error"),
    authBanner: document.getElementById("auth-banner"),
    hostedBox: document.getElementById("hosted-box"),
    hostedAt: document.getElementById("hosted-at"),
    leaveBtn: document.getElementById("leave-btn"),
    localClaude: document.getElementById("local-claude"),
    waitingSection: document.getElementById("waiting-section"),
    waitingList: document.getElementById("waiting-list"),
    trapSection: document.getElementById("trap-section"),
    trapList: document.getElementById("trap-list"),
    connectionsList: document.getElementById("connections-list"),
    connectionsEmpty: document.getElementById("connections-empty"),
    logWarning: document.getElementById("log-warning"),
    activityList: document.getElementById("activity-list"),
    activityEmpty: document.getElementById("activity-empty"),
    activityMore: document.getElementById("activity-more"),
    settingsForm: document.getElementById("settings-form"),
    settingPerMinute: document.getElementById("setting-per-minute"),
    settingPerDay: document.getElementById("setting-per-day"),
    settingAskSend: document.getElementById("setting-ask-send"),
    settingAskEvents: document.getElementById("setting-ask-events"),
    settingsSave: document.getElementById("settings-save"),
    errorPerMinute: document.getElementById("error-per-minute"),
    errorPerDay: document.getElementById("error-per-day"),
    errorSettings: document.getElementById("error-settings"),
    dialogStart: document.getElementById("dialog-start"),
    dialogStartYes: document.getElementById("dialog-start-yes"),
    dialogStartNo: document.getElementById("dialog-start-no"),
    dialogUnlock: document.getElementById("dialog-unlock"),
    dialogUnlockDetail: document.getElementById("dialog-unlock-detail"),
    dialogUnlockYes: document.getElementById("dialog-unlock-yes"),
    dialogUnlockNo: document.getElementById("dialog-unlock-no"),
    lockSection: document.getElementById("lock-section"),
    lockText: document.getElementById("lock-text"),
    lockApp: document.getElementById("lock-app"),
    lockBtn: document.getElementById("lock-btn"),
    dialogLock: document.getElementById("dialog-lock"),
    dialogLockDetail: document.getElementById("dialog-lock-detail"),
    dialogLockYes: document.getElementById("dialog-lock-yes"),
    dialogLockNo: document.getElementById("dialog-lock-no"),
    dialogDisconnect: document.getElementById("dialog-disconnect"),
    dialogDisconnectDetail: document.getElementById("dialog-disconnect-detail"),
    dialogDisconnectYes: document.getElementById("dialog-disconnect-yes"),
    dialogDisconnectNo: document.getElementById("dialog-disconnect-no"),
  };

  var state = null;
  var activityShown = ACTIVITY_PAGE;
  var savedSettings = null;
  var pendingUnlockId = null;
  var pendingDisconnectId = null;
  var pollTimer = null;
  var authFailed = false;

  var whyWords = {
    no_such_tool: "There is no such tool",
    bad_input: "The AI asked in a wrong way",
    tool_error: "The tool did not work",
    too_slow: "Too slow",
    too_large: "Too big to check for private details",
    scan_failed: "Could not check for private details",
    session_full: "Too many private details at once",
    stopped: "Clam was stopped",
    locked: "Locked",
    too_fast: "Too many in one minute",
    daily_limit: "Limit for today reached",
    needs_yes: "Needs your yes",
    said_no: "You said no",
    said_yes: "You said yes",
    started: "Started, no yes needed",
    too_many_noes: "You said no too often",
    too_many_waiting: "Too much is waiting already",
    expired: "Expired",
    not_allowed: "Not allowed",
    trap: "It touched a trap",
  };

  // What the person did on this page. Everything else is a tool's own name.
  var ownActs = {
    "connect.google": "connect Google",
    "connect.microsoft": "connect Microsoft",
    "disconnect.google": "disconnect Google",
    "disconnect.microsoft": "disconnect Microsoft",
    lock: "lock my Clam",
    unlock: "turn the AIs back on after a trap",
    "(trap)": "trap",
  };

  var resultWords = {
    done: "Done",
    refused: "Refused",
    failed: "Failed",
    waiting: "Waiting",
  };

  // A list is drawn again only when it changed, so buttons do not move under the
  // mouse and the keyboard does not lose its place.
  var drawn = {};
  function unchanged(name, data) {
    var now = JSON.stringify(data);
    if (drawn[name] === now) {
      return true;
    }
    drawn[name] = now;
    return false;
  }

  function clearChildren(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function setText(node, text) {
    if (node.textContent !== text) {
      node.textContent = text;
    }
  }

  function appendText(parent, text) {
    parent.appendChild(document.createTextNode(text));
  }

  function elWithText(tag, text, className) {
    var n = document.createElement(tag);
    if (className) {
      n.className = className;
    }
    if (text !== undefined && text !== null) {
      n.textContent = text;
    }
    return n;
  }

  function isEditingField() {
    var ae = document.activeElement;
    if (!ae) {
      return false;
    }
    if (ae === el.settingPerMinute || ae === el.settingPerDay) {
      return true;
    }
    if (ae.id && ae.id.indexOf("ms-client-") === 0) {
      return true;
    }
    if (ae.type === "file") {
      return true;
    }
    return false;
  }

  function guidLooksOk(value) {
    return /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
      value.trim(),
    );
  }

  function formatWhen(iso) {
    var d = new Date(iso);
    return d.toLocaleString(undefined, {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      month: "short",
      day: "numeric",
    });
  }

  function formatWhy(code) {
    if (!code) {
      return "";
    }
    if (Object.prototype.hasOwnProperty.call(whyWords, code)) {
      return whyWords[code];
    }
    return code;
  }

  function settingsFromForm() {
    return {
      perMinute: Number(el.settingPerMinute.value),
      perDay: Number(el.settingPerDay.value),
      askBeforeEverySend: el.settingAskSend.checked,
      askBeforeEvents: el.settingAskEvents.checked,
    };
  }

  function settingsMatch(a, b) {
    return (
      a.perMinute === b.perMinute &&
      a.perDay === b.perDay &&
      a.askBeforeEverySend === b.askBeforeEverySend &&
      a.askBeforeEvents === b.askBeforeEvents
    );
  }

  function updateSaveButton() {
    if (!savedSettings) {
      el.settingsSave.disabled = true;
      return;
    }
    var current = settingsFromForm();
    el.settingsSave.disabled = settingsMatch(current, savedSettings);
  }

  function applySettings(s, force) {
    savedSettings = {
      perMinute: s.perMinute,
      perDay: s.perDay,
      askBeforeEverySend: s.askBeforeEverySend,
      askBeforeEvents: s.askBeforeEvents,
    };
    if (force || document.activeElement !== el.settingPerMinute) {
      el.settingPerMinute.value = String(s.perMinute);
    }
    if (force || document.activeElement !== el.settingPerDay) {
      el.settingPerDay.value = String(s.perDay);
    }
    if (!isEditingField() || force) {
      el.settingAskSend.checked = s.askBeforeEverySend;
      el.settingAskEvents.checked = s.askBeforeEvents;
    }
    updateSaveButton();
  }

  function renderHeader(s) {
    if (s.stopped) {
      setText(el.statusLine, "Stopped. No AI can use Clam.");
      setText(el.stopStartBtn, "Start again");
      el.stopStartBtn.classList.remove("btn-stop");
      el.stopStartBtn.classList.add("btn-start");
    } else if (s.alerts.length) {
      setText(el.statusLine, "Cut off. A trap went off, so no AI can use Clam.");
      setText(el.stopStartBtn, "Stop everything");
      el.stopStartBtn.classList.add("btn-stop");
      el.stopStartBtn.classList.remove("btn-start");
    } else {
      var n = (s.services || []).reduce(function (sum, card) {
        return sum + card.connections.filter(function (c) {
          return c.state === "connected";
        }).length;
      }, 0);
      var connWord = n === 1 ? "1 connection" : n + " connections";
      setText(el.statusLine, "Running. " + connWord + ".");
      setText(el.stopStartBtn, "Stop everything");
      el.stopStartBtn.classList.add("btn-stop");
      el.stopStartBtn.classList.remove("btn-start");
    }
  }

  function renderWaiting(s) {
    if (unchanged("waiting", s.waiting)) {
      return;
    }
    clearChildren(el.waitingList);
    if (!s.waiting.length) {
      el.waitingSection.classList.add("hidden");
      return;
    }
    el.waitingSection.classList.remove("hidden");
    s.waiting.forEach(function (item) {
      var card = document.createElement("article");
      card.className = "card";
      card.dataset.waitId = item.id;

      card.appendChild(elWithText("p", item.what, "card-title"));
      card.appendChild(elWithText("p", "Asked by " + item.who, "meta-line"));

      item.details.forEach(function (row) {
        if (row.text) {
          // In a box of its own, so text in an email cannot pass for one of Clam's own lines.
          card.appendChild(elWithText("p", row.label + ":", "detail-label"));
          card.appendChild(elWithText("div", row.value, "detail-text"));
          return;
        }
        var p = document.createElement("p");
        p.className = "detail-row";
        var label = elWithText("span", row.label + ": ", "detail-label");
        p.appendChild(label);
        appendText(p, row.value);
        card.appendChild(p);
      });

      var timeP = document.createElement("p");
      timeP.className = "countdown meta-line";
      timeP.dataset.expires = item.expiresAt;
      card.appendChild(timeP);

      var row = document.createElement("div");
      row.className = "btn-row";
      var yesBtn = elWithText("button", "Yes, do it", "btn btn-pair");
      yesBtn.type = "button";
      yesBtn.dataset.action = "approve-yes";
      yesBtn.dataset.id = item.id;
      var noBtn = elWithText("button", "No", "btn btn-pair");
      noBtn.type = "button";
      noBtn.dataset.action = "approve-no";
      noBtn.dataset.id = item.id;
      row.appendChild(yesBtn);
      row.appendChild(noBtn);
      card.appendChild(row);

      el.waitingList.appendChild(card);
    });
    tickCountdowns();
    // The list just moved: a click already on its way must not land on another item.
    var buttons = el.waitingList.querySelectorAll("button");
    buttons.forEach(function (b) {
      b.disabled = true;
    });
    setTimeout(function () {
      buttons.forEach(function (b) {
        b.disabled = false;
      });
    }, 800);
  }

  function renderTraps(s) {
    if (unchanged("alerts", s.alerts)) {
      return;
    }
    clearChildren(el.trapList);
    if (!s.alerts.length) {
      el.trapSection.classList.add("hidden");
      return;
    }
    el.trapSection.classList.remove("hidden");
    s.alerts.forEach(function (alert) {
      var card = document.createElement("article");
      card.className = "card";
      card.appendChild(elWithText("p", alert.what, "card-title"));
      card.appendChild(elWithText("p", formatWhen(alert.at), "meta-line"));
      card.appendChild(
        elWithText("p", "Every AI is cut off until you turn this back on. Touched by: " + alert.who + ".", "meta-line"),
      );
      if (alert.locked) {
        var btn = elWithText("button", "Turn it back on", "btn");
        btn.type = "button";
        btn.dataset.action = "unlock";
        btn.dataset.id = alert.id;
        btn.dataset.detail = alert.who;
        card.appendChild(btn);
      }
      el.trapList.appendChild(card);
    });
  }

  function providerLabel(provider) {
    return provider === "google" ? "Google" : "Microsoft";
  }

  function stateLabel(conn) {
    switch (conn.state) {
      case "connected":
        return "Connected";
      case "sign_in_again":
        return "Sign in again";
      case "not_set_up":
        return "Not set up";
      case "ready_to_connect":
        return "Ready to connect";
      default:
        return conn.state;
    }
  }

  /** A box this script made itself, so it is not in index.html. */
  function made(id) {
    return document.getElementById(id);
  }

  var openServices = {};
  var serviceSearch = "";
  var PRACTICE = "__PRACTICE_SIGN_IN__";

  function serviceSummary(card) {
    if (card.status === "coming") {
      return "Coming";
    }
    var on = card.connections.filter(function (c) {
      return c.state === "connected";
    }).length;
    var again = card.connections.some(function (c) {
      return c.state === "sign_in_again" || c.problem;
    });
    if (again) {
      return "Needs a look";
    }
    return on === 0 ? "Not connected" : on === 1 ? "1 connected" : on + " connected";
  }

  function connTitle(card, conn) {
    var plain = conn.label === "Google" || conn.label === "Microsoft" || conn.label === "Zoho CRM";
    return plain ? card.name + (conn.state === "not_set_up" ? ", new account" : ", account not signed in yet") : conn.label;
  }

  function textField(id, labelText, secret) {
    var field = document.createElement("div");
    field.className = "field";
    var lbl = document.createElement("label");
    lbl.setAttribute("for", id);
    setText(lbl, labelText);
    var input = document.createElement("input");
    // A key is hidden while it is typed, and the browser is asked not to keep it.
    input.type = secret ? "password" : "text";
    input.id = id;
    input.autocomplete = secret ? "new-password" : "off";
    input.spellcheck = false;
    field.appendChild(lbl);
    field.appendChild(input);
    return field;
  }

  function actionButton(text, action, data, quiet) {
    var b = elWithText("button", text, quiet ? "btn btn-quiet" : "btn");
    b.type = "button";
    b.dataset.action = action;
    Object.keys(data || {}).forEach(function (k) {
      b.dataset[k] = data[k];
    });
    return b;
  }

  function safeLink(text, href) {
    var a = elWithText("a", text, "step-link");
    // Only pages of the services themselves, over https. Opened apart from Clam's page.
    if (/^https:\/\/[a-z0-9.-]+\//.test(href)) {
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    return a;
  }

  function renderConn(card, conn, box) {
    var item = document.createElement("article");
    item.className = "card";
    item.dataset.connId = conn.id;
    item.appendChild(elWithText("p", connTitle(card, conn), "card-title"));
    item.appendChild(elWithText("p", stateLabel(conn), "meta-line"));
    if (conn.problem) {
      item.appendChild(elWithText("p", conn.problem, "field-error"));
      (conn.fixes || []).forEach(function (fix) {
        var p = document.createElement("p");
        p.className = "meta-line";
        p.appendChild(safeLink(fix.text, fix.link));
        item.appendChild(p);
      });
    }
    if (conn.can.length) {
      item.appendChild(elWithText("p", "Can: " + conn.can.join(", "), "meta-line"));
    }
    if (conn.checkedAt) {
      item.appendChild(elWithText("p", "Last checked: " + new Date(conn.checkedAt).toLocaleString(), "meta-line"));
    }
    var row = document.createElement("div");
    row.className = "conn-setup";
    if (conn.state === "not_set_up" && conn.provider === "google") {
      var fileId = "google-file-" + conn.id;
      var label = document.createElement("label");
      label.className = "file-label";
      label.setAttribute("for", fileId);
      setText(label, "Give Clam the file from Google");
      var input = document.createElement("input");
      input.type = "file";
      input.id = fileId;
      input.accept = "application/json,.json";
      input.dataset.action = "google-setup";
      input.dataset.connId = conn.id;
      row.appendChild(label);
      row.appendChild(input);
    } else if (conn.state === "not_set_up" && conn.provider === "microsoft") {
      var field = textField("ms-client-" + conn.id, "Application (client) ID", false);
      var send = actionButton("Save", "ms-setup", { connId: conn.id });
      send.disabled = true;
      field.querySelector("input").addEventListener("input", function (ev) {
        send.disabled = !guidLooksOk(ev.target.value);
      });
      field.appendChild(send);
      row.appendChild(field);
    } else if (conn.state === "ready_to_connect" || conn.state === "sign_in_again") {
      row.appendChild(actionButton("Connect", "connect", { provider: conn.provider, id: conn.id, label: conn.label }));
    }
    if (conn.state !== "not_set_up") {
      row.appendChild(actionButton(conn.state === "ready_to_connect" ? "Forget this setup" : "Disconnect", "disconnect", { id: conn.id, label: connTitle(card, conn) }, true));
    }
    item.appendChild(row);
    box.appendChild(item);
  }

  function renderServiceBody(card, body) {
    if (card.status === "coming") {
      body.appendChild(elWithText("p", "Coming. Clam cannot connect this yet.", "meta-line"));
      if (card.note) {
        body.appendChild(elWithText("p", card.note, "field-hint"));
      }
      return;
    }
    body.appendChild(elWithText("p", card.sees, "meta-line"));
    if (card.note) {
      body.appendChild(elWithText("p", card.note, card.way === "address" ? "inline-warning" : "field-hint"));
    }
    card.connections.forEach(function (conn) {
      renderConn(card, conn, body);
    });

    if (card.steps.length) {
      body.appendChild(elWithText("p", card.connections.length ? "To add one:" : "How to connect it:", "card-title"));
      var ol = document.createElement("ol");
      ol.className = "steps";
      card.steps.forEach(function (step) {
        var li = document.createElement("li");
        li.appendChild(document.createTextNode(step.text + " "));
        if (step.link) {
          li.appendChild(safeLink("Open that page", step.link));
        }
        if (step.copy) {
          var code = elWithText("code", step.copy, "copy-text");
          li.appendChild(code);
          li.appendChild(actionButton("Copy", "copy", { text: step.copy }, true));
        }
        ol.appendChild(li);
      });
      body.appendChild(ol);
    }

    var form = document.createElement("div");
    form.className = "conn-setup";
    if (card.id === "google" || card.id === "microsoft") {
      form.appendChild(actionButton(card.id === "google" ? "Add another Google account" : "Add another Outlook account", "add-account", { provider: card.id }, true));
    } else if (card.id === "zoho") {
      form.appendChild(textField("zoho-client", "Client ID", false));
      form.appendChild(textField("zoho-secret", "Client Secret", true));
      form.appendChild(actionButton("Save", "zoho-setup", {}));
    } else if (card.way === "key") {
      var keyField = textField("key-" + card.id, "Key", true);
      if (card.keyHint) {
        keyField.appendChild(elWithText("p", card.keyHint, "field-hint"));
      }
      form.appendChild(keyField);
      form.appendChild(actionButton("Save key", "key-save", { service: card.id }));
    } else if (card.way === "address") {
      form.appendChild(textField("other-name", "Name", false));
      form.appendChild(textField("other-address", "MCP connector address", false));
      form.appendChild(textField("other-key", "Key, if the service wants one", true));
      form.appendChild(actionButton("Add", "address-add", {}));
    }
    body.appendChild(form);
  }

  function renderConnections(s) {
    var cards = s.services || [];
    if (unchanged("services", [cards, serviceSearch, Object.keys(openServices).sort()])) {
      return;
    }
    // What is typed in a box stays there while the list is drawn again.
    var typed = {};
    el.connectionsList.querySelectorAll("input[type=text], input[type=password]").forEach(function (input) {
      if (input.id && input.value) {
        typed[input.id] = input.value;
      }
    });
    var focused = document.activeElement && document.activeElement.id;
    clearChildren(el.connectionsList);
    var words = serviceSearch.toLowerCase().trim();
    var shown = cards.filter(function (card) {
      return !words || (card.name + " " + (card.also || "") + " " + card.id).toLowerCase().indexOf(words) !== -1;
    });
    el.connectionsEmpty.classList.toggle("hidden", shown.length > 0);
    shown.forEach(function (card) {
      var wrap = document.createElement("details");
      wrap.className = "card service";
      wrap.dataset.service = card.id;
      wrap.open = !!openServices[card.id];
      var head = document.createElement("summary");
      head.appendChild(elWithText("span", card.name, "card-title"));
      head.appendChild(elWithText("span", serviceSummary(card), card.status === "coming" ? "chip chip-quiet" : "chip"));
      if (card.also) {
        head.appendChild(elWithText("span", card.also, "meta-line"));
      }
      wrap.appendChild(head);
      var body = document.createElement("div");
      body.className = "service-body";
      renderServiceBody(card, body);
      wrap.appendChild(body);
      wrap.addEventListener("toggle", function () {
        if (wrap.open) {
          openServices[card.id] = true;
        } else {
          delete openServices[card.id];
        }
      });
      el.connectionsList.appendChild(wrap);
    });
    Object.keys(typed).forEach(function (id) {
      var input = document.getElementById(id);
      if (input) {
        input.value = typed[id];
      }
    });
    if (focused && document.getElementById(focused)) {
      document.getElementById(focused).focus();
    }
  }

  /** "#add=zoho" in the address opens that service, for someone who asked for it in a chat. */
  function openAskedService() {
    var m = /^#add=([a-z]{2,20})$/.exec(window.location.hash);
    if (!m) {
      return;
    }
    openServices[m[1]] = true;
    history.replaceState(null, "", window.location.pathname);
    setTimeout(function () {
      var card = el.connectionsList.querySelector('[data-service="' + m[1] + '"]');
      if (card) {
        card.open = true;
        card.scrollIntoView({ block: "start" });
      }
    }, 600);
  }

  function renderActivity(s) {
    if (unchanged("activity", [s.activity, s.logIntact, activityShown])) {
      return;
    }
    clearChildren(el.activityList);
    if (!s.logIntact) {
      el.logWarning.classList.remove("hidden");
    } else {
      el.logWarning.classList.add("hidden");
    }

    if (!s.activity.length) {
      el.activityEmpty.classList.remove("hidden");
      el.activityMore.classList.add("hidden");
      return;
    }
    el.activityEmpty.classList.add("hidden");

    var slice = s.activity.slice(0, activityShown);
    slice.forEach(function (line) {
      var row = document.createElement("div");
      row.className = "activity-row";
      row.appendChild(elWithText("p", formatWhen(line.at), "activity-time"));
      var main = (line.who === "you" ? "You" : line.who) + " — " + (ownActs[line.tool] || line.tool) + " — " + resultWords[line.result];
      if (line.why) {
        main += " (" + formatWhy(line.why) + ")";
      }
      row.appendChild(elWithText("p", main));
      if (line.hidden !== undefined && line.hidden > 0) {
        var hid =
          line.hidden === 1
            ? "1 private detail hidden"
            : line.hidden + " private details hidden";
        row.appendChild(elWithText("p", hid, "meta-line"));
      }
      el.activityList.appendChild(row);
    });

    if (s.activity.length > activityShown) {
      el.activityMore.classList.remove("hidden");
    } else {
      el.activityMore.classList.add("hidden");
    }
  }

  function settingsDirty() {
    if (!savedSettings) {
      return false;
    }
    return !settingsMatch(settingsFromForm(), savedSettings);
  }

  function renderTitle(s) {
    // Seen on the tab, also when another one is in front.
    var title = "Clam";
    if (s.alerts.length) {
      title = "(!) Clam: a trap went off";
    } else if (s.waiting.length) {
      title = "(" + s.waiting.length + ") Clam needs your yes";
    }
    if (document.title !== title) {
      document.title = title;
    }
  }

  function renderLock(s) {
    el.lockSection.classList.toggle("hidden", !s.lock);
    if (!s.lock) {
      return;
    }
    setText(el.lockText, "Last made new: " + formatWhen(s.lock.at) + ".");
    el.lockApp.classList.toggle("hidden", s.lock.appKnows);
  }

  // ─── Experimental: connect almost anything ────────────────────────────────

  var experimentalFound = null;
  var experimentalBusy = false;

  function hostOf(address) {
    try {
      return new URL(address).host;
    } catch (e) {
      return "";
    }
  }

  function renderExperimentalResults() {
    var box = made("experimental-results");
    var note = made("experimental-note");
    if (!box || !note) {
      return;
    }
    clearChildren(box);
    if (experimentalFound === null) {
      note.classList.add("hidden");
      return;
    }
    var words = experimentalFound.results.length === 0 ? "Nothing with that name in the two lists." : experimentalFound.results.length + " found. Listed, not tested.";
    setText(note, experimentalFound.note ? words + " " + experimentalFound.note : words);
    note.classList.remove("hidden");
    experimentalFound.results.forEach(function (found, i) {
      var item = document.createElement("article");
      item.className = "card";
      var title = elWithText("p", found.name + " ", "card-title");
      title.appendChild(elWithText("span", found.kind === "mcp" ? "MCP server" : "API", "chip chip-quiet"));
      item.appendChild(title);
      if (found.about) {
        item.appendChild(elWithText("p", found.about, "meta-line"));
      }
      // The person sees where it is before pressing anything.
      item.appendChild(elWithText("p", (found.kind === "mcp" ? "Runs at " : "Described at ") + hostOf(found.address) + ". Not tested by Clam.", "meta-line"));
      if (found.kind === "mcp") {
        var field = textField("experimental-key-" + i, "Its key, if it needs one. It goes to " + hostOf(found.address) + " only", true);
        field.appendChild(actionButton("Connect, read only", "experimental-add", { index: String(i) }));
        item.appendChild(field);
      } else {
        // Where an API's key goes is in its description. Clam reads that first and then shows it.
        item.appendChild(actionButton("Add, read only", "experimental-add", { index: String(i) }));
      }
      box.appendChild(item);
    });
  }

  function renderExperimental(s) {
    var section = made("experimental-section");
    if (!section) {
      return;
    }
    var x = s.experimental;
    section.classList.toggle("hidden", !x);
    if (!x) {
      return;
    }
    var c = x.counted;
    setText(
      made("experimental-count"),
      c.total.toLocaleString("en-US") + " services are listed here: " + c.mcp.toLocaleString("en-US") + " remote MCP servers in the official MCP registry and " +
        c.apis.toLocaleString("en-US") + " APIs with a public description at APIs.guru. Counted on " + c.countedOn + (c.complete ? "" : ", and the registry count was not finished, so the real number is higher") +
        ". Listed means they can be searched and connected. It does not mean tested."
    );
    var box = made("experimental-on");
    if (document.activeElement !== box) {
      box.checked = x.on;
    }
    made("experimental-body").classList.toggle("hidden", !x.on);
    var list = made("experimental-list");
    // Only drawn again when something changed, so a key being typed is not wiped.
    var drawn = JSON.stringify(x.connections);
    if (list.dataset.drawn === drawn) {
      return;
    }
    list.dataset.drawn = drawn;
    clearChildren(list);
    x.connections.forEach(function (conn) {
      var item = document.createElement("article");
      item.className = "card";
      var title = elWithText("p", conn.label + " ", "card-title");
      title.appendChild(elWithText("span", "Experimental", "chip chip-quiet"));
      item.appendChild(title);
      item.appendChild(elWithText("p", "Connected. Can: " + conn.can.join(", "), "meta-line"));
      if (conn.keyGoesTo) {
        var keyField = textField("experimental-setkey-" + conn.id, "Its key, if it needs one. It goes to " + conn.keyGoesTo + " only", true);
        keyField.appendChild(actionButton("Save key", "experimental-key", { id: conn.id }));
        item.appendChild(keyField);
      }
      item.appendChild(actionButton("Disconnect", "disconnect", { id: conn.id, label: conn.label }, true));
      list.appendChild(item);
    });
  }

  function experimentalAdd(body) {
    if (experimentalBusy) {
      return;
    }
    experimentalBusy = true;
    setText(made("experimental-error"), "");
    api("POST", "/api/experimental/add", body)
      .then(function (s) {
        experimentalFound = null;
        renderExperimentalResults();
        ["experimental-name", "experimental-address", "experimental-key"].forEach(function (id) {
          made(id).value = "";
        });
        onState(s);
      })
      .catch(function (err) {
        setText(made("experimental-error"), err && err.message ? err.message : "That did not work.");
      })
      .then(function () {
        experimentalBusy = false;
      });
  }

  function wireExperimental() {
    var box = made("experimental-on");
    var form = made("experimental-form");
    if (!box || !form) {
      return;
    }
    box.addEventListener("change", function () {
      api("POST", "/api/experimental", { on: box.checked }).then(onState).catch(showActionError);
    });
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      setText(made("experimental-error"), "");
      api("POST", "/api/experimental/search", { words: made("experimental-search").value })
        .then(function (found) {
          experimentalFound = found;
          renderExperimentalResults();
        })
        .catch(function (err) {
          experimentalFound = null;
          renderExperimentalResults();
          setText(made("experimental-error"), err && err.message ? err.message : "That did not work.");
        });
    });
    document.body.addEventListener("click", function (ev) {
      var t = ev.target;
      if (!(t instanceof HTMLElement)) {
        return;
      }
      if (t.dataset.action === "experimental-add" && experimentalFound) {
        var found = experimentalFound.results[Number(t.dataset.index)];
        var keyBox = made("experimental-key-" + t.dataset.index);
        var key = keyBox ? keyBox.value.trim() : "";
        if (found) {
          experimentalAdd(key ? { kind: found.kind, name: found.name, address: found.address, key: key } : { kind: found.kind, name: found.name, address: found.address });
        }
      } else if (t.dataset.action === "experimental-key") {
        var box = made("experimental-setkey-" + t.dataset.id);
        setText(made("experimental-error"), "");
        api("POST", "/api/experimental/key", { id: t.dataset.id, key: box ? box.value.trim() : "" })
          .then(onState)
          .catch(function (err) {
            setText(made("experimental-error"), err && err.message ? err.message : "That did not work.");
          });
      } else if (t.dataset.action === "experimental-paste") {
        var pasted = { kind: made("experimental-kind").value, name: made("experimental-name").value, address: made("experimental-address").value };
        var pastedKey = made("experimental-key").value.trim();
        if (pastedKey && pasted.kind === "mcp") {
          pasted.key = pastedKey;
        }
        experimentalAdd(pasted);
      }
    });
  }

  function renderAll(s) {
    // A hosted Clam shows its address here. One on your own computer shows the steps for it.
    el.hostedBox.classList.toggle("hidden", !s.hostedAt);
    el.localClaude.classList.toggle("hidden", !!s.hostedAt);
    setText(el.hostedAt, s.hostedAt || "");
    renderTitle(s);
    renderLock(s);
    renderHeader(s);
    renderWaiting(s);
    renderTraps(s);
    if (!isEditingField()) {
      renderConnections(s);
    }
    renderExperimental(s);
    renderActivity(s);
    if (!settingsDirty()) {
      applySettings(s.settings, false);
    }
  }

  function tickCountdowns() {
    var nodes = el.waitingList.querySelectorAll("[data-expires]");
    var now = Date.now();
    nodes.forEach(function (node) {
      var end = new Date(node.dataset.expires).getTime();
      var left = Math.max(0, end - now);
      var sec = Math.ceil(left / 1000);
      if (sec <= 0) {
        setText(node, "Time left: expired");
      } else {
        var min = Math.floor(sec / 60);
        var rem = sec % 60;
        var parts = "Time left: ";
        if (min > 0) {
          parts += min + (min === 1 ? " minute " : " minutes ");
        }
        parts += rem + (rem === 1 ? " second" : " seconds");
        setText(node, parts);
      }
    });
  }

  function api(method, path, body) {
    var opts = {
      method: method,
      headers: { "x-clam-page": PAGE_TOKEN },
    };
    if (body !== undefined) {
      el.actionBanner.classList.add("hidden");
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(body);
    }
    return fetch(path, opts).then(function (res) {
      if (res.status === 401) {
        if (state && state.hostedAt) {
          // A hosted Clam: back to where the owner types their secret.
          window.location.replace("/");
          throw new Error("auth");
        }
        authFailed = true;
        el.authBanner.classList.remove("hidden");
        document.getElementById("main").classList.add("hidden");
        el.stopStartBtn.classList.add("hidden");
        setText(el.statusLine, "");
        el.offlineBanner.classList.add("hidden");
        throw new Error("auth");
      }
      return res.json().then(function (data) {
        if (!res.ok) {
          throw new Error(data && data.error ? data.error : "request failed");
        }
        return data;
      });
    });
  }

  function onState(s) {
    state = s;
    el.offlineBanner.classList.add("hidden");
    if (!authFailed) {
      renderAll(s);
    }
  }

  function refresh() {
    if (authFailed) {
      return;
    }
    api("GET", "/api/state")
      .then(onState)
      .catch(function (err) {
        if (err && err.message === "auth") {
          return;
        }
        el.offlineBanner.classList.remove("hidden");
        setText(el.statusLine, "Clam is not answering.");
      });
  }

  function schedulePoll() {
    if (pollTimer) {
      clearTimeout(pollTimer);
    }
    var ms = document.hidden ? POLL_HIDDEN_MS : POLL_MS;
    pollTimer = setTimeout(function () {
      refresh();
      schedulePoll();
    }, ms);
  }

  function openDialog(dialog) {
    dialog.classList.remove("hidden");
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    }
  }

  function closeDialog(dialog) {
    if (typeof dialog.close === "function") {
      dialog.close();
    }
    dialog.classList.add("hidden");
  }

  el.stopStartBtn.addEventListener("click", function () {
    // Stop works even before the page knows how Clam is doing.
    if (state && state.stopped) {
      openDialog(el.dialogStart);
    } else {
      api("POST", "/api/stop", {}).then(onState).catch(showActionError);
    }
  });

  el.dialogStartYes.addEventListener("click", function () {
    closeDialog(el.dialogStart);
    api("POST", "/api/start", {}).then(onState).catch(showActionError);
  });
  el.dialogStartNo.addEventListener("click", function () {
    closeDialog(el.dialogStart);
  });

  el.dialogUnlockYes.addEventListener("click", function () {
    var id = pendingUnlockId;
    closeDialog(el.dialogUnlock);
    pendingUnlockId = null;
    if (!id) {
      return;
    }
    api("POST", "/api/unlock", { id: id }).then(onState).catch(showActionError);
  });
  el.dialogUnlockNo.addEventListener("click", function () {
    closeDialog(el.dialogUnlock);
    pendingUnlockId = null;
  });

  el.leaveBtn.addEventListener("click", function () {
    api("POST", "/api/leave", {}).then(function () {
      window.location.replace("/");
    }).catch(function () {
      window.location.replace("/");
    });
  });

  el.lockBtn.addEventListener("click", function () {
    setText(
      el.dialogLockDetail,
      "Every AI is cut off and has to connect again. Whatever waits for your yes is dropped. Your Google and Microsoft sign-ins stay." +
        (state && state.lock && !state.lock.newKey ? " The AI's key is kept outside Clam, so change that one yourself." : "")
    );
    openDialog(el.dialogLock);
  });
  el.dialogLockYes.addEventListener("click", function () {
    closeDialog(el.dialogLock);
    el.lockBtn.disabled = true;
    api("POST", "/api/lock", {})
      .then(onState)
      .catch(showActionError)
      .then(function () {
        el.lockBtn.disabled = false;
      });
  });
  el.dialogLockNo.addEventListener("click", function () {
    closeDialog(el.dialogLock);
  });

  el.dialogDisconnectYes.addEventListener("click", function () {
    var id = pendingDisconnectId;
    closeDialog(el.dialogDisconnect);
    pendingDisconnectId = null;
    if (!id) {
      return;
    }
    api("POST", "/api/connections/disconnect", { id: id })
      .then(onState)
      .catch(showActionError);
  });
  el.dialogDisconnectNo.addEventListener("click", function () {
    closeDialog(el.dialogDisconnect);
    pendingDisconnectId = null;
  });

  el.activityMore.addEventListener("click", function () {
    activityShown += ACTIVITY_PAGE;
    if (state) {
      renderActivity(state);
    }
  });

  function showActionError(err) {
    if (err && err.message === "auth") {
      return;
    }
    // A browser's own words for "no answer" mean nothing to a person.
    var lost = err instanceof TypeError;
    setText(el.actionError, lost ? "That did not reach Clam. Nothing was changed." : err.message);
    el.actionBanner.classList.remove("hidden");
  }

  el.settingsForm.addEventListener("input", updateSaveButton);
  el.settingsForm.addEventListener("change", updateSaveButton);

  el.settingsForm.addEventListener("submit", function (ev) {
    ev.preventDefault();
    setText(el.errorPerMinute, "");
    setText(el.errorPerDay, "");
    setText(el.errorSettings, "");
    var payload = settingsFromForm();
    if (payload.perMinute < 1 || payload.perMinute > 120) {
      setText(el.errorPerMinute, "Use a number from 1 to 120");
      return;
    }
    if (payload.perDay < 1 || payload.perDay > 10000) {
      setText(el.errorPerDay, "Use a number from 1 to 10000");
      return;
    }
    api("POST", "/api/settings", payload)
      .then(function (s) {
        applySettings(s.settings, true);
        onState(s);
      })
      .catch(function (err) {
        setText(el.errorSettings, err && err.message ? err.message : "Could not save");
      });
  });

  document.body.addEventListener("click", function (ev) {
    var t = ev.target;
    if (!(t instanceof HTMLElement)) {
      return;
    }
    var action = t.dataset.action;
    if (!action) {
      return;
    }
    if (action === "approve-yes" || action === "approve-no") {
      api("POST", "/api/approvals", { id: t.dataset.id, yes: action === "approve-yes" })
        .then(onState)
        .catch(showActionError);
    } else if (action === "unlock") {
      pendingUnlockId = t.dataset.id;
      setText(el.dialogUnlockDetail, t.dataset.detail || "");
      openDialog(el.dialogUnlock);
    } else if (action === "disconnect") {
      pendingDisconnectId = t.dataset.id;
      setText(el.dialogDisconnectDetail, t.dataset.label || "");
      openDialog(el.dialogDisconnect);
    } else if (action === "connect") {
      api("POST", "/api/connections/connect", { provider: t.dataset.provider, id: t.dataset.id })
        .then(function (data) {
          var known = /^https:\/\/(accounts\.google\.com|login\.microsoftonline\.com|accounts\.zoho\.(com|eu|in|com\.au|jp|sa|uk)|accounts\.zohocloud\.ca)\//.test(data.url);
          // A practice copy signs in at made-up services on this computer.
          if (!known && !(PRACTICE.indexOf("http://127.0.0.1:") === 0 && data.url.indexOf(PRACTICE) === 0)) {
            throw new Error("That is not a sign-in page Clam knows.");
          }
          window.location.assign(data.url);
        })
        .catch(showActionError);
    } else if (action === "add-account") {
      api("POST", "/api/connections/add", { provider: t.dataset.provider })
        .then(onState)
        .catch(showActionError);
    } else if (action === "copy") {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(t.dataset.text || "").then(function () {
          setText(t, "Copied");
        }, function () {});
      }
    } else if (action === "key-save") {
      var keyBox = document.getElementById("key-" + t.dataset.service);
      if (!keyBox || !keyBox.value.trim()) {
        return;
      }
      var keyValue = keyBox.value;
      // Out of the page before it is sent, so it is not left on the screen.
      keyBox.value = "";
      api("POST", "/api/services/key", { service: t.dataset.service, key: keyValue })
        .then(onState)
        .catch(showActionError);
    } else if (action === "zoho-setup") {
      var zc = made("zoho-client");
      var zs = made("zoho-secret");
      if (!zc || !zs || !zc.value.trim() || !zs.value.trim()) {
        return;
      }
      var zohoBody = { service: "zoho", clientId: zc.value, secret: zs.value };
      zc.value = "";
      zs.value = "";
      api("POST", "/api/services/setup", zohoBody).then(onState).catch(showActionError);
    } else if (action === "address-add") {
      var on = made("other-name");
      var oa = made("other-address");
      var ok = made("other-key");
      if (!on || !oa || !on.value.trim() || !oa.value.trim()) {
        return;
      }
      var otherBody = { name: on.value, address: oa.value };
      if (ok && ok.value.trim()) {
        otherBody.key = ok.value;
        ok.value = "";
      }
      api("POST", "/api/services/address", otherBody)
        .then(function (st) {
          on.value = "";
          oa.value = "";
          onState(st);
        })
        .catch(showActionError);
    } else if (action === "ms-setup") {
      var input = document.getElementById("ms-client-" + t.dataset.connId);
      if (!input || !guidLooksOk(input.value)) {
        return;
      }
      api("POST", "/api/connections/setup", {
        provider: "microsoft",
        clientId: input.value.trim(),
        id: t.dataset.connId,
      })
        .then(onState)
        .catch(showActionError);
    }
  });

  document.body.addEventListener("change", function (ev) {
    var t = ev.target;
    if (!(t instanceof HTMLInputElement)) {
      return;
    }
    if (t.dataset.action !== "google-setup") {
      return;
    }
    var file = t.files && t.files[0];
    t.value = "";
    if (!file) {
      return;
    }
    if (file.size > MAX_CREDENTIALS) {
      showActionError(new Error("File is too large"));
      return;
    }
    var connId = t.dataset.connId;
    file.text().then(function (text) {
      return api("POST", "/api/connections/setup", {
        provider: "google",
        file: text,
        id: connId,
      });
    }).then(onState).catch(showActionError);
  });

  document.addEventListener("visibilitychange", function () {
    schedulePoll();
  });

  var searchBox = made("service-search");
  if (searchBox) {
    searchBox.addEventListener("input", function () {
      serviceSearch = searchBox.value;
      if (state) {
        renderConnections(state);
      }
    });
  }
  wireExperimental();
  openAskedService();
  setInterval(tickCountdowns, 1000);
  refresh();
  schedulePoll();
})();
