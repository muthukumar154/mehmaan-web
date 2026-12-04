/*!
 * Mehmaan AI chat widget.
 * <script src="https://YOUR-MEHMAAN-HOST/widget.js" data-hotel="your-hotel" async></script>
 * Adds a chat bubble that opens the hotel's assistant in an iframe.
 */
(function () {
  "use strict";
  var script = document.currentScript;
  if (!script || window.__mehmaanWidget) return;
  window.__mehmaanWidget = true;

  var hotel = script.getAttribute("data-hotel");
  if (!hotel) {
    console.warn("[Mehmaan] widget.js needs a data-hotel attribute.");
    return;
  }
  var origin = new URL(script.src).origin;
  var position = script.getAttribute("data-position") === "left" ? "left" : "right";

  var style = document.createElement("style");
  style.textContent =
    ".mehmaan-launcher{position:fixed;bottom:20px;" + position + ":20px;z-index:2147483000;width:60px;height:60px;border:0;border-radius:50%;cursor:pointer;" +
    "background:linear-gradient(135deg,#4338ca 0%,#3730a3 45%,#0d9488 130%);box-shadow:0 12px 32px -8px rgba(30,27,75,.55);display:grid;place-items:center;transition:transform .2s ease}" +
    ".mehmaan-launcher:hover{transform:scale(1.06)}.mehmaan-launcher:focus-visible{outline:3px solid #a5b4fc;outline-offset:3px}" +
    ".mehmaan-launcher svg{width:28px;height:28px}" +
    ".mehmaan-frame{position:fixed;bottom:92px;" + position + ":20px;z-index:2147483000;width:380px;height:620px;max-height:calc(100vh - 112px);border:0;border-radius:20px;" +
    "box-shadow:0 24px 64px -16px rgba(15,13,46,.45);background:#fff;opacity:0;transform:translateY(12px) scale(.98);pointer-events:none;transition:opacity .2s ease,transform .2s ease}" +
    ".mehmaan-frame.open{opacity:1;transform:none;pointer-events:auto}" +
    "@media (max-width:480px){.mehmaan-frame{inset:0;width:100%;height:100%;max-height:none;border-radius:0}.mehmaan-frame.open~.mehmaan-launcher{display:none}}";
  document.head.appendChild(style);

  var chatIcon =
    '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12Z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01"/></svg>';
  var closeIcon =
    '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

  var frame = document.createElement("iframe");
  frame.className = "mehmaan-frame";
  frame.title = "Chat with the hotel";
  frame.setAttribute("aria-hidden", "true");
  frame.setAttribute("tabindex", "-1");

  var button = document.createElement("button");
  button.className = "mehmaan-launcher";
  button.type = "button";
  button.setAttribute("aria-label", "Open chat");
  button.innerHTML = chatIcon;

  var open = false;
  function setOpen(next) {
    open = next;
    if (open && !frame.src) frame.src = origin + "/embed/" + encodeURIComponent(hotel);
    frame.classList.toggle("open", open);
    frame.setAttribute("aria-hidden", open ? "false" : "true");
    frame.setAttribute("tabindex", open ? "0" : "-1");
    button.innerHTML = open ? closeIcon : chatIcon;
    button.setAttribute("aria-label", open ? "Close chat" : "Open chat");
  }

  button.addEventListener("click", function () {
    setOpen(!open);
  });
  window.addEventListener("message", function (event) {
    if (event.origin === origin && event.data && event.data.type === "mehmaan:close") setOpen(false);
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && open) setOpen(false);
  });

  document.body.appendChild(frame);
  document.body.appendChild(button);
})();
