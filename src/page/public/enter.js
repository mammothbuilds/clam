// The only thing a hosted Clam shows to somebody who is not in: a place to type the owner's secret.
(function () {
  "use strict";
  var form = document.getElementById("enter-form");
  var box = document.getElementById("enter-secret");
  var error = document.getElementById("enter-error");
  var button = document.getElementById("enter-btn");
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    button.disabled = true;
    error.textContent = "";
    fetch("/enter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret: box.value }) })
      .then(function (res) {
        return res.json().then(function (data) {
          if (res.ok) {
            window.location.replace("/");
            return;
          }
          error.textContent = data && data.error ? data.error : "That did not work.";
        });
      })
      .catch(function () {
        error.textContent = "Clam is not answering.";
      })
      .then(function () {
        box.value = "";
        button.disabled = false;
      });
  });
})();
