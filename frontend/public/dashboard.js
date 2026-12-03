// Select all navigation buttons
const navButtons = document.querySelectorAll(".nav-button");

// Select all views
const views = document.querySelectorAll(".view");

// Add click events to all navigation buttons
navButtons.forEach(button => {

    button.addEventListener("click", () => {

        // Get the selected view
        const selectedView = button.dataset.view;

        // Switch to the selected view
        showView(selectedView);

    });

});

// Function to switch between views
function showView(viewName) {

    // Find the selected section
    const selectedView = document.getElementById(viewName);

    if (!selectedView) {
        return;
    }

    // Hide all views
    views.forEach(view => {
        view.classList.remove("active");
    });

    // Remove active class from all navigation buttons
    navButtons.forEach(button => {
        button.classList.remove("active");
    });

    // Display the selected view
    selectedView.classList.add("active");

    // Highlight the selected navigation button
    navButtons.forEach(button => {
        if (button.dataset.view === viewName) {
            button.classList.add("active");
        }
    });

}

// Display dashboard when the page first loads
showView("dashboard");


/* ==========================================
   DASHBOARD VIEW LOGIC
   ========================================== */

// Future implementation


/* ==========================================
   ORDER MANAGEMENT VIEW LOGIC
   ========================================== */

// Future implementation


/* ==========================================
   MENU INVENTORY VIEW LOGIC
   ========================================== */

// Future implementation


/* ==========================================
   INVENTORY MANAGEMENT VIEW LOGIC
   ========================================== */

// Future implementation


/* ==========================================
   SALES REPORTING VIEW LOGIC
   ========================================== */

// Future implementation