
// ==========================================
// DASHBOARD ELEMENTS AND CONFIGURATION
// ==========================================

const navButtons = document.querySelectorAll(".nav-button");
const views = document.querySelectorAll(".view");
const adminOnlyElements = document.querySelectorAll("[data-admin-only]");

const mg = id => document.getElementById(id);
const managementBase = "/api/management/";

let currentUser = null;
let managementOrders = [];
let orderFilter = "All";
let salesRequest = 0;

const managementStates = [
    "Pending",
    "Preparing",
    "Ready",
    "Completed"
];


// ==========================================
// ROLE-BASED PERMISSIONS
// ==========================================

const rolePermissions = {

    admin: {
        views: [
            "dashboard",
            "orders",
            "menu",
            "inventory",
            "sales",
            "staff"
        ],

        canAddMenu: true,
        canEditMenu: true,
        canAddInventory: true,
        canUpdateInventory: true,
        canDeleteInventory: true,
        canUpdateOrders: true,
        canViewSales: true,
        canManageStaff: true
    },

    employee: {
        views: [
            "dashboard",
            "orders",
            "menu",
            "inventory"
        ],

        canAddMenu: false,
        canEditMenu: false,
        canAddInventory: false,
        canUpdateInventory: true,
        canDeleteInventory: false,
        canUpdateOrders: true,
        canViewSales: false,
        canManageStaff: false
    }
};


function hasPermission(permission) {

    return rolePermissions[currentUser?.role]
        ?.[permission] === true;

}


function canAccessView(viewName) {

    return rolePermissions[currentUser?.role]
        ?.views.includes(viewName) === true;

}


// ==========================================
// REUSABLE API HELPER
// ==========================================

async function managementFetch(
    url,
    method = "GET",
    body
) {

    const options = {
        method,
        credentials: "same-origin"
    };

    if (body !== undefined) {

        options.headers = {
            "Content-Type": "application/json"
        };

        options.body = JSON.stringify(body);

    }

    const response = await fetch(url, options);

    if (response.status === 401) {

        window.location.href = "/login";
        throw new Error("Please log in again.");

    }

    const data = await response.json();

    if (!response.ok) {

        throw new Error(
            data.message || "Request failed."
        );

    }

    return data;

}


function money(amount) {

    return "$" + Number(amount).toFixed(2);

}


function setMessage(id, message) {

    const element = mg(id);

    if (element) {
        element.textContent = message;
    }

}


// ==========================================
// AUTHENTICATION AND VISIBILITY
// ==========================================

async function loadCurrentUser() {

    const user = await managementFetch(
        managementBase + "me"
    );

    if (
        !["admin", "employee"].includes(user.role) ||
        user.loginAs !== "staff"
    ) {

        window.location.href = "/";
        return null;

    }

    return user;

}


function applyRolePermissions() {

    const isAdmin = currentUser.role === "admin";

    adminOnlyElements.forEach(element => {
        element.hidden = !isAdmin;
    });

    navButtons.forEach(button => {

        button.hidden =
            !canAccessView(button.dataset.view);

    });

    views.forEach(view => {

        view.hidden = !canAccessView(view.id);

        if (view.hidden) {
            view.classList.remove("active");
        }

    });

    mg("dashboardHeading").textContent = isAdmin
        ? "Admin Dashboard"
        : "Employee Dashboard";

    document.title = isAdmin
        ? "Admin Dashboard | Ironwood Grill"
        : "Employee Dashboard | Ironwood Grill";

    mg("addMenuItemButton").hidden =
        !hasPermission("canAddMenu");

    mg("addInventoryButton").hidden =
        !hasPermission("canAddInventory");

    if (mg("addMenuItemPanel")) {
        mg("addMenuItemPanel").hidden = true;
    }

}


// ==========================================
// SPA NAVIGATION
// ==========================================

function showView(viewName) {

    if (!canAccessView(viewName)) {
        return;
    }

    const selectedView = mg(viewName);

    if (!selectedView) {
        return;
    }

    views.forEach(view => {
        view.classList.remove("active");
    });

    navButtons.forEach(button => {

        button.classList.toggle(
            "active",
            button.dataset.view === viewName
        );

    });

    selectedView.classList.add("active");

    const loaders = {
        dashboard: loadOverview,
        orders: loadOrders,
        menu: loadMenuItems,
        inventory: loadInventory,
        sales: loadSales,
        staff: loadStaff
    };

    loaders[viewName]?.();

}


function initializeNavigation() {

    navButtons.forEach(button => {

        button.addEventListener("click", () => {

            showView(button.dataset.view);

        });

    });

}


// ==========================================
// REUSABLE TABLE FUNCTIONS
// ==========================================

function cells(row, values) {

    values.forEach(value => {

        row.insertCell().textContent =
            value ?? "—";

    });

}


function tableRows(id, rows, columns, render) {

    const table = mg(id);

    table.replaceChildren();

    if (!rows.length) {

        const row = table.insertRow();
        const cell = row.insertCell();

        cell.colSpan = columns;
        cell.textContent = "No records to display.";

        return;

    }

    rows.forEach(item => {

        render(table.insertRow(), item);

    });

}


function actionButton(
    cell,
    label,
    handler,
    messageId
) {

    const button = document.createElement("button");

    button.type = "button";
    button.className = "gold-button management-action";
    button.textContent = label;

    button.style.marginRight = "8px";
    button.style.marginBottom = "5px";

    cell.append(button);

    button.addEventListener("click", async () => {

        button.disabled = true;

        try {

            await handler();

        } catch (error) {

            setMessage(messageId, error.message);

        } finally {

            button.disabled = false;

        }

    });

}


// ==========================================
// DASHBOARD OVERVIEW
// ==========================================

async function loadOverview() {

    if (!canAccessView("dashboard")) {
        return;
    }

    setMessage("dashboardMessage", "Loading...");

    try {

        const data = await managementFetch(
            managementBase + "dashboard"
        );

        mg("dashboardTotalOrders").textContent =
            data.totalOrders;

        mg("dashboardMenuItems").textContent =
            data.menuItems;

        mg("dashboardLowStock").textContent =
            data.lowStock;

        if (hasPermission("canViewSales")) {

            mg("dashboardTodaySales").textContent =
                money(data.todaySales);

        }

        setMessage("dashboardMessage", "");

    } catch (error) {

        setMessage(
            "dashboardMessage",
            error.message
        );

    }

}


// ==========================================
// ORDER MANAGEMENT
// ==========================================

async function loadOrders() {

    if (!canAccessView("orders")) {
        return;
    }

    setMessage("ordersMessage", "Loading orders...");

    try {

        managementOrders = await managementFetch(
            managementBase + "orders"
        );

        renderOrders();

        setMessage("ordersMessage", "");

    } catch (error) {

        setMessage("ordersMessage", error.message);

    }

}

// Kiosk orders have no account, so show the name and ticket number
function orderCustomer(order) {
    if (order.customerId) return order.customerId.username;

    const ticket = order._id.slice(-4).toUpperCase();
    return `${order.customerName || "Kiosk"} · #${ticket}`;
}

function renderOrders() {

    const query = mg("orderSearch")
        .value.trim().toLowerCase();

    const filteredOrders = managementOrders.filter(order => {

        const matchesStatus =
            orderFilter === "All" ||
            order.status === orderFilter;

        const searchText = (
            order._id + " " + orderCustomer(order)
        ).toLowerCase();

        return matchesStatus &&
            searchText.includes(query);

    });

    tableRows(
        "ordersTableBody",
        filteredOrders,
        5,
        (row, order) => {

            cells(row, [
                order._id,
                orderCustomer(order),
                money(order.totalAmount),
                order.status
            ]);

            const actionCell = row.insertCell();

            const nextStatus = managementStates[
                managementStates.indexOf(order.status) + 1
            ];

            if (
                nextStatus &&
                hasPermission("canUpdateOrders")
            ) {

                actionButton(

                    actionCell,

                    "Mark " + nextStatus,

                    async () => {

                        await managementFetch(

                            managementBase +
                            "orders/" +
                            order._id +
                            "/status",

                            "PATCH",

                            {
                                status: nextStatus
                            }

                        );

                        await loadOrders();
                    },
                    "ordersMessage"
                );

            } else {

                actionCell.textContent = "—";

            }
        }
    );
}


// ==========================================
// MENU INVENTORY
// ==========================================

async function loadMenuItems() {

    if (!canAccessView("menu")) {
        return;
    }

    setMessage("menuMessage", "Loading menu items...");

    try {

        const products = await managementFetch(
            managementBase + "products"
        );

        displayMenuItems(products);

        setMessage("menuMessage", "");

    } catch (error) {

        setMessage("menuMessage", error.message);

    }

}


function displayMenuItems(products) {

    let index = 0;

    tableRows(
        "menuTableBody",
        products,
        6,

        (row, product) => {

            index++;

            cells(row, [
                index,
                product.name,
                product.category,
                money(product.price)
            ]);

            const statusCell = row.insertCell();

            statusCell.textContent = product.available
                ? "Active"
                : "Inactive";

            statusCell.className = product.available
                ? "status-active"
                : "status-inactive";

            const actionCell = row.insertCell();

            if (hasPermission("canEditMenu")) {

                actionButton(

                    actionCell,
                    "Edit",
                    () => editProduct(product),
                    "menuMessage"

                );

                actionButton(

                    actionCell,

                    product.available
                        ? "Deactivate"
                        : "Activate",

                    async () => {

                        if (!confirm(
                            "Change availability for " +
                            product.name + "?"
                        )) {
                            return;
                        }

                        await managementFetch(

                            "/api/products/" + product._id,

                            "PATCH",

                            {
                                available: !product.available
                            }

                        );

                        await loadMenuItems();

                    },

                    "menuMessage"

                );

            } else {

                actionCell.textContent = "View only";

            }

        }

    );

}


// ==========================================
// ADD MENU ITEM
// ==========================================

function initializeMenuForm() {

    const panel = mg("addMenuItemPanel");
    const form = mg("addMenuItemForm");
    const addButton = mg("addMenuItemButton");
    const cancelButton = mg("cancelMenuItemButton");

    if (!panel || !form || !cancelButton) {
        return;
    }

    panel.hidden = true;

    if (!hasPermission("canAddMenu")) {
        return;
    }

    addButton.addEventListener("click", () => {

        form.reset();

        setMessage("addMenuItemMessage", "");

        panel.hidden = false;

        mg("productName").focus();

    });

    cancelButton.addEventListener("click", () => {

        form.reset();

        setMessage("addMenuItemMessage", "");

        panel.hidden = true;

    });

    form.addEventListener("submit", createMenuItem);

}


async function createMenuItem(event) {

    event.preventDefault();

    if (!hasPermission("canAddMenu")) {
        return;
    }

    const saveButton = mg("saveMenuItemButton");
    const cancelButton = mg("cancelMenuItemButton");
    const addButton = mg("addMenuItemButton");

    if (saveButton.disabled) {
        return;
    }

    const product = {

        name: mg("productName").value.trim(),

        description:
            mg("productDescription").value.trim(),

        category:
            mg("productCategory").value.trim(),

        price:
            mg("productPrice").valueAsNumber,

        imageUrl:
            mg("productImage").value.trim(),

        available:
            mg("productAvailable").checked

    };

    if (
        !product.name ||
        !product.description ||
        !product.category ||
        !product.imageUrl ||
        !Number.isFinite(product.price) ||
        product.price < 0
    ) {

        setMessage(
            "addMenuItemMessage",
            "Please complete all fields correctly."
        );

        return;

    }

    saveButton.disabled = true;
    cancelButton.disabled = true;
    addButton.disabled = true;

    saveButton.textContent = "Saving...";

    try {

        await managementFetch(
            "/api/products",
            "POST",
            product
        );

        mg("addMenuItemForm").reset();

        setMessage(
            "addMenuItemMessage",
            "Menu item added successfully!"
        );

        await loadMenuItems();

    } catch (error) {

        setMessage(
            "addMenuItemMessage",
            error.message
        );

    } finally {

        saveButton.disabled = false;
        cancelButton.disabled = false;
        addButton.disabled = false;

        saveButton.textContent = "Save Item";

    }

}


// ==========================================
// EDIT MENU ITEM
// ==========================================

async function editProduct(product) {

    if (!hasPermission("canEditMenu")) {
        return;
    }

    const updates = {};

    const fields = [
        ["name", "Item name"],
        ["description", "Description"],
        ["category", "Category"],
        ["price", "Price"],
        ["imageUrl", "Image path"]
    ];

    for (const [field, label] of fields) {

        const value = prompt(label, product[field]);

        if (value === null) {
            return;
        }

        if (!value.trim()) {

            throw new Error(
                label + " is required."
            );

        }

        updates[field] = field === "price"
            ? Number(value)
            : value.trim();

    }

    if (
        !Number.isFinite(updates.price) ||
        updates.price < 0
    ) {

        throw new Error("Invalid price.");

    }

    await managementFetch(
        "/api/products/" + product._id,
        "PATCH",
        updates
    );

    await loadMenuItems();

}


// ==========================================
// INVENTORY MANAGEMENT
// ==========================================

async function loadInventory() {

    if (!canAccessView("inventory")) {
        return;
    }

    setMessage(
        "inventoryMessage",
        "Loading inventory..."
    );

    try {

        const { items, threshold } =
            await managementFetch(
                managementBase + "inventory"
            );

        mg("inventoryTotalItems").textContent =
            items.length;

        mg("inventoryLowStock").textContent =
            items.filter(
                item => item.quantityInStock <= threshold
            ).length;

        mg("inventoryOutOfStock").textContent =
            items.filter(
                item => item.quantityInStock === 0
            ).length;

        tableRows(

            "inventoryTableBody",
            items,
            5,

            (row, item) => {

                const status =
                    item.quantityInStock === 0
                        ? "Out of stock"
                        : item.quantityInStock <= threshold
                            ? "Low stock"
                            : "In stock";

                cells(row, [

                    item.productId?.name || "Missing product",

                    item.quantityInStock,

                    threshold,

                    status

                ]);

                const actionCell = row.insertCell();

                if (hasPermission("canUpdateInventory")) {

                    actionButton(

                        actionCell,

                        "Update Stock",

                        async () => {

                            const quantityInStock =
                                askStock(item.quantityInStock);

                            if (quantityInStock === null) {
                                return;
                            }

                            await managementFetch(

                                managementBase +
                                "inventory/" + item._id,

                                "PATCH",

                                { quantityInStock }

                            );

                            await loadInventory();

                        },

                        "inventoryMessage"

                    );

                }

                if (hasPermission("canDeleteInventory")) {

                    actionButton(

                        actionCell,

                        "Remove",

                        async () => {

                            if (!confirm(
                                "Remove this inventory record?"
                            )) {
                                return;
                            }

                            await managementFetch(

                                managementBase +
                                "inventory/" + item._id,

                                "DELETE"

                            );

                            await loadInventory();

                        },

                        "inventoryMessage"

                    );

                }

            }

        );

        setMessage("inventoryMessage", "");

    } catch (error) {

        setMessage(
            "inventoryMessage",
            error.message
        );

    }

}


// ==========================================
// VALIDATE STOCK QUANTITY
// ==========================================

function askStock(initial = 0) {

    const value = prompt(
        "Enter stock quantity:",
        initial
    );

    if (value === null) {
        return null;
    }

    const quantity = Number(value);

    if (
        !value.trim() ||
        !Number.isSafeInteger(quantity) ||
        quantity < 0
    ) {

        throw new Error(
            "Enter a non-negative whole number."
        );

    }

    return quantity;

}


// ==========================================
// ADD INVENTORY RECORD
// ==========================================

async function addInventory() {

    if (!hasPermission("canAddInventory")) {
        return;
    }

    const [products, inventory] = await Promise.all([

        managementFetch(
            managementBase + "products"
        ),

        managementFetch(
            managementBase + "inventory"
        )

    ]);

    const choices = products.filter(product =>

        !inventory.items.some(item =>

            item.productId?._id === product._id

        )

    );

    if (!choices.length) {

        throw new Error(
            "All products already have inventory records."
        );

    }

    const productList = choices.map(

        (product, index) =>
            `${index + 1}. ${product.name}`

    ).join("\n");

    const choice = prompt(
        "Choose a product number:\n" + productList
    );

    if (choice === null) {
        return;
    }

    const product = choices[Number(choice) - 1];

    if (!product) {

        throw new Error(
            "Invalid product selection."
        );

    }

    const quantityInStock = askStock();

    if (quantityInStock === null) {
        return;
    }

    await managementFetch(

        managementBase + "inventory",

        "POST",

        {
            productId: product._id,
            quantityInStock
        }

    );

    await loadInventory();

}


// ==========================================
// SALES REPORTING - ADMIN ONLY
// ==========================================

async function loadSales() {

    if (!hasPermission("canViewSales")) {
        return;
    }

    const request = ++salesRequest;

    const range = mg("salesDateRange").value;

    mg("printSalesButton").disabled = true;

    setMessage(
        "salesMessage",
        "Loading sales report..."
    );

    try {

        const data = await managementFetch(

            managementBase +
            "sales?range=" +
            encodeURIComponent(range)

        );

        if (request !== salesRequest) {
            return;
        }

        mg("salesTotalRevenue").textContent =
            money(data.revenue);

        mg("salesTotalOrders").textContent =
            data.totalOrders;

        mg("salesAverageOrder").textContent =
            money(data.average);

        tableRows(

            "salesTableBody",

            data.transactions,

            4,

            (row, transaction) => {

                cells(row, [

                    transaction.orderId,

                    transaction.customerId?.username ||
                        "Unknown",

                    money(transaction.amount),

                    new Date(
                        transaction.transactionDate
                    ).toLocaleString("en-CA", {
                        timeZone: "America/Edmonton"
                    })

                ]);

            }

        );

        setMessage(
            "salesMessage",
            "Paid transactions, including simulated payments."
        );

        mg("printSalesButton").disabled = false;

    } catch (error) {

        if (request === salesRequest) {

            setMessage(
                "salesMessage",
                error.message
            );

        }

    }

}


// ==========================================
// STAFF MANAGEMENT - ADMIN ONLY
// ==========================================

async function loadStaff() {

    if (!hasPermission("canManageStaff")) {
        return;
    }

    setMessage(
        "staffMessage",
        "Loading staff accounts..."
    );

    try {

        const users = await managementFetch(
            managementBase + "staff"
        );

        tableRows(

            "staffTableBody",

            users,

            4,

            (row, user) => {

                cells(row, [
                    user.username,
                    user.email,
                    user.role
                ]);

                const actionCell = row.insertCell();

                if (
                    user.username === currentUser.username
                ) {

                    actionCell.textContent =
                        "Current account";

                    return;

                }

                const select =
                    document.createElement("select");

                ["user", "employee", "admin"].forEach(role => {

                    const option =
                        document.createElement("option");

                    option.value = role;
                    option.textContent = role;

                    select.append(option);

                });

                select.value = user.role;

                actionCell.append(select);

                actionButton(

                    actionCell,

                    "Save Role",

                    async () => {

                        if (!confirm(

                            "Change " + user.username +
                            "'s role to " + select.value + "?"

                        )) {
                            return;
                        }

                        await managementFetch(

                            managementBase +
                            "staff/" +
                            user._id +
                            "/role",

                            "PATCH",

                            {
                                role: select.value
                            }

                        );

                        await loadStaff();

                    },

                    "staffMessage"

                );

            }

        );

        setMessage("staffMessage", "");

    } catch (error) {

        setMessage(
            "staffMessage",
            error.message
        );

    }

}


// ==========================================
// INITIALIZE MANAGEMENT CONTROLS
// ==========================================

function initializeManagementControls() {

    const filterButtons = document.querySelectorAll(
        "#orders .filter-button"
    );

    filterButtons.forEach(button => {

        button.addEventListener("click", () => {

            orderFilter = button.dataset.status;

            filterButtons.forEach(item => {

                item.classList.toggle(
                    "active",
                    item === button
                );

            });

            renderOrders();

        });

    });

    mg("orderSearch").addEventListener(
        "input",
        renderOrders
    );

    mg("addInventoryButton").addEventListener(
        "click",

        async () => {

            const button = mg("addInventoryButton");

            button.disabled = true;

            try {

                await addInventory();

            } catch (error) {

                setMessage(
                    "inventoryMessage",
                    error.message
                );

            } finally {

                button.disabled = false;

            }

        }

    );

    mg("salesDateRange").addEventListener(
        "change",
        loadSales
    );

    mg("printSalesButton").addEventListener(
        "click",

        () => {

            if (hasPermission("canViewSales")) {

                window.print();

            }

        }

    );

}


// ==========================================
// INITIALIZE DASHBOARD
// ==========================================

async function initializeDashboard() {

    try {

        currentUser = await loadCurrentUser();

        if (!currentUser) {
            return;
        }

        applyRolePermissions();

        initializeNavigation();

        initializeMenuForm();

        initializeManagementControls();

        showView("dashboard");

    } catch (error) {

        console.error(
            "Dashboard initialization failed:",
            error
        );

        setMessage(
            "dashboardMessage",
            error.message
        );

    }

}


// Start dashboard
initializeDashboard();
