document.addEventListener("DOMContentLoaded", () => {

    console.log("Dashboard JavaScript loaded successfully");


    // ==========================================
    // SELECT HTML ELEMENTS
    // ==========================================

    const navButtons = document.querySelectorAll(".nav-button");

    const views = document.querySelectorAll(".view");

    const adminOnlyElements =
        document.querySelectorAll("[data-admin-only]");

    const dashboardHeading =
        document.getElementById("dashboardHeading");

    const dashboardMessage =
        document.getElementById("dashboardMessage");


    // ==========================================
    // CURRENT USER AND APPLICATION STATE
    // ==========================================

    let currentUser = null;

    let currentRole = null;

    let currentView = "dashboard";

    let selectedStatus = "All";

    let searchValue = "";


    // ==========================================
    // ROLE-BASED PERMISSIONS
    // ==========================================

    const permissions = {

        admin: [
            "dashboard",
            "orders",
            "menu",
            "inventory",
            "sales",
            "staff"
        ],

        employee: [
            "dashboard",
            "orders",
            "menu",
            "inventory"
        ]

    };


    // Check if current user is an admin

    function isAdmin() {

        return currentRole === "admin";

    }


    // Check if current user is an employee

    function isEmployee() {

        return currentRole === "employee";

    }


    // Check if user can access a particular view

    function canAccessView(viewName) {

        const allowedViews = permissions[currentRole] || [];

        return allowedViews.includes(viewName);

    }


    // ==========================================
    // RETRIEVE LOGGED-IN USER
    // ==========================================

    async function getCurrentUser() {

        const response = await fetch("/api/me", {

            method: "GET",

            credentials: "same-origin"

        });

        // Check if session has expired

        if (
            response.redirected ||
            response.status === 401
        ) {

            window.location.href = "/login";

            return null;

        }

        // Check for other server errors

        if (!response.ok) {

            throw new Error(
                "Unable to retrieve user information."
            );

        }

        const user = await response.json();

        return user;

    }


    // ==========================================
    // APPLY ROLE-BASED VISIBILITY
    // ==========================================

    function applyPermissions() {

        // Show admin-only elements to admins

        adminOnlyElements.forEach(element => {

            element.hidden = !isAdmin();

        });


        // Show only permitted navigation buttons

        navButtons.forEach(button => {

            const viewName = button.dataset.view;

            button.hidden = !canAccessView(viewName);

        });


        // Hide restricted views

        views.forEach(view => {

            view.hidden = !canAccessView(view.id);

        });


        // Update dashboard heading

        if (dashboardHeading) {

            if (isAdmin()) {

                dashboardHeading.textContent =
                    "Admin Dashboard";

            } else if (isEmployee()) {

                dashboardHeading.textContent =
                    "Employee Dashboard";

            }

        }

        console.log("Current role:", currentRole);

        console.log(
            "Allowed views:",
            permissions[currentRole]
        );

    }


    // ==========================================
    // SPA NAVIGATION
    // ==========================================

    function showView(viewName) {

        // Prevent unauthorized navigation

        if (!canAccessView(viewName)) {

            console.warn(
                "Access denied for view:",
                viewName
            );

            return;

        }


        const selectedView =
            document.getElementById(viewName);


        // Check if selected view exists

        if (!selectedView) {

            console.error(
                "View not found:",
                viewName
            );

            return;

        }


        // Hide all views

        views.forEach(view => {

            view.classList.remove("active");

        });


        // Remove active class from navigation buttons

        navButtons.forEach(button => {

            button.classList.remove("active");

        });


        // Display selected view

        selectedView.classList.add("active");


        // Highlight selected navigation button

        navButtons.forEach(button => {

            if (button.dataset.view === viewName) {

                button.classList.add("active");

            }

        });


        // Store current view

        currentView = viewName;

        console.log("Current view:", currentView);


        // Load selected view functionality

        switch (viewName) {

            case "dashboard":

                loadDashboard();

                break;


            case "orders":

                loadOrders();

                break;


            case "menu":

                loadMenu();

                break;


            case "inventory":

                loadInventory();

                break;


            case "sales":

                loadSales();

                break;


            case "staff":

                loadStaff();

                break;

        }

    }


    // ==========================================
    // NAVIGATION BUTTON EVENTS
    // ==========================================

    navButtons.forEach(button => {

        button.addEventListener("click", () => {

            const selectedView = button.dataset.view;

            showView(selectedView);

        });

    });


    // ==========================================
    // DASHBOARD OVERVIEW
    // ==========================================

    function loadDashboard() {

        console.log("Loading dashboard overview");


        // Both admin and employee:
        // Retrieve total orders
        // Retrieve total menu items
        // Retrieve low stock count


        // Admin only:
        // Retrieve today's sales

        if (isAdmin()) {

            console.log(
                "Admin sales statistics permitted"
            );

        }

    }


    // ==========================================
    // ORDER MANAGEMENT
    // ==========================================

    function loadOrders() {

        console.log("Loading orders");

        console.log("Order status filter:", selectedStatus);

        console.log("Order search:", searchValue);


        // Both admin and employee:
        // Retrieve orders from MongoDB
        // Display orders in table
        // Update order status

    }


    // Order filter buttons

    const filterButtons =
        document.querySelectorAll(".filter-button");


    filterButtons.forEach(button => {

        button.addEventListener("click", () => {

            if (!canAccessView("orders")) {

                return;

            }


            filterButtons.forEach(btn => {

                btn.classList.remove("active");

            });


            button.classList.add("active");


            selectedStatus = button.dataset.status;


            console.log(
                "Selected order filter:",
                selectedStatus
            );


            loadOrders();

        });

    });


    // Order search

    const orderSearch =
        document.getElementById("orderSearch");


    if (orderSearch) {

        orderSearch.addEventListener("input", () => {

            if (!canAccessView("orders")) {

                return;

            }


            searchValue = orderSearch.value.trim();


            console.log(
                "Searching orders:",
                searchValue
            );


            loadOrders();

        });

    }


    // ==========================================
    // MENU INVENTORY
    // ==========================================

    function loadMenu() {

        console.log("Loading menu inventory");


        // Both admin and employee:
        // Retrieve products
        // Display menu items


        // Admin only:
        // Add products
        // Edit products
        // Delete products
        // Change product availability


        if (isAdmin()) {

            console.log(
                "Menu management permitted"
            );

        } else {

            console.log(
                "Menu is read-only for employees"
            );

        }

    }


    // Add menu item button

    const addMenuItemButton =
        document.getElementById("addMenuItemButton");


    if (addMenuItemButton) {

        addMenuItemButton.addEventListener("click", () => {

            if (!isAdmin()) {

                console.warn(
                    "Only admins can add menu items"
                );

                return;

            }


            console.log("Add menu item clicked");


            // Future implementation:
            // Open add product form

        });

    }


    // ==========================================
    // INVENTORY MANAGEMENT
    // ==========================================

    function loadInventory() {

        console.log("Loading inventory management");


        // Both admin and employee:
        // Retrieve inventory from MongoDB
        // Display stock quantities
        // Calculate low stock alerts
        // Calculate out of stock items
        // Update stock quantities
        // Restock products


        // Admin only:
        // Add inventory records
        // Delete inventory records


        if (isAdmin()) {

            console.log(
                "Full inventory management permitted"
            );

        } else {

            console.log(
                "Employee stock updates permitted"
            );

        }

    }


    // Add inventory button

    const addInventoryButton =
        document.getElementById("addInventoryButton");


    if (addInventoryButton) {

        addInventoryButton.addEventListener("click", () => {

            if (!isAdmin()) {

                console.warn(
                    "Only admins can add inventory"
                );

                return;

            }


            console.log("Add inventory clicked");


            // Future implementation:
            // Open inventory form

        });

    }


    // ==========================================
    // SALES REPORTING - ADMIN ONLY
    // ==========================================

    function loadSales() {

        if (!isAdmin()) {

            console.warn(
                "Sales reporting is restricted to admins"
            );

            return;

        }


        console.log("Loading sales reports");


        // Future implementation:
        // Retrieve transactions
        // Calculate total revenue
        // Calculate total orders
        // Calculate average order value

    }


    // Sales date range

    const salesDateRange =
        document.getElementById("salesDateRange");


    if (salesDateRange) {

        salesDateRange.addEventListener("change", () => {

            if (!isAdmin()) {

                return;

            }


            console.log(
                "Selected date range:",
                salesDateRange.value
            );


            loadSales();

        });

    }


    // Print sales report

    const printSalesButton =
        document.getElementById("printSalesButton");


    if (printSalesButton) {

        printSalesButton.addEventListener("click", () => {

            if (!isAdmin()) {

                console.warn(
                    "Only admins can print sales reports"
                );

                return;

            }


            if (currentView === "sales") {

                window.print();

            }

        });

    }


    // ==========================================
    // STAFF MANAGEMENT - ADMIN ONLY
    // ==========================================

    function loadStaff() {

        if (!isAdmin()) {

            console.warn(
                "Staff management is restricted to admins"
            );

            return;

        }


        console.log("Loading staff management");


        // Future implementation:
        // Retrieve staff accounts
        // Display staff usernames
        // Display staff emails
        // Display staff roles
        // Update staff roles

    }


    // ==========================================
    // INITIALIZE APPLICATION
    // ==========================================

    async function initializeDashboard() {

        try {

            // Hide restricted elements before role detection

            adminOnlyElements.forEach(element => {

                element.hidden = true;

            });


            // Disable navigation until user is verified

            navButtons.forEach(button => {

                button.disabled = true;

            });


            // Retrieve logged-in user

            currentUser = await getCurrentUser();


            if (!currentUser) {

                return;

            }


            // Retrieve user role

            currentRole = currentUser.role;


            // Reject unauthorized users

            if (!isAdmin() && !isEmployee()) {

                window.location.href = "/";

                return;

            }


            // Ensure user logged in as staff

            if (currentUser.loginAs !== "staff") {

                window.location.href = "/";

                return;

            }


            // Apply permissions

            applyPermissions();


            // Enable navigation

            navButtons.forEach(button => {

                button.disabled =
                    !canAccessView(button.dataset.view);

            });


            // Display dashboard overview

            showView("dashboard");


            console.log(
                "Dashboard initialized successfully"
            );

        } catch (error) {

            console.error(
                "Dashboard initialization failed:",
                error
            );


            if (dashboardMessage) {

                dashboardMessage.textContent =
                    "Unable to load dashboard. Please refresh or log in again.";

                dashboardMessage.classList.add("error");

            }

        }

    }


    // Start the application

    initializeDashboard();

});