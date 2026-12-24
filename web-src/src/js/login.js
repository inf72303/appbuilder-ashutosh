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

const TOKEN_KEY = "authToken";
const USER_KEY = "authUser";

const form = document.getElementById("loginForm");
const message = document.getElementById("message");
const submitBtn = document.getElementById("submitBtn");

function showError(text) {
  message.textContent = text;
  message.className = "error";
  message.hidden = false;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.hidden = true;

  const email = form.email.value.trim();
  const password = form.password.value;
  if (!email || !password) {
    return showError("Email and password are required.");
  }

  submitBtn.disabled = true;
  try {
    const { token, user } = await callAction("login", { email, password });
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    window.location.href = user.role === "admin" ? "dashboard.html" : "plp.html";
  } catch (err) {
    showError(err.message);
    submitBtn.disabled = false;
  }
});
