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
      window.location.href = "./profile.html";
    } catch (error) {
      message.textContent = error.status === 401
        ? "Username or password is incorrect. If you don't have an account, create one below."
        : error.message;
      message.classList.add("error");
    }
  });
});
