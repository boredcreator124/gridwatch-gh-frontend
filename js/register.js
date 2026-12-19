// Creates a local account and starts its session.
document.addEventListener("DOMContentLoaded", function () {
  const form = document.getElementById("register-form");
  const message = document.getElementById("register-message");
  const datalist = document.getElementById("known-areas");
  datalist.innerHTML = window.GridApi.areas.map(function (area) {
    return '<option value="' + window.escapeText(area) + '"></option>';
  }).join("");

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    message.textContent = "";
    const details = Object.fromEntries(new FormData(form).entries());
    try {
      await window.GridApi.createAccount(details);
      window.location.href = "index.html";
    } catch (error) {
      message.textContent = error.message;
      message.classList.add("error");
    }
  });
});
