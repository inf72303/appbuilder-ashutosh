import config from "../config.json";
import { getToken, getUser, logout } from "./auth.js";

const priceFormat = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const form = document.getElementById("productForm");
const message = document.getElementById("message");
const rows = document.getElementById("rows");
const saveBtn = document.getElementById("saveBtn");
const cancelBtn = document.getElementById("cancelBtn");

let editingId = null;
let products = [];

async function callAction(name, body, authenticated) {
  const actionUrl = config[name] || config[`appBuilder/${name}`];
  if (!actionUrl) {
    throw new Error(`Action URL not found for ${name}`);
  }

  const headers = { "Content-Type": "application/json" };
  if (authenticated) headers.Authorization = "Bearer " + getToken();

  const res = await fetch(actionUrl, { method: "POST", headers, body: JSON.stringify(body || {}) });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 || res.status === 403) {
    if (authenticated) {
      showMessage(data.error || "Admin access required.", "error");
      throw new Error(data.error || "Admin access required");
    }
  }
  if (!res.ok) {
    throw new Error(data.error || "Request failed (" + res.status + ")");
  }
  return data;
}

function showMessage(text, type) {
  message.textContent = text;
  message.className = type;
  message.hidden = false;
}

async function loadProducts() {
  const all = [];
  let page = 1;
  let totalPages = 1;
  do {
    const data = await callAction("listProducts", { page, pageSize: 48 });
    all.push(...data.products);
    totalPages = data.totalPages;
    page++;
  } while (page <= totalPages);
  products = all;
  renderRows();
}

function cell(text) {
  const td = document.createElement("td");
  td.textContent = text;
  return td;
}

function renderRows() {
  document.getElementById("count").textContent = "(" + products.length + ")";
  rows.replaceChildren();
  if (products.length === 0) {
    const tr = document.createElement("tr");
    const td = cell("No products yet.");
    td.colSpan = 6;
    tr.appendChild(td);
    rows.appendChild(tr);
    return;
  }
  products.forEach((p) => {
    const tr = document.createElement("tr");
    tr.append(cell(p.productId), cell(p.name), cell(p.brand), cell(p.category), cell(priceFormat.format(p.price)));

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "secondary";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => startEdit(p));

    const del = document.createElement("button");
    del.type = "button";
    del.className = "danger";
    del.textContent = "Delete";
    del.addEventListener("click", () => removeProduct(p));

    const actions = document.createElement("td");
    actions.className = "row-actions";
    actions.append(edit, del);
    tr.appendChild(actions);
    rows.appendChild(tr);
  });
}

function startEdit(product) {
  editingId = product.productId;
  Object.entries(product).forEach(([key, value]) => {
    if (form.elements[key]) form.elements[key].value = value;
  });
  if (!product.imageUrl) form.elements.imageUrl.value = "";
  form.elements.productId.readOnly = true;
  document.getElementById("formTitle").textContent = "Update product";
  saveBtn.textContent = "Save changes";
  cancelBtn.hidden = false;
  message.hidden = true;
  form.scrollIntoView({ behavior: "smooth" });
}

function resetForm() {
  editingId = null;
  form.reset();
  form.elements.productId.readOnly = false;
  document.getElementById("formTitle").textContent = "Add product";
  saveBtn.textContent = "Add product";
  cancelBtn.hidden = true;
}

function readForm() {
  const value = (name) => form.elements[name].value.trim();
  const product = {
    productId: value("productId").toUpperCase(),
    name: value("name"),
    brand: value("brand"),
    category: value("category"),
    gender: value("gender"),
    price: Number(value("price")),
    description: value("description")
  };
  if (value("imageUrl")) product.imageUrl = value("imageUrl");
  return product;
}

async function removeProduct(product) {
  if (!confirm('Delete "' + product.name + '"? This cannot be undone.')) return;
  message.hidden = true;
  try {
    await callAction("deleteProduct", { productId: product.productId }, true);
    if (editingId === product.productId) resetForm();
    showMessage("Product deleted.", "success");
    await loadProducts();
  } catch (err) {
    showMessage(err.message, "error");
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.hidden = true;
  if (!form.checkValidity()) {
    return showMessage("Please fill in all required fields correctly.", "error");
  }

  const product = readForm();
  saveBtn.disabled = true;
  try {
    if (!editingId && products.some((p) => p.productId === product.productId)) {
      throw new Error("A product with this ID already exists. Use Edit to update it.");
    }
    await callAction("ingestProducts", { products: [product] }, true);
    showMessage(editingId ? "Product updated." : "Product added.", "success");
    resetForm();
    await loadProducts();
  } catch (err) {
    showMessage(err.message, "error");
  } finally {
    saveBtn.disabled = false;
  }
});

cancelBtn.addEventListener("click", resetForm);
document.getElementById("logoutBtn").addEventListener("click", logout);

async function init() {
  if (!getToken()) return logout();

  let session;
  try {
    session = await callAction("validateToken", {}, true);
  } catch (err) {
    return logout();
  }

  if (session.role !== "admin") {
    window.location.href = "plp.html";
    return;
  }

  const user = getUser() || {};
  document.getElementById("userLabel").textContent = user.name || user.email || "";
  document.body.hidden = false;
  try {
    await loadProducts();
  } catch (err) {
    showMessage(err.message, "error");
  }
}

init();
