const SUPABASE_URL = "https://bjcvebffuayrslsgntoq.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_5Qpjyf0cWmvxjTnhSRv7KQ_xD7udg0Z";

const supabaseClient = supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);


/* =========================================================
   PRODUCTS
========================================================= */

let products = [];
let rmWishlistIds = JSON.parse(localStorage.getItem("rmWishlist") || "[]");
/* =========================
   LOAD PRODUCTS FROM SUPABASE
========================= */
async function loadProductsFromSupabase() {
  try {
    const { data, error } = await supabaseClient
      .from("products")
      .select("*")
      .eq("active", true)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Supabase products error:", error);
      products = [];
      categories.splice(0, categories.length, "All Products");
      renderCategories();
      renderProducts();
      saveCart();
      return;
    }

    if (!Array.isArray(data) || data.length === 0) {
      products = [];
      categories.splice(0, categories.length, "All Products");
      cart = [];
      localStorage.setItem("cart", "[]");
      renderCategories();
      renderProducts();
      saveCart();
      return;
    }

    const databaseProducts = data.map(product => {

      const price = Number(product.price || 0);
      const oldPrice = Number(product.old_price || 0);

      const discount =
        oldPrice > price
          ? Math.round(((oldPrice - price) / oldPrice) * 100)
          : 0;

      const galleryCandidates = [];
      const addGalleryValue = value => {
        if (!value) return;
        if (Array.isArray(value)) {
          value.forEach(addGalleryValue);
          return;
        }
        if (typeof value === "string") {
          const trimmed = value.trim();
          if (!trimmed) return;
          if ((trimmed.startsWith("[") && trimmed.endsWith("]")) ||
              (trimmed.startsWith("{") && trimmed.endsWith("}"))) {
            try { addGalleryValue(JSON.parse(trimmed)); return; } catch (_) {}
          }
          galleryCandidates.push(trimmed);
          return;
        }
        if (typeof value === "object") {
          ["url", "image_url", "src"].forEach(key => addGalleryValue(value[key]));
        }
      };
      addGalleryValue(product.image_url);
      addGalleryValue(product.images);
      addGalleryValue(product.image_urls);
      addGalleryValue(product.gallery);
      ["image_url_2","image_url_3","image_url_4","image_url_5"].forEach(key => addGalleryValue(product[key]));
      const gallery = [...new Set(galleryCandidates)].filter(url => /^https?:\/\//i.test(url));
      const image = gallery.length
        ? `<img src="${gallery[0]}" alt="${String(product.name || "Product").replace(/"/g, "&quot;")}" loading="lazy">`
        : "🛍️";

      return {
        id: -Number(product.id),
        name: product.name || "Product",
        cat: (function(value){
          const raw = String(value || "").trim();
          const key = raw.toLowerCase().replace(/[\s_-]+/g, "");
          if (["watch","watches","wristwatch","wristwatches","ঘড়ি","ঘড়ি","ঘড়ী","ঘড়ী"].includes(key)) return "Watches";
          if (["wallet","wallets","ওয়ালেট","ওয়ালেট"].includes(key)) return "Wallets";
          if (["belt","belts","বেল্ট"].includes(key)) return "Belts";
          if (["bag","bags","ব্যাগ"].includes(key)) return "Bags";
          if (["fashionaccessory","fashionaccessories","accessory","accessories"].includes(key)) return "Fashion Accessories";
          if (["electronics","electronic"].includes(key)) return "Electronics";
          if (["homeliving","homeandliving","home"].includes(key)) return "Home & Living";
          if ((!raw || key === "other") && /watch|wristwatch|ঘড়ি|ঘড়ি|ঘড়ী|ঘড়ী/i.test([product.name, product.description].join(" "))) return "Watches";
          return raw || "Other";
        })(product.category),
        price: price,
        old: oldPrice,
        discount: discount,
        icon: image,
        images: gallery,
        rating: "",
        description: product.description || "",
        specifications: product.specifications || "",
        stock: Number(product.stock || 0)
      };
    });

    /* Remove old database products before adding fresh data */
    products = products.filter(
      product => !String(product.id).startsWith("-")
    );

    products.push(...databaseProducts);

    /* Keep only active database products in the cart.
       Convert IDs from the old duplicate loader to one canonical ID.
       For duplicate legacy representations of the same product, keep one quantity. */
    const validIds = new Set(databaseProducts.map(product => String(product.id)));
    const reconciledCart = new Map();

    cart.forEach(item => {
      let itemId = item.id;
      if (typeof itemId === "string" && itemId.startsWith("supabase-")) {
        itemId = -Number(itemId.slice("supabase-".length));
      }

      const canonicalId = String(itemId);
      if (!validIds.has(canonicalId)) return;

      const qty = Math.max(1, Number(item.qty) || 1);
      const previous = reconciledCart.get(canonicalId);
      reconciledCart.set(canonicalId, {
        id: Number(itemId),
        qty: previous ? Math.max(previous.qty, qty) : qty
      });
    });

    cart = Array.from(reconciledCart.values());
    localStorage.setItem("cart", JSON.stringify(cart));
    saveCart();

    /* Add new categories automatically */
    categories.splice(0, categories.length, "All Products");
    databaseProducts.forEach(product => {
      if (product.cat && !categories.includes(product.cat)) {
        categories.push(product.cat);
      }
    });

    renderCategories();
    renderProducts();
    rmRenderHeroSlides();
    rmLoadAllProductRatings();

  } catch (error) {
    console.error("Product loading error:", error);
  }
}

/* =========================================================
   CATEGORIES
========================================================= */

const categories = [
  "All Products"
];


/* =========================================================
   CART
========================================================= */

let cart = JSON.parse(localStorage.getItem("cart") || "[]");

let selectedCat = "All Products";

let currentCheckoutItems = [];

let locationData = [];


/* =========================================================
   MONEY
========================================================= */

const money = n =>
  "৳" + Number(n).toLocaleString("en-BD");


/* =========================================================
   BANGLADESH DISTRICTS - ENGLISH
========================================================= */

const districtList = [
  "Bagerhat",
  "Bandarban",
  "Barguna",
  "Barishal",
  "Bhola",
  "Bogura",
  "Brahmanbaria",
  "Chandpur",
  "Chattogram",
  "Chuadanga",
  "Cox's Bazar",
  "Cumilla",
  "Dhaka",
  "Dinajpur",
  "Faridpur",
  "Feni",
  "Gaibandha",
  "Gazipur",
  "Gopalganj",
  "Habiganj",
  "Jamalpur",
  "Jashore",
  "Jhalokati",
  "Jhenaidah",
  "Joypurhat",
  "Khagrachhari",
  "Khulna",
  "Kishoreganj",
  "Kurigram",
  "Kushtia",
  "Lakshmipur",
  "Lalmonirhat",
  "Madaripur",
  "Magura",
  "Manikganj",
  "Meherpur",
  "Moulvibazar",
  "Munshiganj",
  "Mymensingh",
  "Naogaon",
  "Narail",
  "Narayanganj",
  "Narsingdi",
  "Natore",
  "Netrokona",
  "Nilphamari",
  "Noakhali",
  "Pabna",
  "Panchagarh",
  "Patuakhali",
  "Pirojpur",
  "Rajbari",
  "Rajshahi",
  "Rangamati",
  "Rangpur",
  "Satkhira",
  "Shariatpur",
  "Sherpur",
  "Sirajganj",
  "Sunamganj",
  "Sylhet",
  "Tangail",
  "Thakurgaon"
];


/* =========================================================
   DHAKA POLICE STATIONS
========================================================= */

const dhakaThanas = [
  "Adabor",
  "Airport",
  "Badda",
  "Banani",
  "Bangshal",
  "Bhashantek",
  "Cantonment",
  "Chackbazar",
  "Darussalam",
  "Daskhinkhan",
  "Demra",
  "Dhanmondi",
  "Gandaria",
  "Gulshan",
  "Hazaribag",
  "Jatrabari",
  "Kadamtoli",
  "Kafrul",
  "Kalabagan",
  "Kamrangirchar",
  "Khilgaon",
  "Khilkhet",
  "Kotwali",
  "Lalbag",
  "Mirpur Model",
  "Mohammadpur",
  "Motijheel",
  "Mugda",
  "New Market",
  "Pallabi",
  "Paltan Model",
  "Ramna Model",
  "Rampura",
  "Rupnagar",
  "Sabujbag",
  "Shah Ali",
  "Shahbag",
  "Sherebanglanagar",
  "Shyampur",
  "Sutrapur",
  "Shahjahanpur",
  "Tejgaon",
  "Tejgaon I/A",
  "Turag",
  "Uttara Model",
  "Uttarkhan",
  "Uttara West",
  "Vatara",
  "Wari"
];


/* =========================================================
   LOCATION DATA
========================================================= */

const LOCATION_DATA_URL =
  "https://iqbalhasandev.github.io/bangladesh-geo-json/bangladesh-geo.json";


/* =========================================================
   NORMALIZE TEXT
========================================================= */

function normalizeText(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}


/* =========================================================
   FIND DISTRICT
========================================================= */

function findDistrict(input) {
  const value = normalizeText(input);

  if (!value) return null;

  return districtList.find(
    d => normalizeText(d) === value
  ) || null;
}


/* =========================================================
   DELIVERY CHARGE
   Dhaka = 80
   Other districts = 120
========================================================= */

function getDeliveryCharge(district) {
  const rawDistrict = String(district || "").trim();
  if (!rawDistrict) return 80;

  const validDistrict = findDistrict(rawDistrict);
  if (!validDistrict) return 0;

  return normalizeText(validDistrict) === "dhaka" ? 80 : 120;
}


/* =========================================================
   LOAD LOCATION DATA
========================================================= */

async function loadLocationData() {
  try {
    const response = await fetch(
      LOCATION_DATA_URL,
      {
        cache: "no-store"
      }
    );

    if (!response.ok) {
      throw new Error("Location data could not be loaded.");
    }

    locationData = await response.json();

  } catch (error) {
    console.error(
      "Location data loading error:",
      error
    );

    locationData = [];
  }

  updateDistrictList();
}


/* =========================================================
   UPDATE DISTRICT DATALIST
========================================================= */

function updateDistrictList() {
  const list =
    document.querySelector("#districtList");

  if (!list) return;

  list.innerHTML =
    districtList.map(d => `
      <option value="${d}"></option>
    `).join("");
}


/* =========================================================
   GET THANA / UPAZILA
========================================================= */

function getThanaListForDistrict(district) {

  if (!district) {
    return [];
  }

  /* Dhaka = DMP Police Stations */

  if (
    normalizeText(district) === "dhaka"
  ) {
    return [...dhakaThanas];
  }


  /* Other districts = Upazilas */

  if (!Array.isArray(locationData)) {
    return [];
  }


  for (const division of locationData) {

    if (
      !division ||
      !Array.isArray(division.districts)
    ) {
      continue;
    }


    const foundDistrict =
      division.districts.find(d => {

        const name =
          normalizeText(d.name);

        const bn =
          normalizeText(d.bn_name);

        return (
          name === normalizeText(district) ||
          bn === normalizeText(district)
        );

      });


    if (
      foundDistrict &&
      Array.isArray(foundDistrict.upazilas)
    ) {

      return foundDistrict.upazilas
        .map(u =>
          typeof u === "string"
            ? u
            : u.name
        )
        .filter(Boolean);

    }

  }


  return [];
}


/* =========================================================
   UPDATE THANA DATALIST
========================================================= */

function updateThanaList() {

  const districtInput =
    document.querySelector("#customerDistrict");

  const thanaList =
    document.querySelector("#thanaList");

  const thanaInput =
    document.querySelector("#customerThana");

  if (
    !districtInput ||
    !thanaList
  ) {
    return;
  }


  const district =
    findDistrict(
      districtInput.value
    );


  const list =
    getThanaListForDistrict(
      district
    );


  thanaList.innerHTML =
    list.map(t => `
      <option value="${t}"></option>
    `).join("");


  if (
    thanaInput &&
    !district
  ) {
    thanaInput.value = "";
  }

}


/* =========================================================
   UPDATE DELIVERY CHARGE
========================================================= */

function updateDeliveryCharge() {

  const districtInput =
    document.querySelector("#customerDistrict");

  const deliveryChargeBox =
    document.querySelector("#deliveryCharge");

  const grandTotalBox =
    document.querySelector("#grandTotal");

  if (!districtInput) {
    return;
  }


  const productTotal =
    getCheckoutTotal(
      currentCheckoutItems
    );


  const deliveryCharge =
    getDeliveryCharge(
      districtInput.value
    );


  if (deliveryChargeBox) {
    deliveryChargeBox.textContent =
      money(deliveryCharge);
  }


  if (grandTotalBox) {
    grandTotalBox.textContent =
      money(
        productTotal +
        deliveryCharge
      );
  }

}


/* =========================================================
   PRODUCT RENDER
========================================================= */

/* =========================================================
   PUBLIC PRODUCT RATINGS — approved customer reviews only
========================================================= */
async function rmLoadAllProductRatings() {
  try {
    const { data, error } = await supabaseClient
      .from("reviews")
      .select("product_id,rating")
      .eq("approved", true);
    if (error) throw error;

    const grouped = new Map();
    (data || []).forEach(review => {
      const id = String(review.product_id);
      if (!grouped.has(id)) grouped.set(id, []);
      grouped.get(id).push(Number(review.rating) || 0);
    });

    document.querySelectorAll("[data-product-rating]").forEach(node => {
      const ratings = grouped.get(String(node.dataset.productRating)) || [];
      if (!ratings.length) {
        node.innerHTML = '<span class="rm-rating-empty">No reviews yet</span>';
        return;
      }
      const average = ratings.reduce((sum, value) => sum + value, 0) / ratings.length;
      const rounded = Math.round(average);
      node.innerHTML = '<span class="rm-card-stars" aria-label="' + average.toFixed(1) + ' out of 5 stars">' +
        '★'.repeat(rounded) + '☆'.repeat(5 - rounded) +
        '</span> <span class="rm-card-rating-text">' + average.toFixed(1) +
        ' (' + ratings.length + (ratings.length === 1 ? ' review)' : ' reviews)') + '</span>';
    });
  } catch (error) {
    console.error("Product rating summary error:", error);
  }
}

function rmRenderMiniProducts(containerId, list) {
  const grid = document.getElementById(containerId);
  if (!grid) return;
  grid.innerHTML = list.map(p => {
    const removeButton = containerId === "rmWishlistGrid"
      ? '<button type="button" class="buy" onclick="removeFromWishlist(' + p.id + ')">Remove</button>'
      : "";
    return '<article class="product"><div class="product-img" onclick="openProduct(' + p.id + ')">' + (p.icon || "🛍️") + '</div>' +
      '<div class="product-body"><h3>' + escapeProductText(p.name) + '</h3><div class="price"><b>' + money(p.price) + '</b></div>' +
      '<div class="product-actions"><button type="button" onclick="openProduct(' + p.id + ')">View Product</button>' + removeButton + '</div></div></article>';
  }).join("");
}
function rmRenderPersonalProducts() {
  const wishlist = products.filter(p => rmWishlistIds.includes(String(p.id)));
  const wishlistSection = document.getElementById("rmWishlistSection");
  if (wishlistSection) wishlistSection.hidden = !wishlist.length;
  const count = document.getElementById("rmWishlistCount");
  if (count) count.textContent = wishlist.length ? "(" + wishlist.length + ")" : "";
  rmRenderMiniProducts("rmWishlistGrid", wishlist);
}
function toggleWishlist(id) {
  const key = String(id);
  rmWishlistIds = rmWishlistIds.includes(key) ? rmWishlistIds.filter(x => x !== key) : [key, ...rmWishlistIds];
  localStorage.setItem("rmWishlist", JSON.stringify(rmWishlistIds));
  renderProducts(selectedCat === "All Products" ? products : products.filter(p => p.cat === selectedCat));
  rmRenderPersonalProducts();
}
function removeFromWishlist(id) { toggleWishlist(id); }
function renderProducts(list = products) {
  const grid = document.querySelector("#productGrid");
  if (!grid) return;
  grid.innerHTML = list.map(p => `
    <article class="product">
      <button type="button" class="rm-wishlist-toggle ${rmWishlistIds.includes(String(p.id)) ? "is-saved" : ""}" onclick="toggleWishlist(${p.id})" aria-label="${rmWishlistIds.includes(String(p.id)) ? "Remove from" : "Add to"} wishlist" aria-pressed="${rmWishlistIds.includes(String(p.id))}">${rmWishlistIds.includes(String(p.id)) ? "♥" : "♡"}</button>
      <div class="discount">${p.discount}% OFF</div>
      <div class="product-img" onclick="openProduct(${p.id})">${p.icon}</div>
      <div class="product-body">
        <h3>${escapeProductText(p.name)}</h3>
        <div class="stars rm-card-rating" data-product-rating="${Math.abs(Number(p.id))}">${p.rating || '<span class="rm-rating-empty">No reviews yet</span>'}</div>
        <div class="price"><b>${money(p.price)}</b><span class="old">${money(p.old)}</span></div>
        <div class="product-actions">
          <button onclick="addToCart(${p.id})">Add to Cart</button>
          <button class="buy" onclick="buyNow(${p.id})">Buy Now</button>
        </div>
      </div>
    </article>`).join("");
  rmRenderPersonalProducts();
}

/* =========================================================
   CATEGORY RENDER
========================================================= */

function renderCategories() {
  const grid = document.querySelector("#categoryGrid");
  const dropdown = document.querySelector("#categoryQuickLinks");
  const menuCategories = ["Watches", "Bags", "Wallets", "Belts", "Fashion Accessories", "Electronics", "Home & Living"];

  if (grid) grid.innerHTML = categories.map(c =>
    '<button type="button" class="category" onclick="filterCategory(\'' + c.replace(/'/g, "\\\'") + '\')"><b>' + c + '</b><span>' + (c === "All Products" ? "View the full collection →" : "Explore collection →") + '</span></button>'
  ).join("");

  if (dropdown) dropdown.innerHTML = menuCategories.map(c =>
    '<button type="button" class="nav-category-option" onclick="filterCategory(\'' + c.replace(/'/g, "\\\'") + '\')">' + c + '</button>'
  ).join("");
}


/* =========================================================
   FILTER CATEGORY
========================================================= */

function filterCategory(c) {

  selectedCat = c;
  if (searchInput) searchInput.value = "";
  const heading = document.querySelector("#products .section-head h2");
  if (heading) heading.textContent = c === "All Products" ? "Featured Products" : c;

  const productsSection =
    document.querySelector("#products");


  if (productsSection) {

    productsSection.scrollIntoView({
      behavior: "smooth"
    });

  }


  renderProducts(
    c === "All Products"
      ? products
      : products.filter(
          p => p.cat === c
        )
  );

}


/* =========================================================
   ADD TO CART
========================================================= */

function addToCart(id, quantity = 1) {

  id = Number(id);
  quantity = Math.max(1, Math.floor(Number(quantity) || 1));

  const item = cart.find(x => Number(x.id) === id);

  if (item) {
    item.qty += quantity;
  } else {
    cart.push({ id: id, qty: quantity });
  }

  saveCart();
  openCart();
}


/* =========================================================
   BUY NOW
========================================================= */

function buyNow(id, quantity = 1) {

  currentCheckoutItems = [{
    id: Number(id),
    qty: Math.max(1, Math.floor(Number(quantity) || 1))
  }];

  openCheckout(currentCheckoutItems);
}


/* =========================================================
   SAVE CART
========================================================= */

function saveCart() {

  localStorage.setItem(
    "cart",
    JSON.stringify(cart)
  );


  renderCart();


  const count =
    cart.reduce(
      (sum, x) =>
        sum + x.qty,
      0
    );


  const countElement =
    document.querySelector(
      "#cartCount"
    );


  if (countElement) {

    countElement.textContent =
      count;

  }

}


/* =========================================================
   RENDER CART
========================================================= */

function renderCart() {

  const box =
    document.querySelector(
      "#cartItems"
    );

  if (!box) return;


  if (!cart.length) {

    box.innerHTML =
      "<p>Your cart is empty.</p>";


    const total =
      document.querySelector(
        "#cartTotal"
      );


    if (total) {

      total.textContent =
        money(0);

    }


    return;
  }


  let total = 0;


  box.innerHTML =
    `
      <p style="margin:0 0 12px;font-weight:700;color:#333;">
        Added products (${cart.length})
      </p>
    ` + cart.map(x => {

      const p =
        products.find(
          p => Number(p.id) === Number(x.id)
        );


      if (!p) {
        return "";
      }


      total +=
        p.price * x.qty;


      return `

        <div class="cart-line">

          <div class="thumb">
            ${p.icon}
          </div>


          <div style="flex:1">

            <b>
              ${p.name}
            </b>

            <div>
              Unit Price: ${money(p.price)}
            </div>

            <div>
              Subtotal: <strong>${money(p.price * x.qty)}</strong>
            </div>

            <div class="qty">

              <button
                onclick="changeQty(${p.id},-1)"
              >
                −
              </button>

              ${x.qty}

              <button
                onclick="changeQty(${p.id},1)"
              >
                +
              </button>

              <button
                onclick="removeItem(${p.id})"
              >
                Remove
              </button>

            </div>

          </div>

        </div>

      `;

    }).join("");


  const totalElement =
    document.querySelector(
      "#cartTotal"
    );


  if (totalElement) {

    totalElement.textContent =
      money(total);

  }

}


/* =========================================================
   CHANGE QTY
========================================================= */

function changeQty(id, n) {

  const item =
    cart.find(
      x => Number(x.id) === Number(id)
    );


  if (item) {

    item.qty += n;


    if (item.qty <= 0) {

      cart =
        cart.filter(
          y => Number(y.id) !== Number(id)
        );

    }

  }


  saveCart();

}


/* =========================================================
   REMOVE ITEM
========================================================= */

function removeItem(id) {

  cart =
    cart.filter(
      x => Number(x.id) !== Number(id)
    );


  saveCart();

}


/* =========================================================
   OPEN CART
========================================================= */

function openCart() {

  const drawer =
    document.querySelector(
      "#cartDrawer"
    );


  if (drawer) {

    drawer.classList.remove(
      "hidden"
    );

  }


  renderCart();

}


/* =========================================================
   OPEN PRODUCT
========================================================= */

function escapeProductText(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getProductSpecificationRows(product) {
  const raw = String(product.specifications || product.specification || product.description || "");
  const rows = [];
  raw.split(/\r?\n/).forEach(line => {
    const cleaned = line.replace(/^\s*[-•*]\s*/, "").trim();
    if (!cleaned) return;
    const match = cleaned.match(/^([^:：]{2,45})\s*[:：]\s*(.+)$/);
    if (match) rows.push([match[1].trim(), match[2].trim()]);
  });
  return rows;
}

function changeProductDetailQty(delta) {
  const field = document.querySelector("#rmDetailQty");
  if (!field) return;
  const next = Math.max(1, Math.min(99, (Number(field.value) || 1) + Number(delta || 0)));
  field.value = String(next);
}

function openProduct(id) {
  const p = products.find(x => Number(x.id) === Number(id));
  if (!p) return;
  const modal = document.querySelector("#productModal");
  const modalContent = document.querySelector("#modalContent");
  if (!modal || !modalContent) return;

  const images = Array.isArray(p.images) && p.images.length
    ? p.images
    : (p.imageUrl ? [p.imageUrl] : []);
  window.currentProductDetailId = Number(p.id);
  const safeName = escapeProductText(p.name || "Product");
  const specs = getProductSpecificationRows(p);
  const descriptionText = String(p.description || "").split(/\r?\n/)
    .filter(line => !/^\s*[^:：]{2,45}\s*[:：]\s*.+$/.test(line.trim()))
    .join("\n").trim();

  const imageMarkup = images.length ? `
    <div class="product-gallery">
      <div class="gallery-main">
        <div class="gallery-stage" id="galleryStage" aria-label="Product image gallery. Swipe to see other angles.">
          <img id="galleryMainImage" src="${images[0]}" alt="${safeName}" draggable="false">
          ${images.length > 1 ? '<span class="gallery-swipe-hint">Swipe to see more views</span>' : ""}
        </div>
        <div class="gallery-zoom-controls" aria-label="Image zoom controls">
          <button type="button" onclick="changeProductZoom(-0.2)" aria-label="Zoom out">−</button>
          <button type="button" onclick="resetProductZoom()" aria-label="Reset zoom">Reset</button>
          <button type="button" onclick="changeProductZoom(0.2)" aria-label="Zoom in">+</button>
          <button type="button" onclick="openProductImageViewer()" aria-label="View image full screen">⛶</button>
        </div>
      </div>
      ${images.length > 1 ? `
        <div class="gallery-thumbnails" aria-label="Other product angles">
          ${images.map((src, index) => `
            <button type="button" class="gallery-thumb ${index === 0 ? "active" : ""}" onclick="selectProductImage(${index})" aria-label="View product image ${index + 1}">
              <img src="${src}" alt="${safeName} view ${index + 1}">
            </button>
          `).join("")}
        </div>
        <div class="gallery-nav">
          <button type="button" onclick="showPreviousProductImage()" aria-label="Previous image">‹ Previous</button>
          <span id="galleryCounter">1 / ${images.length}</span>
          <button type="button" onclick="showNextProductImage()" aria-label="Next image">Next ›</button>
        </div>
      ` : '<p class="gallery-hint">Upload more product photos to show front, back and side views here.</p>'}
    </div>
    <div class="image-viewer hidden" id="productImageViewer" onclick="closeProductImageViewer()">
      <button type="button" class="viewer-close" aria-label="Close image">×</button>
      <img id="viewerImage" src="${images[0]}" alt="${safeName}" onclick="event.stopPropagation()" draggable="false">
      ${images.length > 1 ? '<div class="viewer-nav" onclick="event.stopPropagation()"><button type="button" onclick="showPreviousProductImage()">‹</button><button type="button" onclick="showNextProductImage()">›</button></div>' : ""}
    </div>
  ` : `<div class="detail-img">${p.icon || "🛍️"}</div>`;

  const discountPercent = Number(p.old) > Number(p.price) ? Math.round((Number(p.old) - Number(p.price)) / Number(p.old) * 100) : 0;
  modalContent.innerHTML = `
    <div class="rm-product-detail-layout">
      <div class="rm-detail-gallery-column">
        <div class="rm-detail-breadcrumb"><span>RM ONLINE SHOP</span><i>›</i><span>${escapeProductText(p.cat || "Products")}</span><i>›</i><b>${safeName}</b></div>
        <div class="detail-media">${imageMarkup}</div>
      </div>
      <div class="detail-info rm-detail-purchase">
        <p class="eyebrow">${escapeProductText(p.cat || "RM ONLINE SHOP")}</p>
        <h2>${safeName}</h2>
        ${p.rating ? `<div class="stars">${p.rating}</div>` : ""}
        <div class="rm-detail-price-row">
          <strong class="rm-detail-current-price">${money(p.price)}</strong>
          ${p.old > p.price ? `<span class="old">${money(p.old)}</span><span class="rm-detail-discount">${discountPercent}% OFF</span>` : ""}
        </div>
        <div class="rm-detail-stock-line"><span class="rm-stock-dot"></span><span>${p.stock > 0 ? "In Stock" : "Please contact us to check availability"}</span></div>
        ${descriptionText ? `<p class="product-description rm-detail-description">${escapeProductText(descriptionText).replace(/\n/g, "<br>")}</p>` : ""}
        ${specs.length ? `
          <section class="specification-section rm-detail-specs">
            <h3>Product Details</h3>
            <table class="specification-table"><tbody>
              ${specs.map(([key,value]) => `<tr><th>${escapeProductText(key)}</th><td>${escapeProductText(value)}</td></tr>`).join("")}
            </tbody></table>
          </section>
        ` : ""}
        <div class="rm-detail-quantity-wrap"><label for="rmDetailQty">Quantity</label><div class="rm-detail-quantity"><button type="button" onclick="changeProductDetailQty(-1)" aria-label="Decrease quantity">−</button><input id="rmDetailQty" type="number" min="1" max="99" value="1" inputmode="numeric" aria-label="Product quantity"><button type="button" onclick="changeProductDetailQty(1)" aria-label="Increase quantity">+</button></div></div>
        <div class="detail-actions rm-detail-actions">
          <button class="primary" onclick="addToCart(${p.id}, document.querySelector('#rmDetailQty')?.value);closeProductModal()">🛒 Add to Cart</button>
          <button class="secondary" onclick="closeProductModal();buyNow(${p.id}, document.querySelector('#rmDetailQty')?.value)">Buy Now</button>
        </div>
        <div class="rm-detail-benefits"><div><b>✓</b><span><strong>Home Delivery</strong><small>Across Bangladesh</small></span></div><div><b>↺</b><span><strong>Order Support</strong><small>Phone confirmation</small></span></div><div><b>৳</b><span><strong>Cash on Delivery</strong><small>Pay on delivery</small></span></div></div>
      </div>
    </div>
    <section class="rm-review-section" id="rmReviewSection" data-product-id="${Math.abs(Number(p.id))}">
      <div class="rm-review-heading"><div><p class="eyebrow">CUSTOMER FEEDBACK</p><h3>Customer Reviews</h3></div><div id="rmReviewSummary" class="rm-review-summary">Loading reviews...</div></div>
      <div id="rmReviewList" class="rm-review-list"><p>Loading approved reviews...</p></div>
      <form id="rmReviewForm" class="rm-review-form">
        <h4>Write a Review</h4>
        <p>Your review will appear after admin approval.</p>
        <label for="rmReviewName">Your name</label><input id="rmReviewName" type="text" maxlength="70" required placeholder="Enter your name">
        <label for="rmReviewRating">Your rating</label><select id="rmReviewRating" required><option value="5">★★★★★ — 5 stars</option><option value="4">★★★★☆ — 4 stars</option><option value="3">★★★☆☆ — 3 stars</option><option value="2">★★☆☆☆ — 2 stars</option><option value="1">★☆☆☆☆ — 1 star</option></select>
        <label for="rmReviewText">Your review</label><textarea id="rmReviewText" rows="4" maxlength="1200" required placeholder="Share your experience with this product"></textarea>
        <button type="submit" class="primary" id="rmSubmitReview">Submit Review</button><div id="rmReviewMessage" role="status"></div>
      </form>
    </section>
  `;

  window.currentProductGallery = images;
  window.currentProductImageIndex = 0;
  window.currentProductZoom = 1;
  modal.classList.remove("hidden");
  document.body.classList.add("product-modal-open");
  attachProductGallerySwipe();
  rmLoadProductReviews(Math.abs(Number(p.id)));
}

function closeProductModal() {
  const modal = document.querySelector("#productModal");
  if (modal) modal.classList.add("hidden");
  closeProductImageViewer();
  document.body.classList.remove("product-modal-open");
}

function selectProductImage(index) {
  const images = window.currentProductGallery || [];
  if (!images.length) return;
  const next = (index + images.length) % images.length;
  window.currentProductImageIndex = next;
  window.currentProductZoom = 1;
  const main = document.querySelector("#galleryMainImage");
  if (main) { main.src = images[next]; main.style.transform = "scale(1)"; }
  const viewer = document.querySelector("#viewerImage");
  if (viewer) viewer.src = images[next];
  document.querySelectorAll(".gallery-thumb").forEach((button, i) => button.classList.toggle("active", i === next));
  const counter = document.querySelector("#galleryCounter");
  if (counter) counter.textContent = (next + 1) + " / " + images.length;
}

function showPreviousProductImage() {
  selectProductImage((window.currentProductImageIndex || 0) - 1);
}
function showNextProductImage() {
  selectProductImage((window.currentProductImageIndex || 0) + 1);
}

function attachProductGallerySwipe() {
  const stage = document.querySelector("#galleryStage");
  if (!stage || stage.dataset.swipeReady === "true") return;
  stage.dataset.swipeReady = "true";
  let startX = 0, startY = 0;
  stage.addEventListener("touchstart", event => {
    if (!event.touches || !event.touches.length) return;
    startX = event.touches[0].clientX;
    startY = event.touches[0].clientY;
  }, {passive:true});
  stage.addEventListener("touchend", event => {
    if (!event.changedTouches || !event.changedTouches.length) return;
    const dx = event.changedTouches[0].clientX - startX;
    const dy = event.changedTouches[0].clientY - startY;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) showNextProductImage(); else showPreviousProductImage();
    }
  }, {passive:true});
  stage.addEventListener("click", event => {
    if (event.target && event.target.id === "galleryMainImage") openProductImageViewer();
  });
}

function changeProductZoom(amount) {
  window.currentProductZoom = Math.max(1, Math.min(3, (window.currentProductZoom || 1) + amount));
  const main = document.querySelector("#galleryMainImage");
  if (main) main.style.transform = `scale(${window.currentProductZoom})`;
}
function resetProductZoom() {
  window.currentProductZoom = 1;
  const main = document.querySelector("#galleryMainImage");
  if (main) main.style.transform = "scale(1)";
}
function openProductImageViewer() {
  const images = window.currentProductGallery || [];
  const viewer = document.querySelector("#productImageViewer");
  const image = document.querySelector("#viewerImage");
  if (!viewer || !image || !images.length) return;
  image.src = images[window.currentProductImageIndex || 0];
  viewer.classList.remove("hidden");
}
function closeProductImageViewer() {
  const viewer = document.querySelector("#productImageViewer");
  if (viewer) viewer.classList.add("hidden");
}

/* =========================================================
   CHECKOUT TOTAL
========================================================= */

function getCheckoutTotal(
  items = []
) {

  return items.reduce(
    (total, item) => {

      const p =
        products.find(
          p => Number(p.id) === Number(item.id)
        );


      if (!p) {
        return total;
      }


      return total +
        p.price * item.qty;

    },
    0
  );

}


/* =========================================================
   CART TOTAL
========================================================= */

function getCartTotal() {

  return getCheckoutTotal(
    cart
  );

}


/* =========================================================
   ORDER NUMBER
========================================================= */

function generateOrderNumber() {

  const now =
    new Date();


  const date =
    now.getFullYear().toString() +
    String(
      now.getMonth() + 1
    ).padStart(2, "0") +
    String(
      now.getDate()
    ).padStart(2, "0");


  const time =
    String(
      now.getHours()
    ).padStart(2, "0") +
    String(
      now.getMinutes()
    ).padStart(2, "0") +
    String(
      now.getSeconds()
    ).padStart(2, "0");


  const random =
    Math.floor(
      100 +
      Math.random() * 900
    );


  return `RM-${date}-${time}-${random}`;

}


/* =========================================================
   OPEN CHECKOUT
========================================================= */

function openCheckout(
  items = cart
) {

  const cartDrawer = document.querySelector("#cartDrawer");
  if (cartDrawer) cartDrawer.classList.add("hidden");

  if (
    !Array.isArray(items) ||
    !items.length
  ) {

    alert(
      "Your cart is empty."
    );

    return;

  }


  currentCheckoutItems =
    items.map(item => ({
      id: item.id,
      qty: item.qty
    }));


  const total =
    getCheckoutTotal(
      currentCheckoutItems
    );


  const summary =
    currentCheckoutItems.map(
      item => {

        const p =
          products.find(
            p => Number(p.id) === Number(item.id)
          );


        if (!p) {
          return "";
        }


        return `

          <div
            style="
              padding:10px 0;
              border-bottom:1px solid #eee;
            "
          >

            <b>
              ${p.name}
            </b>

            <br>

            Qty:
            ${item.qty}
            ×
            ${money(p.price)}

          </div>

        `;

      }
    ).join("");


  const modalContent =
    document.querySelector(
      "#modalContent"
    );


  if (!modalContent) return;


  modalContent.innerHTML = `

    <div>

      <p class="eyebrow">
        RM ONLINE SHOP
      </p>


      <h2>
        Place Your Order
      </h2>


      <p>
        Please enter your delivery information.
      </p>


      <div
        style="
          margin:18px 0;
        "
      >
        ${summary}
      </div>


      <!-- PRODUCT TOTAL -->

      <div
        style="
          margin:15px 0 8px;
          padding:12px;
          background:#f7f7f7;
          border-radius:8px;
          font-weight:700;
        "
      >

        Product Total:
        <span style="float:right;">
          ${money(total)}
        </span>

      </div>


      <form id="orderForm">


        <!-- FULL NAME -->

        <label
          style="
            display:block;
            margin:12px 0 6px;
          "
        >
          Full Name
        </label>


        <input
          id="customerName"
          type="text"
          placeholder="Your full name"
          autocomplete="name"
          required
          style="
            width:100%;
            padding:12px;
            border:1px solid #ddd;
            border-radius:8px;
            box-sizing:border-box;
          "
        >


        <!-- PHONE -->

        <label
          style="
            display:block;
            margin:12px 0 6px;
          "
        >
          Mobile Number
        </label>


        <input
          id="customerPhone"
          type="tel"
          inputmode="numeric"
          maxlength="11"
          minlength="11"
          pattern="01[3-9][0-9]{8}"
          placeholder="01XXXXXXXXX (11 digits)"
          autocomplete="tel"
          required
          style="
            width:100%;
            padding:12px;
            border:1px solid #ddd;
            border-radius:8px;
            box-sizing:border-box;
          "
        >


        <!-- ADDRESS -->

        <label
          style="
            display:block;
            margin:12px 0 6px;
          "
        >
          Delivery Address
        </label>


        <textarea
          id="customerAddress"
          placeholder="House/Road/Area and full delivery address"
          autocomplete="street-address"
          required
          rows="4"
          style="
            width:100%;
            padding:12px;
            border:1px solid #ddd;
            border-radius:8px;
            box-sizing:border-box;
            resize:vertical;
          "
        ></textarea>


        <!-- DISTRICT -->

        <label
          style="
            display:block;
            margin:12px 0 6px;
          "
        >
          District
        </label>


        <input
          id="customerDistrict"
          type="text"
          list="districtList"
          placeholder="Type or select district"
          autocomplete="address-level1"
          style="
            width:100%;
            padding:12px;
            border:1px solid #ddd;
            border-radius:8px;
            box-sizing:border-box;
          "
        >


        <datalist id="districtList"></datalist>


        <!-- THANA -->

        <label
          style="
            display:block;
            margin:12px 0 6px;
          "
        >
          Thana / Upazila
        </label>


        <input
          id="customerThana"
          type="text"
          list="thanaList"
          placeholder="Select district first, then type/select thana"
          autocomplete="address-level2"
          style="
            width:100%;
            padding:12px;
            border:1px solid #ddd;
            border-radius:8px;
            box-sizing:border-box;
          "
        >


        <datalist id="thanaList"></datalist>


        <!-- DELIVERY CHARGE -->

        <div
          style="
            margin-top:15px;
            padding:12px;
            background:#fff7e6;
            border:1px solid #ffb000;
            border-radius:8px;
            font-weight:700;
          "
        >

          <span>
            Delivery Charge:
          </span>

          <span
            id="deliveryCharge"
            style="float:right;"
          >
            ৳0
          </span>

        </div>


        <!-- GRAND TOTAL -->

        <div
          style="
            margin-top:10px;
            padding:14px;
            background:#111;
            color:#fff;
            border-radius:8px;
            font-size:18px;
            font-weight:800;
          "
        >

          <span>
            Grand Total:
          </span>

          <span
            id="grandTotal"
            style="float:right;"
          >
            ${money(total)}
          </span>

        </div>


        <!-- SUBMIT -->

        <button
          id="submitOrderBtn"
          class="primary"
          type="submit"
          style="
            margin-top:18px;
            width:100%;
          "
        >
          Submit Order
        </button>


      </form>


      <p
        id="orderMessage"
        style="
          margin-top:12px;
        "
      ></p>


    </div>

  `;


  document.querySelector(
    "#productModal"
  ).classList.remove(
    "hidden"
  );


  updateDistrictList();


  const districtInput =
    document.querySelector(
      "#customerDistrict"
    );


  if (districtInput) {

    districtInput.addEventListener(
      "input",
      function() {

        updateThanaList();
        updateDeliveryCharge();

      }
    );


    districtInput.addEventListener(
      "change",
      function() {

        updateThanaList();
        updateDeliveryCharge();

      }
    );

  }


  const thanaInput =
    document.querySelector(
      "#customerThana"
    );


  if (thanaInput) {

    thanaInput.addEventListener(
      "input",
      updateDeliveryCharge
    );

  }


  document.querySelector(
    "#orderForm"
  ).addEventListener(
    "submit",
    submitOrder
  );

}


/* =========================================================
   REMOVE CHECKED ITEMS FROM CART
========================================================= */

function removeCheckedItemsFromCart(
  checkedItems
) {

  for (
    const checked of checkedItems
  ) {

    const cartItem =
      cart.find(
        x => x.id === checked.id
      );


    if (!cartItem) {
      continue;
    }


    cartItem.qty -=
      checked.qty;


    if (cartItem.qty <= 0) {

      cart =
        cart.filter(
          x => x.id !== checked.id
        );

    }

  }


  saveCart();

}


/* =========================================================
   SUBMIT ORDER
========================================================= */

async function submitOrder(
  event
) {

  event.preventDefault();


  const button =
    document.querySelector(
      "#submitOrderBtn"
    );


  const message =
    document.querySelector(
      "#orderMessage"
    );


  const name =
    document.querySelector(
      "#customerName"
    ).value.trim();


  const phone =
    document.querySelector(
      "#customerPhone"
    ).value.trim();


  const address =
    document.querySelector(
      "#customerAddress"
    ).value.trim();


  const district =
    document.querySelector(
      "#customerDistrict"
    ).value.trim();


  const thana =
    document.querySelector(
      "#customerThana"
    ).value.trim();


  if (
    !name ||
    !phone ||
    !address
  ) {

    message.textContent =
      "Please fill in all required information.";

    return;

  }


  /* Validate the customer's own Bangladesh mobile number.
     The shop hotline is a separate contact number. */
  const normalizedPhone = phone.replace(/[^0-9]/g, "");
  if (!/^01[3-9][0-9]{8}$/.test(normalizedPhone)) {
    message.textContent =
      "সঠিক বাংলাদেশি মোবাইল নম্বর দিন। নম্বরটি 01 দিয়ে শুরু হতে হবে এবং মোট ১১ ডিজিট হতে হবে।";
    const phoneInput = document.querySelector("#customerPhone");
    if (phoneInput) {
      phoneInput.focus();
      phoneInput.setCustomValidity("Enter a valid 11-digit Bangladesh mobile number.");
      phoneInput.reportValidity();
      phoneInput.setCustomValidity("");
    }
    return;
  }

  if (
    !currentCheckoutItems.length
  ) {

    message.textContent =
      "Your order is empty.";

    return;

  }


  /* Validate District */

  const validDistrict =
    findDistrict(
      district
    );


  if (district && !validDistrict) {

    message.textContent =
      "Please select a valid district from the list, or leave it blank.";

    return;

  }


  /* Validate Thana */

  const availableThanas =
    validDistrict
      ? getThanaListForDistrict(validDistrict)
      : [];


  const validThana =
    availableThanas.some(
      t =>
        normalizeText(t) ===
        normalizeText(thana)
    );


  if (
    thana &&
    availableThanas.length &&
    !validThana
  ) {

    message.textContent =
      "Please select a valid Thana / Upazila from the list.";

    return;

  }


  const productTotal =
    getCheckoutTotal(
      currentCheckoutItems
    );


  const deliveryCharge =
    getDeliveryCharge(validDistrict || "");


  const grandTotal =
    productTotal +
    deliveryCharge;


  button.disabled = true;

  button.textContent =
    "Submitting...";

  message.textContent =
    "";


  const orderNumber =
    generateOrderNumber();


  const orderProducts =
    currentCheckoutItems.map(
      item => {

        const p =
          products.find(
            p => Number(p.id) === Number(item.id)
          );


        return {

          id: p.id,

          name: p.name,

          price: p.price,

          quantity: item.qty

        };

      }
    );


  const completeAddress = [

    validDistrict ? `District: ${validDistrict}` : "",

    thana ? `Thana / Upazila: ${thana}` : "",

    `Full Address: ${address}`,

    `Delivery Charge: ${money(deliveryCharge)}`

  ]
    .filter(Boolean)
    .join("\n");


  /* =======================================================
     SAVE GRAND TOTAL TO SUPABASE
  ======================================================= */

  try {

    const orderRequest = supabaseClient
      .from("orders")
      .insert({
        order_number: orderNumber,
        customer_name: name,
        phone: normalizedPhone,
        address: completeAddress,
        products: orderProducts,
        total: grandTotal,
        status: "new"
      });

    const timeoutRequest = new Promise((_, reject) => {
      setTimeout(() => reject(new Error("The server did not respond within 20 seconds.")), 20000);
    });

    const { error } = await Promise.race([orderRequest, timeoutRequest]);
    if (error) throw error;

  } catch (error) {

    console.error("Order submission error:", error);
    message.textContent = error && error.message
      ? "Order could not be confirmed: " + error.message + ". Check the Admin Panel before trying again."
      : "Order could not be confirmed. Check the Admin Panel before trying again.";

    button.disabled = false;
    button.textContent = "Submit Order";
    return;

  }


  /* Remove checked items */

  removeCheckedItemsFromCart(
    currentCheckoutItems
  );


  const submittedOrderNumber =
    orderNumber;


  currentCheckoutItems =
    [];


  /* =======================================================
     SUCCESS SCREEN
  ======================================================= */

  document.querySelector(
    "#modalContent"
  ).innerHTML = `

    <div
      style="
        text-align:center;
        padding:20px;
      "
    >

      <div
        style="
          font-size:48px;
        "
      >
        ✅
      </div>


      <h2>
        Order Submitted
      </h2>


      <p>
        Thank you for your order.
      </p>


      <p>
        Your Order Number:
        <strong>
          ${submittedOrderNumber}
        </strong>
      </p>


      <p>
        Our team will call you
        to confirm your order.
      </p>


      <div
        style="
          margin:20px 0;
          padding:14px;
          background:#fff7e6;
          border:2px solid #ffb000;
          border-radius:10px;
        "
      >

        <div
          style="
            font-size:13px;
            font-weight:700;
            margin-bottom:5px;
          "
        >
          Call Us
        </div>


        <a
          href="tel:01867646346"
          style="
            font-size:20px;
            font-weight:800;
            color:#d97700;
            text-decoration:none;
          "
        >
          📞 01867646346
        </a>

      </div>


      <button
        class="primary"
        onclick="
          document.querySelector('#productModal').classList.add('hidden')
        "
      >
        Close
      </button>

    </div>

  `;

}


/* =========================================================
   CART BUTTON
========================================================= */

const cartButton =
  document.querySelector(
    "#cartBtn"
  );


if (cartButton) {

  cartButton.onclick =
    openCart;

}


/* =========================================================
   CLOSE CART
========================================================= */

const closeCartButton =
  document.querySelector(
    "#closeCart"
  );


if (closeCartButton) {

  closeCartButton.onclick =
    () =>
      document.querySelector(
        "#cartDrawer"
      ).classList.add(
        "hidden"
      );

}


/* =========================================================
   CLOSE PRODUCT MODAL
========================================================= */

const closeModalButton =
  document.querySelector(
    "[data-close]"
  );


if (closeModalButton) {

  closeModalButton.onclick = closeProductModal;

}


/* =========================================================
   SEARCH
========================================================= */

const searchInput =
  document.querySelector(
    "#searchInput"
  );
/* Continuously rotate helpful search examples in the search box */
(function rmAnimateSearchPlaceholder() {
  if (!searchInput) return;
  const examples = ["Search wallet...", "Search bag...", "Search watch...", "Search belt...", "Search products..."];
  let exampleIndex = 0, charIndex = 0, deleting = false, timer = null, paused = false;

  function schedule(delay) {
    if (timer) window.clearTimeout(timer);
    if (!paused) timer = window.setTimeout(typeNext, delay);
  }
  function typeNext() {
    if (paused || searchInput.value) return;
    const current = examples[exampleIndex];
    searchInput.placeholder = current.slice(0, charIndex);
    if (!deleting && charIndex < current.length) { charIndex++; schedule(115); }
    else if (!deleting) { deleting = true; schedule(950); }
    else if (charIndex > 0) { charIndex--; schedule(45); }
    else { deleting = false; exampleIndex = (exampleIndex + 1) % examples.length; schedule(280); }
  }
  searchInput.addEventListener("focus", () => {
    paused = true;
    if (timer) window.clearTimeout(timer);
    searchInput.placeholder = "Search products...";
  });
  searchInput.addEventListener("blur", () => {
    if (searchInput.value) return;
    paused = false; charIndex = 0; deleting = false; schedule(250);
  });
  typeNext();
})();


function rmNormalizeSearchText(value) {
  return String(value || "")
    .toLocaleLowerCase("bn")
    .replace(/[ড়ঢ়]/g, "ড়")
    .replace(/[\s_-]+/g, " ")
    .trim();
}

function rmSearchTerms(query) {
  const q = rmNormalizeSearchText(query);
  if (!q) return [];
  const groups = [
    ["ঘড়ি", "ঘড়ি", "ঘড়ী", "ঘড়ী", "watch", "watches", "wristwatch", "wrist watches", "timepiece", "ghori", "ghory", "ghuri"],
    ["ব্যাগ", "bag", "bags", "backpack", "handbag", "beg"],
    ["ওয়ালেট", "ওয়ালেট", "wallet", "wallets", "wolet", "walet"],
    ["বেল্ট", "belt", "belts", "belt"],
    ["ইলেকট্রনিক্স", "electronics", "electronic"],
    ["ফ্যাশন", "fashion", "accessories", "accessory"]
  ];
  const distance = (a, b) => {
    if (Math.abs(a.length - b.length) > 2) return 99;
    let prev = Array.from({length:b.length + 1}, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++) {
        row[j] = Math.min(row[j-1] + 1, prev[j] + 1, prev[j-1] + (a[i-1] === b[j-1] ? 0 : 1));
      }
      prev = row;
    }
    return prev[b.length];
  };
  const tokens = q.split(" ").filter(Boolean);
  const matched = groups.find(group => group.some(term => {
    const normalized = rmNormalizeSearchText(term);
    return normalized === q || q.includes(normalized) || normalized.includes(q) ||
      (q.length >= 4 && distance(q, normalized) <= (q.length >= 7 ? 2 : 1));
  }));
  const aliases = matched ? matched.map(rmNormalizeSearchText) : [];
  return [...new Set([q, ...aliases])];
}

function rmProductMatchesSearch(product, query) {
  const terms = rmSearchTerms(query);
  if (!terms.length) return true;
  const searchable = rmNormalizeSearchText([
    product.name, product.cat, product.description, product.specifications
  ].join(" "));
  const words = searchable.split(" ").filter(Boolean);
  const distance = (a, b) => {
    if (Math.abs(a.length - b.length) > 2) return 99;
    let prev = Array.from({length:b.length + 1}, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++) row[j] = Math.min(row[j-1]+1, prev[j]+1, prev[j-1]+(a[i-1]===b[j-1]?0:1));
      prev = row;
    }
    return prev[b.length];
  };
  return terms.some(term => {
    if (searchable.includes(term)) return true;
    return term.length >= 4 && words.some(word => distance(term, word) <= (term.length >= 7 ? 2 : 1));
  });
}

if (searchInput) {
  let previousQuery = "";
  searchInput.addEventListener("input", e => {
    const q = e.target.value;
    selectedCat = "All Products";
    const matches = products.filter(p => rmProductMatchesSearch(p, q));
    renderProducts(matches);
    const heading = document.querySelector("#products .section-head h2");
    if (heading) heading.textContent = q.trim() ? `Search Results (${matches.length})` : "Featured Products";
    if (q.trim() && !previousQuery.trim()) {
      document.querySelector("#products")?.scrollIntoView({behavior:"smooth", block:"start"});
    }
    previousQuery = q;
  });
}


/* =========================================================
   SORT
========================================================= */

const sortSelect =
  document.querySelector(
    "#sortSelect"
  );


if (sortSelect) {

  sortSelect.addEventListener(
    "change",
    e => {

      let list =
        [...products];


      if (
        selectedCat !==
        "All Products"
      ) {

        list =
          list.filter(
            p =>
              p.cat ===
              selectedCat
          );

      }


      if (
        e.target.value ===
        "low"
      ) {

        list.sort(
          (a, b) =>
            a.price - b.price
        );

      }


      if (
        e.target.value ===
        "high"
      ) {

        list.sort(
          (a, b) =>
            b.price - a.price
        );

      }


      if (
        e.target.value ===
        "discount"
      ) {

        list.sort(
          (a, b) =>
            b.discount -
            a.discount
        );

      }


      renderProducts(
        list
      );

    }
  );

}


/* =========================================================
   CHECKOUT BUTTON
========================================================= */

const checkoutButton =
  document.querySelector(
    "#checkoutBtn"
  );


if (checkoutButton) {

  checkoutButton.onclick =
    () =>
      openCheckout(
        cart
      );

}


/* =========================================================
   INITIALIZE
========================================================= */

renderCategories();

renderProducts();

saveCart();

loadLocationData();
loadProductsFromSupabase();
/* =========================================================
   RM ONLINE SHOP - DELIVERY CHARGE + CALL HIGHLIGHT ADD-ON
   DO NOT REMOVE THE EXISTING DISTRICT / THANA SYSTEM
========================================================= */

(function () {

  /* -------------------------------------------------------
     DELIVERY CHARGE
     Dhaka = 80
     Other districts = 120
  ------------------------------------------------------- */

  function rmGetDeliveryCharge(district) {

    const validDistrict =
      findDistrict(district);

    if (!String(district || "").trim()) {
      return 80;
    }

    if (!validDistrict) {
      return 0;
    }

    return normalizeText(validDistrict) === "dhaka"
      ? 80
      : 120;

  }


  /* -------------------------------------------------------
     UPDATE DELIVERY BOX
  ------------------------------------------------------- */

  function rmUpdateDeliveryBox() {

    const districtInput =
      document.querySelector(
        "#customerDistrict"
      );

    const deliveryBox =
      document.querySelector(
        "#rmDeliveryChargeBox"
      );

    const grandTotal =
      document.querySelector(
        "#rmGrandTotal"
      );

    if (!districtInput || !deliveryBox) {
      return;
    }


    const district =
      findDistrict(
        districtInput.value
      );


    const deliveryCharge =
      rmGetDeliveryCharge(
        districtInput.value
      );


    const productTotal =
      getCheckoutTotal(
        currentCheckoutItems
      );


    /* Selected district charge */

    const selectedText =
      district
        ? `${district} delivery charge: ${money(deliveryCharge)}`
        : "No district selected: Dhaka delivery charge assumed ৳80";


    deliveryBox.querySelector(
      "#rmSelectedCharge"
    ).textContent =
      selectedText;


    /* Grand total */

    if (grandTotal) {

      grandTotal.textContent =
        money(
          productTotal +
          deliveryCharge
        );

    }

  }


  /* -------------------------------------------------------
     ADD DELIVERY BOX TO CHECKOUT
  ------------------------------------------------------- */

  const rmOriginalOpenCheckout =
    openCheckout;


  openCheckout =
    function (items = cart) {

      rmOriginalOpenCheckout(
        items
      );


      setTimeout(
        function () {

          const districtInput =
            document.querySelector(
              "#customerDistrict"
            );


          const thanaInput =
            document.querySelector(
              "#customerThana"
            );


          const submitButton =
            document.querySelector(
              "#submitOrderBtn"
            );


          if (
            !districtInput ||
            !submitButton
          ) {
            return;
          }


          /* District and Thana are optional. */
          districtInput.required = false;
          if (thanaInput) thanaInput.required = false;


          /* -------------------------------------------------
             DELIVERY CHARGE BOX
          ------------------------------------------------- */

          if (
            !document.querySelector(
              "#rmDeliveryChargeBox"
            )
          ) {

            const box =
              document.createElement(
                "div"
              );


            box.id =
              "rmDeliveryChargeBox";


            box.style.cssText = `
              margin-top:14px;
              padding:15px;
              border:2px solid #ffb000;
              border-radius:10px;
              background:#fffaf0;
              box-sizing:border-box;
              line-height:1.8;
            `;


            box.innerHTML = `

              <div
                style="
                  font-size:17px;
                  font-weight:800;
                  margin-bottom:7px;
                "
              >
                🚚 Delivery Charge
              </div>


              <div
                style="
                  font-size:14px;
                  font-weight:600;
                "
              >
                Dhaka city delivery charge:
                <strong>৳80</strong>
              </div>


              <div
                style="
                  font-size:14px;
                  font-weight:600;
                "
              >
                Outside Dhaka city delivery charge:
                <strong>৳120</strong>
              </div>


              <div
                style="
                  margin-top:9px;
                  padding-top:9px;
                  border-top:1px solid #e5d5ad;
                  font-size:15px;
                  font-weight:800;
                "
              >
                <span>
                  Selected Delivery Charge:
                </span>

                <span
                  id="rmSelectedCharge"
                  style="
                    float:right;
                    color:#d97700;
                  "
                >
                  Please select your district
                </span>
              </div>


              <div
                style="
                  clear:both;
                  margin-top:10px;
                  padding:12px;
                  background:#111;
                  color:#fff;
                  border-radius:8px;
                  font-size:18px;
                  font-weight:800;
                "
              >
                <span>
                  Grand Total
                </span>

                <span
                  id="rmGrandTotal"
                  style="float:right;"
                >
                  ${money(
                    getCheckoutTotal(
                      currentCheckoutItems
                    )
                  )}
                </span>
              </div>

            `;


            /*
              Put Delivery box between
              Thana and Submit Order.
            */

            submitButton.parentNode.insertBefore(
              box,
              submitButton
            );

          }


          /* -------------------------------------------------
             DISTRICT CHANGE
             Existing Thana system remains untouched.
          ------------------------------------------------- */

          districtInput.addEventListener(
            "input",
            rmUpdateDeliveryBox
          );


          districtInput.addEventListener(
            "change",
            rmUpdateDeliveryBox
          );


          /* Initial state */

          rmUpdateDeliveryBox();


        },
        50
      );

    };


  /* -------------------------------------------------------
     TOP + BOTTOM CALL US HIGHLIGHT
  ------------------------------------------------------- */

  function rmAddCallHighlights() {
    if (document.querySelector("#rmCallFloating")) return;

    const style = document.createElement("style");
    style.textContent = `
      @keyframes rmCallPulse {
        0%, 100% { transform:translateY(0) scale(1); box-shadow:0 5px 18px rgba(0,0,0,.18); }
        50% { transform:translateY(-3px) scale(1.035); box-shadow:0 8px 24px rgba(217,119,0,.35); }
      }
      #rmCallFloating {
        position:fixed; right:18px; bottom:20px; z-index:99999;
        display:flex; align-items:center; gap:10px; padding:11px 16px;
        border-radius:999px; background:#123b35; color:#fff;
        text-decoration:none; font-family:Arial,sans-serif;
        box-shadow:0 5px 18px rgba(0,0,0,.18);
        animation:rmCallPulse 1.7s ease-in-out infinite;
      }
      #rmCallFloating .rm-call-label { display:block; font-size:15px; font-weight:900; letter-spacing:.5px; }
      #rmCallFloating .rm-call-number { display:block; font-size:12px; font-weight:700; opacity:.95; margin-top:2px; }
      #rmCallFloating .rm-call-icon { font-size:23px; line-height:1; }
      @media(max-width:600px) {
        #rmCallFloating { right:12px; bottom:12px; padding:10px 14px; }
        #rmCallFloating .rm-call-label { font-size:14px; }
      }
      @media(prefers-reduced-motion:reduce) { #rmCallFloating { animation:none; } }
    `;
    document.head.appendChild(style);

    const call = document.createElement("a");
    call.id = "rmCallFloating";
    call.href = "tel:01867646346";
    call.setAttribute("aria-label", "Call RM Online Shop at 01867646346");
    call.innerHTML = `
      <span class="rm-call-icon" aria-hidden="true">☎</span>
      <span><span class="rm-call-label">CALL NOW</span><span class="rm-call-number">01867646346</span></span>
    `;
    document.body.appendChild(call);
  }


  rmAddCallHighlights();


})();
/* =========================================================
   MOVE DELIVERY CHARGE INFO BELOW THANA
   DO NOT CHANGE DISTRICT / THANA SYSTEM
========================================================= */

(function () {

  function rmMoveDeliveryInfo() {

    const thanaInput =
      document.querySelector("#customerThana");

    const deliveryBox =
      document.querySelector("#rmDeliveryChargeBox");

    if (
      !thanaInput ||
      !deliveryBox
    ) {
      return;
    }


    /* Already moved */
    if (
      document.querySelector("#rmDeliveryInfoBox")
    ) {
      return;
    }


    const children =
      Array.from(
        deliveryBox.children
      );


    if (children.length < 3) {
      return;
    }


    /* Take only the information part */

    const title =
      children[0];

    const dhakaText =
      children[1];

    const outsideText =
      children[2];


    /* Create separate information box */

    const infoBox =
      document.createElement("div");


    infoBox.id =
      "rmDeliveryInfoBox";


    infoBox.style.cssText = `
      margin-top:10px;
      margin-bottom:10px;
      padding:12px 14px;
      background:#f8f8f8;
      border:1px solid #ddd;
      border-radius:8px;
      box-sizing:border-box;
      line-height:1.8;
      font-size:14px;
    `;


    infoBox.appendChild(title);
    infoBox.appendChild(dhakaText);
    infoBox.appendChild(outsideText);


    /* Put the info box directly below Thana */

    thanaInput.parentNode.insertBefore(
      infoBox,
      thanaInput.nextSibling
    );

  }


  /* Run after checkout opens */

  const oldOpenCheckout =
    openCheckout;


  openCheckout =
    function (items = cart) {

      oldOpenCheckout(items);


      setTimeout(
        rmMoveDeliveryInfo,
        100
      );

    };


})();





/* RM homepage hero: use uploaded watch gallery photos and rotate automatically. */
(function(){
  const root=document.getElementById("rmWatchMarquee");
  if(!root) return;
  const track=root.querySelector(".rm-watch-marquee-track");
  const controls=root.querySelector(".rm-watch-slider-controls");
  const previous=root.querySelector(".rm-watch-prev");
  const next=root.querySelector(".rm-watch-next");
  if(!track||!controls) return;
  let active=0,timer=null,paused=false,slides=[];
  const copy=[
    ["TIMELESS STYLE • EVERYDAY ELEGANCE","STYLE THAT<br><em>MAKES TIME.</em>","Discover your next favourite watch. Thoughtful style, great value and convenient shopping.","SHOP WATCHES"],
    ["FIND YOUR EVERYDAY FAVOURITE","A BETTER LOOK<br><em>FOR EVERY DAY.</em>","Explore carefully selected products and enjoy a simple, convenient shopping experience.","EXPLORE COLLECTION"],
    ["SHOP WITH CONFIDENCE","GOOD CHOICES.<br><em>GREAT VALUE.</em>","Browse our collection and order online. Our team will contact you to confirm your order.","SHOP NOW"],
    ["THE RM ONLINE SHOP COLLECTION","YOUR STYLE.<br><em>YOUR MOMENT.</em>","Discover watches and more, selected for everyday style and value.","VIEW PRODUCTS"]
  ];
  function makeSlideData(){
    const watchProducts=(Array.isArray(products)?products:[]).filter(p=>String(p.cat||"").toLowerCase()==="watches");
    const photos=[];
    watchProducts.forEach(p=>{
      (Array.isArray(p.images)?p.images:[]).forEach(url=>{
        if(typeof url==="string"&&/^https?:\/\//i.test(url)&&!photos.some(x=>x.url===url)) photos.push({url,name:p.name||"Watch"});
      });
    });
    if(!photos.length){
      watchProducts.forEach(p=>{
        const match=String(p.icon||"").match(/<img[^>]+src=["']([^"']+)["']/i);
        if(match&&/^https?:\/\//i.test(match[1])&&!photos.some(x=>x.url===match[1])) photos.push({url:match[1],name:p.name||"Watch"});
      });
    }
    if(!photos.length) photos.push({url:"assets/rm-watch-cover.webp",name:"Featured watches"});
    while(photos.length<3) photos.push(photos[photos.length%photos.length]);
    return photos.slice(0,4);
  }
  function escapeAttr(value){return String(value||"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}
  function show(index){
    if(!slides.length)return;
    active=(index+slides.length)%slides.length;
    track.style.transform="translateX(-"+(active*100)+"%)";
    slides.forEach((slide,i)=>slide.classList.toggle("is-active",i===active));
    Array.from(controls.children).forEach((dot,i)=>dot.setAttribute("aria-current",i===active?"true":"false"));
  }
  function stop(){if(timer){clearInterval(timer);timer=null;}}
  function start(){stop();if(!paused&&slides.length>1)timer=setInterval(()=>show(active+1),5600);}
  function restart(){stop();start();}
  function render(){
    const photos=makeSlideData();
    const changed=photos.map(x=>x.url).join("|")!==slides.map(x=>x.photo.url).join("|");
    if(!changed)return;
    slides=photos.map((photo,index)=>{
      const text=copy[index%copy.length];
      return {photo,index,text};
    });
    track.innerHTML=slides.map(({photo,index,text})=>`
      <article class="rm-watch-marquee-item ${index===0?"is-active":""}" data-photo="${escapeAttr(photo.url)}">
        <img src="${escapeAttr(photo.url)}" alt="${escapeAttr(photo.name)}" ${index===0?'fetchpriority="high"':'loading="lazy"'}>
        <div class="rm-watch-marquee-copy">
          <span class="rm-watch-eyebrow">${text[0]}</span>
          <h2>${text[1]}</h2>
          <p>${text[2]}</p>
          <a href="#products">${text[3]} <span aria-hidden="true">↗</span></a>
        </div>
      </article>`).join("");
    controls.innerHTML="";
    slides.forEach((slide,index)=>{
      const dot=document.createElement("button");
      dot.type="button";dot.className="rm-watch-slider-dot";
      dot.setAttribute("aria-label","Show banner "+(index+1));
      dot.addEventListener("click",()=>{show(index);restart();});
      controls.appendChild(dot);
    });
    controls.classList.toggle("is-visible",slides.length>1);
    root.classList.toggle("has-multiple-slides",slides.length>1);
    show(0);start();
  }
  window.rmRenderHeroSlides=render;
  previous?.addEventListener("click",()=>{show(active-1);restart();});
  next?.addEventListener("click",()=>{show(active+1);restart();});
  root.addEventListener("mouseenter",()=>{paused=true;stop();});
  root.addEventListener("mouseleave",()=>{paused=false;start();});
  root.addEventListener("focusin",()=>{paused=true;stop();});
  root.addEventListener("focusout",()=>{paused=false;start();});
  render();
})();


/* =========================================================
   CUSTOMER REVIEWS — only admin-approved reviews are public
========================================================= */
async function rmLoadProductReviews(productId) {
  const list = document.querySelector("#rmReviewList");
  const summary = document.querySelector("#rmReviewSummary");
  const form = document.querySelector("#rmReviewForm");
  if (!list || !summary || !form) return;
  try {
    const { data, error } = await supabaseClient
      .from("reviews").select("id,customer_name,rating,review_text,created_at")
      .eq("product_id", productId).eq("approved", true)
      .order("created_at", { ascending: false });
    if (error) throw error;
    const reviews = Array.isArray(data) ? data : [];
    if (!reviews.length) {
      summary.textContent = "No reviews yet";
      list.innerHTML = '<p class="rm-review-empty">Be the first to share an honest review.</p>';
    } else {
      const average = reviews.reduce((sum, item) => sum + Number(item.rating || 0), 0) / reviews.length;
      summary.textContent = average.toFixed(1) + " / 5 · " + reviews.length + (reviews.length === 1 ? " review" : " reviews");
      list.innerHTML = reviews.map(item => {
        const name = escapeProductText(item.customer_name || "Customer");
        const review = escapeProductText(item.review_text || "");
        const stars = "★".repeat(Math.max(0, Math.min(5, Number(item.rating) || 0))) + "☆".repeat(5 - Math.max(0, Math.min(5, Number(item.rating) || 0)));
        const date = item.created_at ? new Date(item.created_at).toLocaleDateString("en-GB") : "";
        return '<article class="rm-review-card"><div class="rm-review-card-top"><strong>' + name + '</strong><span class="rm-review-stars">' + stars + '</span></div><p>' + review.replace(/\n/g, "<br>") + '</p><small>' + date + '</small></article>';
      }).join("");
    }
  } catch (error) {
    console.error("Review load error:", error);
    summary.textContent = "Reviews unavailable";
    list.innerHTML = '<p class="rm-review-empty">Reviews could not be loaded right now.</p>';
  }
  if (form.dataset.bound === "true") return;
  form.dataset.bound = "true";
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const nameInput = form.querySelector("#rmReviewName");
    const ratingInput = form.querySelector("#rmReviewRating");
    const textInput = form.querySelector("#rmReviewText");
    const submit = form.querySelector("#rmSubmitReview");
    const message = form.querySelector("#rmReviewMessage");
    const name = nameInput.value.trim();
    const reviewText = textInput.value.trim();
    const rating = Number(ratingInput.value);
    if (!name || !reviewText || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      message.textContent = "Please complete all review fields.";
      return;
    }
    submit.disabled = true;
    submit.textContent = "Submitting...";
    message.textContent = "";
    try {
      const { error } = await supabaseClient.from("reviews").insert({
        product_id: productId, customer_name: name, rating, review_text: reviewText, approved: false
      });
      if (error) throw error;
      form.reset();
      message.textContent = "Thank you. Your review has been submitted and will appear after admin approval.";
    } catch (error) {
      console.error("Review submit error:", error);
      message.textContent = "Could not submit your review: " + (error.message || "Please try again.");
    } finally {
      submit.disabled = false;
      submit.textContent = "Submit Review";
    }
  });
}

 
/* Welcome display: show on every fresh website entry / page load */
(function initRMWelcomeEveryVisit(){
  const overlay=document.getElementById("rmWelcomeOverlay");
  if(!overlay) return;
  const closeButton=document.getElementById("rmWelcomeClose");
  const exploreLink=document.getElementById("rmWelcomeExplore");
  let closed=false;
  let autoCloseTimer=null;

  function closeWelcome(){
    if(closed) return;
    closed=true;
    if(autoCloseTimer) window.clearTimeout(autoCloseTimer);
    overlay.classList.remove("is-visible");
    overlay.setAttribute("aria-hidden","true");
    document.removeEventListener("keydown",onKeyDown);
    window.setTimeout(()=>{overlay.style.display="none";},380);
  }

  function onKeyDown(event){
    if(event.key==="Escape") closeWelcome();
  }

  window.setTimeout(()=>{
    if(closed) return;
    overlay.style.display="grid";
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      overlay.classList.add("is-visible");
      overlay.setAttribute("aria-hidden","false");
      autoCloseTimer=window.setTimeout(closeWelcome,5000);
    }));
    document.addEventListener("keydown",onKeyDown);
  },1200);

  closeButton?.addEventListener("click",closeWelcome);
  overlay.addEventListener("click",event=>{
    if(event.target===overlay) closeWelcome();
  });
  exploreLink?.addEventListener("click",closeWelcome);
})();
