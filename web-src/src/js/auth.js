const TOKEN_KEY = "authToken";
const USER_KEY = "authUser";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY)) || null;
  } catch (err) {
    return null;
  }
}

export function isAdmin() {
  const user = getUser();
  return Boolean(getToken() && user && user.role === "admin");
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  window.location.href = "login.html";
}
