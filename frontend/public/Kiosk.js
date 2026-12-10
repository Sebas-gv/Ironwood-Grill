// frontend/public/kiosk.js
const $ = (id) => document.getElementById(id);
const cart = new Map(); // productId -> { product, quantity }
let idleTimer;

//making it lowe case

async function api(url, body) {
    const response = await fetch(url, body && {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });
    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Request failed.");
    }
    return data;
}

function show(screen) {
    ["orderScreen", "doneScreen"].forEach(id => {
        $(id).hidden = id !== screen;
    });
}

function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function button(className, text, label, onClick) {
    const node = element("button", className, text);
    node.type = "button";
    node.setAttribute("aria-label", label);
    node.addEventListener("click", onClick);
    return node;
}

function changeQuantity(product, change) {
    const quantity = (cart.get(product._id)?.quantity || 0) + change;

    if (quantity <= 0) cart.delete(product._id);
    else if (quantity <= 20) cart.set(product._id, { product, quantity });

    renderCart();
}

// Same card design as the online menu
function productCard(product) {
    const card = element("section");
    const image = element("img", "menu-image");
    image.src = product.imageUrl;
    image.alt = product.name;

    const controls = element("div", "menu-quantity-controls");
    const count = element("span", "", "0");
    count.dataset.productId = product._id;
    controls.append(
        button("menu-quantity-minus", "−", "Remove one " + product.name, () => changeQuantity(product, -1)),
        count,
        button("menu-quantity-plus", "+", "Add one " + product.name, () => changeQuantity(product, 1))
    );

    card.append(
        image,
        element("h2", "", product.name),
        element("p", "", product.description),
        element("p", "menu-price", "$" + product.price.toFixed(2)),
        controls
    );
    return card;
}

function renderCart() {
    let cents = 0;
    let count = 0;
    $("cart").replaceChildren();

    cart.forEach(({ product, quantity }) => {
        const lineCents = Math.round(product.price * 100) * quantity;
        cents += lineCents;
        count += quantity;

        const buttons = element("div", "cart-item-buttons");
        buttons.append(
            button("cart-item-button", "−", "Remove one " + product.name, () => changeQuantity(product, -1)),
            button("cart-item-button", "+", "Add one " + product.name, () => changeQuantity(product, 1))
        );

        const row = element("div", "cart-item");
        row.append(
            element("p", "", `${quantity} × ${product.name}`),
            element("p", "cart-item-price", "$" + (lineCents / 100).toFixed(2)),
            buttons
        );
        $("cart").append(row);
    });

    if (cart.size === 0) {
        $("cart").append(element("p", "empty-cart-message", "Your cart is empty."));
    }

    // Update the counter shown on each product card
    document.querySelectorAll("[data-product-id]").forEach(node => {
        node.textContent = cart.get(node.dataset.productId)?.quantity || 0;
    });

    const gst = Math.round(cents * 0.05);
    $("cart-count").textContent = count;
    $("subtotal").textContent = (cents / 100).toFixed(2);
    $("gst").textContent = (gst / 100).toFixed(2);
    $("total").textContent = ((cents + gst) / 100).toFixed(2);
    $("generate-receipt").disabled = cart.size === 0;
}

// Clears everything so the next customer starts fresh
async function startOver() {
    cart.clear();
    renderCart();
    $("orderForm").reset();
    $("message").textContent = "";
    show("orderScreen");

    try {
        const products = await api("/api/products");

        $("products").replaceChildren(...products.map(productCard));
    } catch (error) {
        $("message").textContent = error.message;
    }
}

$("orderForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (cart.size === 0) return;

    $("generate-receipt").disabled = true;

    try {
        const order = await api("/api/kiosk/orders", {
            customerName: $("customerName").value,
            items: [...cart].map(([productId, { quantity }]) => ({ productId, quantity }))
        });

        $("ticket").textContent = order.ticket;
        $("doneTotal").textContent = order.totalAmount.toFixed(2);
        $("message").textContent = "";
        show("doneScreen");
    } catch (error) {
        $("message").textContent = error.message;
        $("generate-receipt").disabled = false;
    }
});

$("reset-order").addEventListener("click", startOver);
$("newOrder").addEventListener("click", startOver);

// Reset after 60 seconds without anyone touching the screen
function restartIdleTimer() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(startOver, 60000);
}
["pointerdown", "keydown"].forEach(type => document.addEventListener(type, restartIdleTimer));

startOver();