import config from "../config.json";

async function callAction(name, body, headers) {
  const actionUrl = config[name] || config[`appBuilder/${name}`];
  if (!actionUrl) {
    throw new Error(`Action URL not found for ${name}`);
  }

  const res = await fetch(actionUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body || {})
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Request failed (" + res.status + ")");
  }
  return data;
}

const form = document.getElementById("signupForm");
const message = document.getElementById("message");
const submitBtn = document.getElementById("submitBtn");

function showMessage(text, type) {
  message.textContent = text;
  message.className = type;
  message.hidden = false;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.hidden = true;

  const name = form.name.value.trim();
  const email = form.email.value.trim();
  const password = form.password.value;

  if (!name || !email || !password) {
    return showMessage("All fields are required.", "error");
  }
  if (password.length < 8 || password.length > 72) {
    return showMessage("Password must be between 8 and 72 characters.", "error");
  }
  if (password !== form.confirm.value) {
    return showMessage("Passwords do not match.", "error");
  }

  submitBtn.disabled = true;
  try {
    await callAction("signup", { name, email, password });
    showMessage("Account created. Redirecting to login...", "success");
    setTimeout(() => { window.location.href = "login.html"; }, 1200);
  } catch (err) {
    showMessage(err.message, "error");
    submitBtn.disabled = false;
  }
});
