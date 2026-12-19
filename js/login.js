// Signs in with the username or email address entered on the form.
document.addEventListener("DOMContentLoaded", function () {
  const form = document.getElementById("login-form");
  const message = document.getElementById("login-message");
  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    message.textContent = "";
    message.classList.remove("error");
    try {
      await window.GridApi.signIn(form.elements.identifier.value, form.elements.password.value);
      window.location.href = "index.html";
    } catch (error) {
      message.textContent = error.message;
      message.classList.add("error");
    }
  });
});
