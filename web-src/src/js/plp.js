import config from "../config.json";
import { getToken, isAdmin, logout } from "./auth.js";

const PAGE_SIZE = 8;

const els = {
  search: document.getElementById("search"),
  category: document.getElementById("category"),
  brand: document.getElementById("brand"),
  gender: document.getElementById("gender"),
  minPrice: document.getElementById("minPrice"),
  maxPrice: document.getElementById("maxPrice"),
  sort: document.getElementById("sort"),
  reset: document.getElementById("resetBtn"),
  summary: document.getElementById("summary"),
  error: document.getElementById("error"),
  grid: document.getElementById("grid"),
  pagination: document.getElementById("pagination")
};

const priceFormat = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
let page = 1;
let facetsLoaded = false;
let debounceTimer;
let requestId = 0;

async function callAction(name, body) {
  const actionUrl = config[name] || config[`appBuilder/${name}`];
  if (!actionUrl) {
    throw new Error(`Action URL not found for ${name}`);
  }

  const res = await fetch(actionUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {})
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Request failed (" + res.status + ")");
  }
  return data;
}

function currentFilters() {
  return {
    search: els.search.value.trim(),
    category: els.category.value,
    brand: els.brand.value,
    gender: els.gender.value,
    minPrice: els.minPrice.value,
    maxPrice: els.maxPrice.value,
    sort: els.sort.value,
    page
  };
}

function syncUrl() {
  const query = new URLSearchParams();
  Object.entries(currentFilters()).forEach(([key, value]) => {
    if (value !== "" && !(key === "page" && value === 1) && !(key === "sort" && value === "name-asc")) {
      query.set(key, value);
    }
  });
  const qs = query.toString();
  history.replaceState(null, "", qs ? "?" + qs : location.pathname);
}

function restoreFromUrl() {
  const query = new URLSearchParams(location.search);
  ["search", "minPrice", "maxPrice", "sort"].forEach((key) => {
    if (query.has(key)) els[key].value = query.get(key);
  });
  page = Math.max(1, parseInt(query.get("page"), 10) || 1);
  return { category: query.get("category") || "", brand: query.get("brand") || "", gender: query.get("gender") || "" };
}

function fillSelect(select, values, selected) {
  values.forEach((value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value.charAt(0).toUpperCase() + value.slice(1);
    select.appendChild(option);
  });
  select.value = selected;
}

function createCard(product) {
  const card = document.createElement("article");
  card.className = "card";

  const thumb = document.createElement("div");
  thumb.className = "thumb";
  if (product.imageUrl) {
    const img = document.createElement("img");
    img.src = product.imageUrl;
    img.alt = product.name;
    img.loading = "lazy";
    img.addEventListener("error", () => { thumb.textContent = "No image"; });
    thumb.appendChild(img);
  } else {
    thumb.textContent = "No image";
  }

  const body = document.createElement("div");
  body.className = "body";

  const brand = document.createElement("p");
  brand.className = "brand";
  brand.textContent = product.brand;

  const title = document.createElement("h2");
  const link = document.createElement("a");
  link.href = "pdp.html?productId=" + encodeURIComponent(product.productId);
  link.textContent = product.name;
  title.appendChild(link);

  const price = document.createElement("p");
  price.className = "price";
  price.textContent = priceFormat.format(product.price);

  body.append(brand, title, price);
  card.append(thumb, body);
  return card;
}

function pageButton(label, target, { disabled = false, current = false } = {}) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.disabled = disabled;
  if (current) {
    button.className = "current";
    button.setAttribute("aria-current", "page");
  }
  button.addEventListener("click", () => {
    page = target;
    load();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  return button;
}

function renderPagination(current, totalPages) {
  els.pagination.replaceChildren();
  if (totalPages <= 1) return;

  els.pagination.appendChild(pageButton("Prev", current - 1, { disabled: current === 1 }));
  const first = Math.max(1, Math.min(current - 2, totalPages - 4));
  const last = Math.min(totalPages, first + 4);
  for (let p = first; p <= last; p++) {
    els.pagination.appendChild(pageButton(String(p), p, { current: p === current }));
  }
  els.pagination.appendChild(pageButton("Next", current + 1, { disabled: current === totalPages }));
}

async function load(initialFacets) {
  const id = ++requestId;
  els.error.hidden = true;
  syncUrl();

  try {
    const data = await callAction("listProducts", { ...currentFilters(), pageSize: PAGE_SIZE });
    if (id !== requestId) return;

    if (!facetsLoaded) {
      facetsLoaded = true;
      fillSelect(els.category, data.filters.categories, initialFacets.category);
      fillSelect(els.brand, data.filters.brands, initialFacets.brand);
      fillSelect(els.gender, data.filters.genders, initialFacets.gender);
      if (els.category.value !== initialFacets.category || els.brand.value !== initialFacets.brand || els.gender.value !== initialFacets.gender) {
        return load(initialFacets);
      }
    }

    page = data.page;
    els.grid.replaceChildren();
    if (data.products.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "No products match your search.";
      els.grid.appendChild(empty);
    } else {
      data.products.forEach((product) => els.grid.appendChild(createCard(product)));
    }

    els.summary.textContent = data.total + (data.total === 1 ? " product" : " products") + " found";
    renderPagination(data.page, data.totalPages);
  } catch (err) {
    if (id !== requestId) return;
    els.grid.replaceChildren();
    els.pagination.replaceChildren();
    els.summary.textContent = "";
    els.error.textContent = err.message;
    els.error.hidden = false;
  }
}

function onFilterChange() {
  page = 1;
  load();
}

const loggedIn = Boolean(getToken());
document.getElementById("manageLink").hidden = !isAdmin();
document.getElementById("loginLink").hidden = loggedIn;
document.getElementById("logoutBtn").hidden = !loggedIn;
document.getElementById("logoutBtn").addEventListener("click", logout);

const initialFacets = restoreFromUrl();

els.search.addEventListener("input", () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(onFilterChange, 300);
});
["category", "brand", "gender", "sort"].forEach((key) => els[key].addEventListener("change", onFilterChange));
["minPrice", "maxPrice"].forEach((key) => els[key].addEventListener("change", onFilterChange));
els.reset.addEventListener("click", () => {
  document.getElementById("filters").reset();
  els.sort.value = "name-asc";
  onFilterChange();
});

window.addEventListener("products-changed", () => load());

load(initialFacets);
