import config from "../config.json";


const status = document.getElementById("status");
const article = document.getElementById("product");
const priceFormat = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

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

function showError(text) {
  status.textContent = text;
  status.className = "error";
  status.hidden = false;
}

function render(product) {
  document.title = product.name;
  document.getElementById("brand").textContent = product.brand;
  document.getElementById("name").textContent = product.name;
  document.getElementById("price").textContent = priceFormat.format(product.price);
  document.getElementById("productId").textContent = product.productId;
  document.getElementById("category").textContent = product.category;
  document.getElementById("gender").textContent = product.gender.charAt(0).toUpperCase() + product.gender.slice(1);
  document.getElementById("description").textContent = product.description;

  const box = document.getElementById("imageBox");
  const img = document.getElementById("image");
  if (product.imageUrl) {
    img.src = product.imageUrl;
    img.alt = product.name;
    img.addEventListener("error", () => { box.textContent = "No image"; });
  } else {
    box.textContent = "No image";
  }

  status.hidden = true;
  article.hidden = false;
}

async function init() {
  const productId = new URLSearchParams(location.search).get("productId");
  if (!productId) {
    return showError("No product selected.");
  }

  const back = new URLSearchParams(document.referrer.split("?")[1] || "");
  if (document.referrer.includes("plp.html") && back.toString()) {
    document.getElementById("backLink").href = "plp.html?" + back.toString();
  }

  try {
    const { product } = await callAction("getProduct", { productId });
    render(product);
  } catch (err) {
    showError(err.message);
  }
}

init();
