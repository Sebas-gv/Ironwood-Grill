document.addEventListener("DOMContentLoaded", () => {

    const logoutButton = document.getElementById(
        "customerLogoutButton"
    );

    if (!logoutButton) return;

    // Check if the customer is logged in
    async function checkLoginStatus() {

        try {

            const response = await fetch("/api/me", {
                method: "GET",
                credentials: "include",
                cache: "no-store"
            });

            // Redirect if the session has expired
            if (!response.ok || response.redirected) {
                window.location.replace("/login");
                return;
            }

            const user = await response.json();

            // Show logout button for customer sessions
            logoutButton.hidden = user.loginAs !== "customer";

        } catch (error) {

            console.error("Authentication error:", error);
            logoutButton.hidden = true;

        }
    }

    // Handle customer logout
    logoutButton.addEventListener("click", async () => {

        try {

            logoutButton.disabled = true;

            const response = await fetch("/logout", {
                method: "POST",
                credentials: "include"
            });

            if (!response.ok) {
                throw new Error("Logout failed");
            }

            // Redirect to login page
            window.location.replace("/login");

        } catch (error) {

            console.error("Logout error:", error);

            alert("Unable to log out. Please try again.");

            logoutButton.disabled = false;

        }
    });

    // Check login status when the page loads
    checkLoginStatus();

    // Recheck authentication when using browser Back
    window.addEventListener("pageshow", (event) => {
        if (event.persisted) {
            checkLoginStatus();
        }
    });

});