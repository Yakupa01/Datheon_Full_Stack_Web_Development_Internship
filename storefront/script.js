const API_URL = "https://fakestoreapi.com/products";
const STORAGE_KEY = "curated-cart-v1";
const TAX_RATE = 0.08;
const SHIPPING_CENTS = 500;
const MAX_QUANTITY = 99;
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const productGrid = document.querySelector("#product-grid");
const storeStatus = document.querySelector("#store-status");
const cartStatus = document.querySelector("#cart-status");
const checkoutStatus = document.querySelector("#checkout-status");
const cartDialog = document.querySelector("#cart-dialog");
const checkoutDialog = document.querySelector("#checkout-dialog");
const confirmationDialog = document.querySelector("#confirmation-dialog");
const searchInput = document.querySelector("#product-search");
const filters = document.querySelectorAll(".filter");
let products = [];
let cart = [];
let category = "all";
let cartAvailable = false;

function isValidCartItem(item) {
  return item && Number.isInteger(item.id) && typeof item.title === "string" && item.title.length > 0 &&
    typeof item.image === "string" && Number.isInteger(item.priceCents) && item.priceCents >= 0 &&
    Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= MAX_QUANTITY;
}

function loadCart() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const parsed = saved === null ? [] : JSON.parse(saved);
    if (!Array.isArray(parsed) || !parsed.every(isValidCartItem) ||
        new Set(parsed.map((item) => item.id)).size !== parsed.length) {
      throw new Error("Invalid cart data");
    }
    cart = parsed;
    cartAvailable = true;
  } catch (error) {
    cartAvailable = false;
    const message = "Could not load your saved bag. Your data has not been changed. Check your browser storage settings or saved data.";
    storeStatus.textContent = message;
    cartStatus.textContent = message;
  }
}

function saveCart(nextCart) {
  if (!cartAvailable) return false;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextCart));
    cart = nextCart;
    cartStatus.textContent = "";
    checkoutStatus.textContent = "";
    return true;
  } catch (error) {
    const message = "Could not save your bag. Check browser storage settings or available space and try again.";
    storeStatus.textContent = message;
    cartStatus.textContent = message;
    checkoutStatus.textContent = message;
    return false;
  }
}

function formatPrice(cents) {
  return currency.format(cents / 100);
}

function getTotals() {
  const subtotal = cart.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);
  const tax = Math.round(subtotal * TAX_RATE);
  const shipping = cart.length ? SHIPPING_CENTS : 0;
  return { subtotal, tax, shipping, total: subtotal + tax + shipping };
}

function cartControl(text, label, action, disabled = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "quantity-button";
  button.textContent = text;
  button.setAttribute("aria-label", label);
  button.disabled = disabled || !cartAvailable;
  button.addEventListener("click", action);
  return button;
}

function changeQuantity(id, amount) {
  const item = cart.find((entry) => entry.id === id);
  const next = cart.map((item) => item.id === id ? { ...item, quantity: item.quantity + amount } : item)
    .filter((item) => item.quantity > 0);
  if (saveCart(next)) {
    renderCart();
    const label = `${amount > 0 ? "Increase" : "Decrease"} quantity of ${item.title}`;
    const control = Array.from(document.querySelectorAll("#cart-items button"))
      .find((button) => button.getAttribute("aria-label") === label && !button.disabled);
    (control || document.querySelector("#close-cart")).focus();
  }
}

function renderCart() {
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  document.querySelector("#cart-count").textContent = count;
  document.querySelector("#open-cart").setAttribute("aria-label", `Open shopping bag, ${count} ${count === 1 ? "item" : "items"}`);
  const container = document.querySelector("#cart-items");
  container.replaceChildren();
  document.querySelector("#empty-cart").hidden = cart.length > 0 || !cartAvailable;
  cart.forEach((item) => {
    const row = document.createElement("article");
    row.className = "cart-item";
    const image = document.createElement("img");
    image.src = item.image;
    image.alt = "";
    const details = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = item.title;
    const price = document.createElement("p");
    price.className = "cart-item-price";
    price.textContent = `${formatPrice(item.priceCents)} each`;
    const controls = document.createElement("div");
    controls.className = "cart-item-controls";
    const quantity = document.createElement("span");
    quantity.className = "quantity-value";
    quantity.textContent = item.quantity;
    quantity.setAttribute("aria-label", `Quantity: ${item.quantity}`);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove ${item.title}`);
    remove.disabled = !cartAvailable;
    remove.addEventListener("click", () => {
      if (saveCart(cart.filter((entry) => entry.id !== item.id))) {
        renderCart();
        document.querySelector("#close-cart").focus();
      }
    });
    controls.append(
      cartControl("−", `Decrease quantity of ${item.title}`, () => changeQuantity(item.id, -1)),
      quantity,
      cartControl("+", `Increase quantity of ${item.title}`, () => changeQuantity(item.id, 1), item.quantity >= MAX_QUANTITY),
      remove
    );
    details.append(title, price, controls);
    row.append(image, details);
    container.append(row);
  });
  const totals = getTotals();
  for (const [name, value] of Object.entries(totals)) {
    document.querySelector(`#${name}`).textContent = formatPrice(value);
  }
  document.querySelector("#checkout").disabled = !cart.length || !cartAvailable;
}

function addToCart(product) {
  const existing = cart.find((item) => item.id === product.id);
  if (existing && existing.quantity >= MAX_QUANTITY) {
    storeStatus.textContent = `The maximum quantity for an item is ${MAX_QUANTITY}.`;
    return;
  }
  const next = existing
    ? cart.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item)
    : [...cart, { id: product.id, title: product.title, image: product.image, priceCents: Math.round(product.price * 100), quantity: 1 }];
  if (saveCart(next)) {
    storeStatus.textContent = `Added ${product.title} to your bag.`;
    renderCart();
  }
}

function renderProducts() {
  const query = searchInput.value.trim().toLowerCase();
  const visible = products.filter((product) => {
    const matchesCategory = category === "all" ||
      (category === "clothing" ? product.category.includes("clothing") : product.category === category);
    return matchesCategory && `${product.title} ${product.category}`.toLowerCase().includes(query);
  });
  document.querySelector("#product-count").textContent = `${visible.length} ${visible.length === 1 ? "product" : "products"}`;
  document.querySelector("#empty-results").hidden = visible.length > 0 || products.length === 0;
  productGrid.replaceChildren();
  visible.forEach((product) => {
    const card = document.createElement("article");
    card.className = "product-card";
    const imageWrapper = document.createElement("div");
    imageWrapper.className = "product-image";
    const image = document.createElement("img");
    image.src = product.image;
    image.alt = product.title;
    image.loading = "lazy";
    const badge = document.createElement("span");
    badge.className = "product-badge";
    badge.textContent = product.category;
    imageWrapper.append(image, badge);
    const categoryLabel = document.createElement("p");
    categoryLabel.className = "product-category";
    categoryLabel.textContent = product.category;
    const title = document.createElement("h3");
    title.textContent = product.title;
    const rating = document.createElement("p");
    rating.className = "product-rating";
    const star = document.createElement("span");
    star.setAttribute("aria-hidden", "true");
    star.textContent = "★ ";
    rating.append(star, document.createTextNode(`${product.rating.rate} out of 5 (${product.rating.count} reviews)`));
    const bottom = document.createElement("div");
    bottom.className = "product-bottom";
    const price = document.createElement("strong");
    price.textContent = formatPrice(Math.round(product.price * 100));
    const add = document.createElement("button");
    add.type = "button";
    add.className = "add-button";
    add.textContent = "Add to bag +";
    add.setAttribute("aria-label", `Add ${product.title} to bag`);
    add.disabled = !cartAvailable;
    add.addEventListener("click", () => addToCart(product));
    bottom.append(price, add);
    card.append(imageWrapper, categoryLabel, title, rating, bottom);
    productGrid.append(card);
  });
}

async function loadProducts() {
  if (cartAvailable) storeStatus.textContent = "Loading products...";
  try {
    const response = await fetch(API_URL);
    if (!response.ok) throw new Error(`Catalog service returned HTTP ${response.status}.`);
    const data = await response.json();
    if (!Array.isArray(data) || !data.length || !data.every((item) =>
      Number.isInteger(item.id) && typeof item.title === "string" && item.title.length > 0 &&
      Number.isFinite(item.price) && item.price >= 0 && typeof item.image === "string" &&
      typeof item.category === "string" && item.rating && Number.isFinite(item.rating.rate) &&
      Number.isFinite(item.rating.count))) {
      throw new Error("The catalog service returned incomplete product data.");
    }
    products = data;
    if (cartAvailable) storeStatus.textContent = "";
    renderProducts();
  } catch (error) {
    const message = `Unable to load products. ${error.message} Check your connection and reload the page.`;
    storeStatus.textContent = cartAvailable ? message : `${storeStatus.textContent} ${message}`;
  }
}

searchInput.addEventListener("input", renderProducts);
filters.forEach((filter) => filter.addEventListener("click", () => {
  category = filter.dataset.category;
  filters.forEach((button) => {
    const selected = button === filter;
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  renderProducts();
}));

document.querySelector("#open-cart").addEventListener("click", () => cartDialog.showModal());
document.querySelector("#close-cart").addEventListener("click", () => cartDialog.close());
document.querySelector("#checkout").addEventListener("click", () => {
  document.querySelector("#checkout-total").textContent = formatPrice(getTotals().total);
  checkoutStatus.textContent = "";
  cartDialog.close();
  checkoutDialog.showModal();
});
document.querySelector("#close-checkout").addEventListener("click", () => {
  checkoutDialog.close();
  cartDialog.showModal();
});
document.querySelector("#confirm-order").addEventListener("click", () => {
  if (saveCart([])) {
    renderCart();
    renderProducts();
    storeStatus.textContent = "";
    checkoutDialog.close();
    confirmationDialog.showModal();
  }
});
document.querySelector("#close-confirmation").addEventListener("click", () => confirmationDialog.close());

loadCart();
renderCart();
loadProducts();
