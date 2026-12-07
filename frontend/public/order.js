
// ==========================================
// CUSTOMER ORDER TRACKING
// ==========================================

const activeOrders = document.getElementById("activeOrders");
const orderHistory = document.getElementById("orderHistory");
const orderTemplate = document.getElementById("orderTemplate");
const refreshButton = document.getElementById("refreshOrders");
const loadingMessage = document.getElementById("loadingMessage");
const orderError = document.getElementById("orderError");

// Match the MongoDB order statuses
const statusSteps = [
    "Pending",
    "Preparing",
    "Ready",
    "Completed"
];

// Customer-friendly status labels
const statusLabels = {
    Pending: "Order Placed",
    Preparing: "Preparing",
    Ready: "Ready for Pickup",
    Completed: "Completed"
};

// Messages displayed to customers
const statusMessages = {
    Pending: "Your order has been received.",
    Preparing: "Your order is being prepared by our kitchen.",
    Ready: "Your order is ready for pickup!",
    Completed: "Thank you for ordering from Ironwood Grill!"
};

let isLoading = false;

// ==========================================
// FORMAT PRICE
// ==========================================

function formatPrice(amount) {

    return Number(amount).toLocaleString("en-CA", {
        style: "currency",
        currency: "CAD"
    });

}

// ==========================================
// FORMAT DATE
// ==========================================

function formatDate(date) {

    return new Date(date).toLocaleString("en-CA", {
        dateStyle: "medium",
        timeStyle: "short"
    });

}

// ==========================================
// FETCH CUSTOMER ORDERS
// ==========================================

async function loadOrders() {

    if (isLoading) return;

    isLoading = true;

    loadingMessage.hidden = false;
    orderError.hidden = true;
    refreshButton.disabled = true;

    try {

        const response = await fetch("/api/customer/orders", {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store"
        });

        if ([401, 403, 404].includes(response.status)) {

            activeOrders.replaceChildren();
            orderHistory.replaceChildren();

            if (response.status === 401) {
                throw new Error("Please log in to view your orders.");
            }

            throw new Error("Customer access is unavailable.");

        }

        if (!response.ok) {
            throw new Error("Unable to retrieve your orders.");
        }

        const orders = await response.json();

        if (!Array.isArray(orders)) {
            throw new Error("Invalid order data received.");
        }

        displayOrders(orders);

    } catch (error) {

        console.error("Order tracking error:", error);

        orderError.textContent = error.message;
        orderError.hidden = false;

    } finally {

        loadingMessage.hidden = true;
        refreshButton.disabled = false;
        isLoading = false;

    }

}

// ==========================================
// DISPLAY ACTIVE AND PREVIOUS ORDERS
// ==========================================

function displayOrders(orders) {

    activeOrders.replaceChildren();
    orderHistory.replaceChildren();

    // Orders that are not completed
    const currentOrders = orders.filter(order =>
        order.status !== "Completed"
    );

    // Completed orders
    const previousOrders = orders.filter(order =>
        order.status === "Completed"
    );

    // Display active orders
    if (currentOrders.length === 0) {

        showEmptyMessage(
            activeOrders,
            "You currently have no active orders."
        );

    } else {

        currentOrders.forEach(order => {

            activeOrders.appendChild(
                createOrderCard(order)
            );

        });

    }

    // Display order history
    if (previousOrders.length === 0) {

        showEmptyMessage(
            orderHistory,
            "You have no previous orders."
        );

    } else {

        previousOrders.forEach(order => {

            orderHistory.appendChild(
                createOrderCard(order)
            );

        });

    }

}

// ==========================================
// EMPTY ORDER MESSAGE
// ==========================================

function showEmptyMessage(container, message) {

    const paragraph = document.createElement("p");

    paragraph.className = "empty-orders";
    paragraph.textContent = message;

    container.appendChild(paragraph);

}

// ==========================================
// CREATE ORDER CARD
// ==========================================

function createOrderCard(order) {

    const card = orderTemplate.content.cloneNode(true);

    const status = order.status;

    // Display order ID
    card.querySelector(".order-id").textContent =
        `Order #${order._id}`;

    // Display order date
    card.querySelector(".order-date").textContent =
        formatDate(order.createdAt);

    // Display current status
    card.querySelector(".order-status").textContent =
        statusLabels[status] || status || "Unknown";

    // Display customer message
    card.querySelector(".status-message").textContent =
        statusMessages[status] || "Order status unavailable.";

    // ======================================
    // UPDATE PROGRESS BAR
    // ======================================

    const currentStep = statusSteps.indexOf(status);

    const progressSteps =
        card.querySelectorAll(".progress-step");

    progressSteps.forEach((step, index) => {

        if (index < currentStep || status === "Completed") {

            step.classList.add("completed");

            step.querySelector(".step-circle").textContent = "✓";

        } else if (index === currentStep) {

            step.classList.add("active");

        }

    });

    // ======================================
    // DISPLAY ORDERED PRODUCTS
    // ======================================

    const itemsContainer =
        card.querySelector(".order-items");

    const items = order.items || [];

    items.forEach(item => {

        const itemRow = document.createElement("div");

        itemRow.className = "order-item";

        const itemName = document.createElement("span");

        itemName.textContent =
            `${item.quantity} × ${item.productId?.name || "Menu Item"}`;

        const itemPrice = document.createElement("span");

        itemPrice.textContent =
            formatPrice(item.price * item.quantity);

        itemRow.appendChild(itemName);
        itemRow.appendChild(itemPrice);

        itemsContainer.appendChild(itemRow);

    });

    // Display total including GST
    card.querySelector(".total-amount").textContent =
        formatPrice(order.totalAmount);

    return card;

}

// ==========================================
// REFRESH BUTTON
// ==========================================

refreshButton.addEventListener("click", loadOrders);

// Load orders when the page opens
loadOrders();

// Automatically refresh every 15 seconds
setInterval(loadOrders, 15000);
