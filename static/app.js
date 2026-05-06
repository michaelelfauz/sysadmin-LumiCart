const productGrid = document.getElementById("productGrid");
const productTable = document.getElementById("productTable");
const cartGrid = document.getElementById("cartGrid");
const cartTotal = document.getElementById("cartTotal");
const checkoutNote = document.getElementById("checkoutNote");
const year = document.getElementById("year");
const form = document.getElementById("productForm");
const formTitle = document.getElementById("formTitle");
const resetForm = document.getElementById("resetForm");
const imageSelect = document.getElementById("imageSelect");
const checkoutBtn = document.getElementById("checkoutBtn");
const clearCartBtn = document.getElementById("clearCart");

const scrollKatalog = document.getElementById("scrollKatalog");
const scrollKelola = document.getElementById("scrollKelola");

const imageOptions = [
  { label: "Backpack Neon", value: "/static/img/produk-backpack.svg" },
  { label: "Botol Energi", value: "/static/img/produk-botol.svg" },
  { label: "Notebook Holo", value: "/static/img/produk-notebook.svg" },
  { label: "Organizer Grid", value: "/static/img/produk-organizer.svg" },
];

let editingId = null;

const formatRupiah = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value || 0);

const fetchJson = async (url, options = {}) => {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || "Terjadi kesalahan");
  }
  return response.json();
};

const fetchBlob = async (url, options = {}) => {
  const response = await fetch(url, options);
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || "Terjadi kesalahan");
  }
  return response.blob();
};

const renderProducts = (products) => {
  if (!productGrid) return;
  productGrid.innerHTML = "";

  products.forEach((product) => {
    const card = document.createElement("div");
    card.className = "product-card";
    card.setAttribute("data-reveal", "");
    card.innerHTML = `
      <img src="${product.image}" alt="${product.name}" />
      <h3>${product.name}</h3>
      <p>${product.description}</p>
      <div class="price">${formatRupiah(product.price)}</div>
      <button class="primary" data-add="${product.id}">Tambah ke keranjang</button>
    `;
    productGrid.appendChild(card);
  });

  revealElements();
};

const renderProductTable = (products) => {
  if (!productTable) return;
  productTable.innerHTML = "";

  products.forEach((product) => {
    const row = document.createElement("div");
    row.className = "table-row";
    row.innerHTML = `
      <span>${product.name}</span>
      <button class="ghost" data-edit="${product.id}">Edit</button>
      <button class="secondary" data-delete="${product.id}">Hapus</button>
    `;
    productTable.appendChild(row);
  });
};

const renderCart = (items) => {
  if (!cartGrid) return;
  cartGrid.innerHTML = "";

  if (items.length === 0) {
    cartGrid.innerHTML = "<p>Keranjang masih kosong.</p>";
  }

  let total = 0;
  items.forEach((item) => {
    total += item.qty * item.price;
    const row = document.createElement("div");
    row.className = "cart-item";
    row.innerHTML = `
      <img src="${item.image}" alt="${item.name}" />
      <div>
        <h4>${item.name}</h4>
        <p>${formatRupiah(item.price)}</p>
      </div>
      <div class="qty-controls">
        <button class="ghost" data-decrease="${item.product_id}">-</button>
        <span>${item.qty}</span>
        <button class="ghost" data-increase="${item.product_id}">+</button>
        <button class="secondary" data-remove="${item.product_id}">Hapus</button>
      </div>
    `;
    cartGrid.appendChild(row);
  });

  if (cartTotal) {
    cartTotal.textContent = formatRupiah(total);
  }
};

const refreshAll = async () => {
  const products = await fetchJson("/api/products");
  renderProducts(products);
  renderProductTable(products);
  const cart = await fetchJson("/api/cart");
  renderCart(cart);
};

const resetFormState = () => {
  editingId = null;
  formTitle.textContent = "Tambah Produk";
  form.reset();
  imageSelect.value = imageOptions[0].value;
};

const populateImageOptions = () => {
  imageOptions.forEach((option) => {
    const item = document.createElement("option");
    item.value = option.value;
    item.textContent = option.label;
    imageSelect.appendChild(item);
  });
};

const revealElements = () => {
  const elements = document.querySelectorAll("[data-reveal]");
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
        }
      });
    },
    { threshold: 0.15 }
  );

  elements.forEach((el) => observer.observe(el));
};

if (year) {
  year.textContent = String(new Date().getFullYear());
}

if (scrollKatalog) {
  scrollKatalog.addEventListener("click", () => {
    document.getElementById("katalog").scrollIntoView({ behavior: "smooth" });
  });
}

if (scrollKelola) {
  scrollKelola.addEventListener("click", () => {
    document.getElementById("kelola").scrollIntoView({ behavior: "smooth" });
  });
}

if (form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const payload = Object.fromEntries(formData.entries());
    payload.price = Number(payload.price);

    if (editingId) {
      await fetchJson(`/api/products/${editingId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    } else {
      await fetchJson("/api/products", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    }

    resetFormState();
    await refreshAll();
  });
}

if (resetForm) {
  resetForm.addEventListener("click", resetFormState);
}

if (productGrid) {
  productGrid.addEventListener("click", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const addId = target.getAttribute("data-add");
    if (addId) {
      await fetchJson("/api/cart", {
        method: "POST",
        body: JSON.stringify({ product_id: Number(addId), qty: 1 }),
      });
      const cart = await fetchJson("/api/cart");
      renderCart(cart);
    }
  });
}

if (productTable) {
  productTable.addEventListener("click", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const editId = target.getAttribute("data-edit");
    const deleteId = target.getAttribute("data-delete");
    if (editId) {
      const products = await fetchJson("/api/products");
      const product = products.find((item) => item.id === Number(editId));
      if (product) {
        editingId = product.id;
        formTitle.textContent = "Edit Produk";
        form.name.value = product.name;
        form.price.value = product.price;
        form.description.value = product.description;
        form.image.value = product.image;
      }
    }

    if (deleteId) {
      await fetchJson(`/api/products/${deleteId}`, { method: "DELETE" });
      await refreshAll();
    }
  });
}

if (cartGrid) {
  cartGrid.addEventListener("click", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const increaseId = target.getAttribute("data-increase");
    const decreaseId = target.getAttribute("data-decrease");
    const removeId = target.getAttribute("data-remove");

    if (increaseId) {
      const cart = await fetchJson("/api/cart");
      const item = cart.find((c) => c.product_id === Number(increaseId));
      if (item) {
        await fetchJson(`/api/cart/${increaseId}`, {
          method: "PUT",
          body: JSON.stringify({ qty: item.qty + 1 }),
        });
        renderCart(await fetchJson("/api/cart"));
      }
    }

    if (decreaseId) {
      const cart = await fetchJson("/api/cart");
      const item = cart.find((c) => c.product_id === Number(decreaseId));
      if (item) {
        const nextQty = Math.max(1, item.qty - 1);
        await fetchJson(`/api/cart/${decreaseId}`, {
          method: "PUT",
          body: JSON.stringify({ qty: nextQty }),
        });
        renderCart(await fetchJson("/api/cart"));
      }
    }

    if (removeId) {
      await fetchJson(`/api/cart/${removeId}`, { method: "DELETE" });
      renderCart(await fetchJson("/api/cart"));
    }
  });
}

if (checkoutBtn) {
  checkoutBtn.addEventListener("click", async () => {
    if (checkoutNote) checkoutNote.textContent = "";
    try {
      const blob = await fetchBlob("/api/checkout", { method: "POST" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "invoice-lumicart.pdf";
      link.click();
      window.URL.revokeObjectURL(url);
      await refreshAll();
      if (checkoutNote) {
        checkoutNote.textContent = "Invoice berhasil diunduh.";
      }
    } catch (error) {
      if (checkoutNote) {
        checkoutNote.textContent = error.message || "Gagal checkout.";
      }
    }
  });
}

if (clearCartBtn) {
  clearCartBtn.addEventListener("click", async () => {
    await fetchJson("/api/cart/clear", { method: "POST" });
    await refreshAll();
  });
}

populateImageOptions();
resetFormState();
refreshAll();
revealElements();
