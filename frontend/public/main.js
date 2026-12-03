console.log("Ironwood Grill JavaScript connected!");
const carouselImage = document.querySelector(".carousel img");
if (carouselImage) {
    console.log("Carousel image exists");

const nextButton = document.querySelector("#next-btn");

const previousButton = document.querySelector("#prev-btn"); 

const pauseButton = document.querySelector("#pause-btn");

const resumeButton = document.querySelector("#resume-btn");

nextButton.addEventListener("click", function () {
    console.log("Next button clicked!");

    showNextImage(); // code reusability
});

previousButton.addEventListener("click", function () {
    console.log("Previous Button clicked");
    currentImageIndex--;

    if (currentImageIndex < 0) { // jumps to the last image.
        currentImageIndex = foodImages.length - 1;
    }

    carouselImage.src = foodImages[currentImageIndex];
});

console.log(carouselImage);

console.log(carouselImage.getAttribute("src"));

const foodImages = [
    "images/ribeye.png",
    "images/burger.png",
    "images/salmon.png",
    "images/ribs.png",
    "images/filet-mignon.png",
    "images/grilled-chicken.png",
    "images/loaded-fries.png",
    "images/shrimp-skewers.png",
    "images/steak-tacos.png",
    "images/lava-cake.png"
];

console.log(foodImages[0]);

let currentImageIndex = 0;
carouselImage.src = foodImages[currentImageIndex];

function showNextImage() {
    currentImageIndex++;

    if (currentImageIndex >= foodImages.length) { // return to index 0
        currentImageIndex = 0;
    }

    carouselImage.src = foodImages[currentImageIndex];
}

let carouselTimer = setInterval(function () {
    // make the image change automatically every 4 sec.
    // carouselTimer is the timer id that lets JavaScript stop it.
    console.log("4 seconds passed!");

    showNextImage(); // code reusability.

}, 4000);

let isCarouselRunning = true;

pauseButton.addEventListener("click", function () {
    clearInterval(carouselTimer); // stop the timer and pause the carousel and clearInterval is a built-in JavaScript function that stops the timer.
    isCarouselRunning = false;
});

resumeButton.addEventListener("click", function () {
    console.log("Resume button clicked!");

    if (!isCarouselRunning) {
        carouselTimer = setInterval(showNextImage, 4000);
        isCarouselRunning = true;
    }
});

}


// <------------------------------- Current Year ------------------------------------------>

const currentYear = new Date().getFullYear(); // to get the date and year
console.log(currentYear);

const yearElement = document.querySelector("#current-year");

if (yearElement) {
    yearElement.textContent = currentYear;
}


// <------------------------------- Calgary Time ------------------------------------------>

const calgaryTimeElement = document.querySelector("#calgary-time"); // live Calgary clock.

function updateCalgaryTime() {
    const now = new Date();

    const calgaryTime = now.toLocaleTimeString("en-CA", {
        timeZone: "America/Edmonton",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true
    });

    if (calgaryTimeElement) {
        calgaryTimeElement.textContent = calgaryTime;
    }
}

updateCalgaryTime();
setInterval(updateCalgaryTime, 1000);


// <------------------------------- Calgary Weather ------------------------------------------>

const calgaryWeatherElement = document.querySelector("#calgary-weather"); // Adding Live Calgary Weather

function getCalgaryWeather() {

    const weatherURL = "https://api.open-meteo.com/v1/forecast?latitude=51.05&longitude=-114.07&current=temperature_2m";

    fetch(weatherURL)
        .then(response => {

            if (!response.ok) {
                throw new Error("Weather API request failed");
            }

            return response.json();
        })

        .then(data => {
            console.log(data);

            const temperature = data.current.temperature_2m;
            console.log(temperature);

            if (calgaryWeatherElement) {
                calgaryWeatherElement.textContent = `${temperature}°C`;
            }
        })

        .catch(error => {
            console.log("Weather request failed:", error);

            if (calgaryWeatherElement) {
                calgaryWeatherElement.textContent = "Weather unavailable";
            }
        });
}

getCalgaryWeather();
setInterval(getCalgaryWeather, 900000);


// <------------------------------- Menu ordering system ------------------------------------------>

// Menu items will be loaded dynamically from MongoDB.
let menuItems = [];

const orderTotalElement = document.querySelector("#order-total");
const orderSubtotalElement = document.querySelector("#order-subtotal");
const gstElement = document.querySelector("#gst-amount");
const cartCountElement = document.querySelector("#cart-count");
const cartItemsElement = document.querySelector("#cart-items"); // this selects the element that displays the list of items in the cart.


// <------------------------------- Quantity validation ------------------------------------------>

function validateQuantity(input, itemName) {

    let quantity = Number(input.value); // convert the value to a number

    if (!Number.isFinite(quantity)) {
        alert(`Please enter a valid quantity for ${itemName}.`);
        quantity = 0;
    }

    if (quantity > 20) {
        // this is to limit the quantity of each dish to 20
        alert(`You cannot order more than 20 ${itemName}.`);
        quantity = 20;
    }

    if (quantity < 0) {
        // this is to limit the quantity of each dish to 0
        alert(`You cannot order a negative quantity of ${itemName}.`);
        quantity = 0;
    }

    if (!Number.isInteger(quantity)) {
        // customers must order whole numbers
        alert(`You cannot order a decimal quantity of ${itemName}.`);
        quantity = Math.floor(quantity);
    }

    input.value = quantity; // show the corrected value in the input

    return quantity;
}


// <------------------------------- Calculate the order total ------------------------------------------>

function updateOrderTotal() {

    let orderTotalCents = 0; // calculate the total price in cents for the order
    let cartCount = 0; // calculate the total number of items in the cart

    if (cartItemsElement) {
        cartItemsElement.innerHTML = ""; // clear the cart items
    }

    menuItems.forEach(function (item) {
        // Get the quantity of the item
        const quantityInput = document.querySelector(`#${item.id}-quantity`); // what this does is it selects the input field for the quantity of each menu item based on its ID. For example, if the item ID is "ribeye", it will select the input field with the ID "ribeye-quantity".
        const subtotalElement = document.querySelector(`#${item.id}-subtotal`); // this selects the element that displays the subtotal for each menu item based on its ID. For example, if the item ID is "ribeye", it will select the element with the ID "ribeye-subtotal".

        if (!quantityInput || !subtotalElement) { // this codition checks if either the quantity input or the subtotal element does not exist. If either of them is missing, it will return early and not proceed with the calculation for that item.
            return;
        }

        const quantity = validateQuantity(quantityInput, item.name);  // validate the quantity and get the corrected value

        const totalCents = quantity * item.priceCents; // calculate the total price in cents

        const totalDollars = (totalCents / 100).toFixed(2);
        // convert cents to dollars and format to 2 decimal places

        subtotalElement.textContent = totalDollars;

        cartCount += quantity; // what this does is it adds the quantity of each item to the cartCount variable, which keeps track of the total number of items in the cart.
        orderTotalCents += totalCents;

        if (cartItemsElement && quantity > 0) {  
            const itemElement = document.createElement("div"); // create a new paragraph element to display the item name, quantity, and total price in the cart summary
            itemElement.classList.add("cart-item");


            // -------------------------Create a minus button to decrease the quantity of the item in the cart summary-----------------------------

            const minusButton = document.createElement("button"); 
            minusButton.textContent = "-";

            minusButton.setAttribute("type", "button");

            minusButton.setAttribute("aria-label", "Decrease quantity"); 

            minusButton.classList.add("cart-item-button"); 

            minusButton.addEventListener("click", function () { 
                quantityInput.value = Math.max(0, quantity - 1); // decrease the quantity by 1, but not below 0
                updateOrderTotal(); // update the order total after decreasing the quantity
            });

            //------------------Create a plus button to increase the quantity of the item in the cart summary-----------------------------

            const plusButton = document.createElement("button");
            plusButton.textContent = "+";

            plusButton.setAttribute("type", "button"); 

            plusButton.setAttribute("aria-label", "Increase quantity"); 

            plusButton.classList.add("cart-item-button"); 

            plusButton.addEventListener("click", function () { 
                quantityInput.value = Math.min(20, quantity + 1);
                updateOrderTotal(); // update the order total after increasing the quantity
            });

            // ----------------------Create a remove button to remove the item from the cart summary-----------------------------

            const removeButton = document.createElement("button");
            removeButton.setAttribute("type", "button");
            removeButton.setAttribute("aria-label", "Remove item");
            removeButton.classList.add("cart-item-button");

            removeButton.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg"
               width="18" height="18"
               viewBox="0 0 24 24"
               fill="none"
               stroke="currentColor"
               stroke-width="2"
               stroke-linecap="round"
               stroke-linejoin="round"
               aria-hidden="true">
               <path d="M3 6h18"/>
               <path d="M8 6V4h8v2"/>
               <path d="M19 6l-1 14H6L5 6"/>
               <path d="M10 11v6"/>
               <path d="M14 11v6"/>
              </svg>
            `; // use an SVG icon for the remove button

            removeButton.addEventListener("click", function () {
                quantityInput.value = 0; // set the quantity to 0
                updateOrderTotal(); 
            });

            const itemPrice = document.createElement("span"); // create a new span element to display the item price in the cart summary
            itemPrice.classList.add("cart-item-price"); // add a class to the span element for styling

            itemPrice.textContent = `$${totalDollars}`; 
            itemElement.textContent = `${item.name} × ${quantity}`; 

            // Create a container for the buttons
            const buttonContainer = document.createElement("div");
            buttonContainer.classList.add("cart-item-buttons");

            // Add the buttons to the container
            buttonContainer.appendChild(minusButton); 
            buttonContainer.appendChild(plusButton); 
            buttonContainer.appendChild(removeButton); 

            //dd the price and button container to the cart item
            itemElement.appendChild(itemPrice); // add the span element to the paragraph element
            itemElement.appendChild(buttonContainer); // add the button container to the paragraph element

            cartItemsElement.appendChild(itemElement); // add the paragraph element to the cart summary section
            }
    });


       if (cartCountElement) { // what this does is it checks if the cartCountElement exists before trying to update its text content. If it exists, it updates the text content with the current cart count.
            cartCountElement.textContent = cartCount; // update the cart count in the order summary section
        }
        
        // Disable the receipt button when the cart is empty
       if (generateReceiptButton) {
          generateReceiptButton.disabled = cartCount === 0 || isSubmittingOrder;
       }

        // Check if the cart is empty and display a message in the cart
         if (cartCount === 0 && cartItemsElement) {
            const emptyMessage = document.createElement("p");
            emptyMessage.classList.add("empty-cart-message");
            emptyMessage.textContent = "Your cart is empty";
            cartItemsElement.appendChild(emptyMessage);
         }

    const gstCents = Math.round(orderTotalCents * 0.05);
    // calculate the GST in cents (5% of the order total)

    const finalTotalCents = orderTotalCents + gstCents;
    // calculate the final total in cents (order total + GST)

    if (orderSubtotalElement) {
        orderSubtotalElement.textContent = (orderTotalCents / 100).toFixed(2);
    }

    if (gstElement) {
        gstElement.textContent = (gstCents / 100).toFixed(2);
    }

    if (orderTotalElement) {
        orderTotalElement.textContent = (finalTotalCents / 100).toFixed(2);
    }
}

function initializeMenuControls() {

// Add an event listener to every quantity input that recalculates the order.

menuItems.forEach(function (item) {

    const quantityInput = document.querySelector(`#${item.id}-quantity`);

    if (quantityInput) {
        quantityInput.addEventListener("input", updateOrderTotal);
    }
});

// Quantity buttons for all dishes
menuItems.forEach(function (item) {

    const quantityInput = document.querySelector(`#${item.id}-quantity`);

    if (!quantityInput) {
        return;
    }

    const controls = quantityInput.closest(".menu-quantity-controls");

    if (!controls) {
        return;
    }

    const plusButton = controls.querySelector(".menu-quantity-plus");
    const minusButton = controls.querySelector(".menu-quantity-minus");

    plusButton.addEventListener("click", function () {
        quantityInput.value = Math.min(20, Number(quantityInput.value) + 1);
        updateOrderTotal();
    });

    minusButton.addEventListener("click", function () {
        quantityInput.value = Math.max(0, Number(quantityInput.value) - 1);
        updateOrderTotal();
    });

});

if (orderTotalElement) {
    updateOrderTotal(); // initialize subtotals when the menu page loads
}

}


// <------------------------------- Generate Receipt ------------------------------------------>

const generateReceiptButton = document.querySelector("#generate-receipt");

const orderForm = document.querySelector("#order-form");

const receiptContainer = document.querySelector("#receipt-container");
let isSubmittingOrder = false;

// Prevent multiple submissions while the order is being processed.
// It is set to true when the form is submitted and reset to false when the order processing is complete.
function setCartLocked(locked) {
    const buttons = document.querySelectorAll(
        ".menu-quantity-plus, .menu-quantity-minus, .cart-item-button, #order-form button[type='reset']"
    );

    buttons.forEach(function (button) {
        button.disabled = locked;
    });
}

if (orderForm && receiptContainer) {

    // check if the element exists before trying to add an event listener

    orderForm.addEventListener("submit", async function (event) {

        // When the form is submitted the event listener will be triggered
        event.preventDefault(); // Prevent the form from refreshing the page

        if (isSubmittingOrder) {
            return;
         }

         // Check if the cart is empty before submitting the order
         receiptContainer.hidden = true;

        console.log("Place Order button clicked!");

        updateOrderTotal(); // make sure the totals match the validated quantities

        const receiptNow = new Date(); // get the current date and time

        const receiptDate = receiptNow.toLocaleDateString("en-CA");

        const receiptTime = receiptNow.toLocaleTimeString("en-CA", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: true
        });

        const receiptDateElement = document.querySelector("#receipt-date");
        const receiptTimeElement = document.querySelector("#receipt-time");
        const receiptItemsElement = document.querySelector("#receipt-items");

        if (!receiptItemsElement) {
            return;
        }

        if (receiptDateElement) {
            receiptDateElement.textContent = receiptDate;
        }

        if (receiptTimeElement) {
            receiptTimeElement.textContent = receiptTime;
        }

        receiptItemsElement.innerHTML = ""; // clear the previous receipt

        const selectedItems = menuItems.filter(function (item) {

            const input = document.querySelector(`#${item.id}-quantity`);

            return input && Number(input.value) > 0; // filter the items that have a quantity greater than 0
        });

        if (selectedItems.length === 0) {
            // Check if the user ordered nothing

            receiptContainer.hidden = true;
            // hide the receipt container if no items were ordered

            alert("You have not ordered anything. Please select at least one item to generate a receipt.");

            return; // Exit the function early if no items were ordered
        }

        const orderItems = selectedItems.map(function (item) {
            const input = document.querySelector(`#${item.id}-quantity`);

            return {
                productId: item.productId,
                quantity: Number(input.value)
            };
        });

console.log("Order items:", orderItems);

let orderResponse;

try {
    isSubmittingOrder = true;
    generateReceiptButton.disabled = true;

    setCartLocked(true); // Disable the cart controls to prevent changes while the order is being processed

    // Disable the button to prevent multiple submissions
    const response = await fetch("/api/orders", {
    method: "POST",
    headers: {
        "Content-Type": "application/json"
    },
    body: JSON.stringify({
        items: orderItems
    })
});

orderResponse = await response.json();

if (!response.ok) {
    throw new Error(orderResponse.message || "Failed to place order");
}

console.log("Order created:", orderResponse);

} catch (error) {
    console.error("Checkout error:", error);
    alert(error.message);
    return;

} finally {
    isSubmittingOrder = false;
    updateOrderTotal();
    setCartLocked(false);
}

        receiptContainer.hidden = false;

        // show the receipt container when the order is successfully placed
        const orderIdElement = document.createElement("p");
        orderIdElement.textContent = `Order ID: ${orderResponse.orderId}`;
        receiptItemsElement.appendChild(orderIdElement);

        const orderStatusElement = document.createElement("p");
        orderStatusElement.textContent = `Status: ${orderResponse.status}`;
        receiptItemsElement.appendChild(orderStatusElement);

        orderResponse.items.forEach(function (item) {

            const quantity = item.quantity;

            const itemSubtotal = (quantity * item.price).toFixed(2);

            // Create a list item for the receipt
            const receiptItem = document.createElement("li");

            // Create the item name
            const itemName = document.createElement("span");
            itemName.textContent = item.name;

            // Create the total price for this item
            const itemPrice = document.createElement("span");
            itemPrice.textContent = `$${itemSubtotal}`;

            // Create the quantity and individual price details
            const itemDetails = document.createElement("span");

            itemDetails.textContent = `${quantity} @ $${item.price.toFixed(2)}`;

            itemDetails.classList.add("receipt-details");

            // Group the name and details together
            const itemInfo = document.createElement("div");

            itemInfo.appendChild(itemName);
            itemInfo.appendChild(itemDetails);

            // Add the information and total price to the receipt
            receiptItem.appendChild(itemInfo);
            receiptItem.appendChild(itemPrice);

            // Display the item on the receipt
            receiptItemsElement.appendChild(receiptItem);
        });


        // Display the subtotal, GST and total using the same receipt styles.

        function addReceiptLine(label, value, className) {

            const line = document.createElement("p");
            line.classList.add(className);

            const lineLabel = document.createElement("span");
            lineLabel.textContent = label;

            const linePrice = document.createElement("span");
            linePrice.textContent = `$${value}`;

            line.appendChild(lineLabel);
            line.appendChild(linePrice);

            receiptItemsElement.appendChild(line);
        }

        addReceiptLine(
          "Subtotal: ",
           orderResponse.subtotal.toFixed(2),
          "receipt-subtotal"
        );

         addReceiptLine(
           "GST: ",
            orderResponse.gst.toFixed(2),
           "receipt-gst"
        );

         addReceiptLine(
           "Total: ",
           orderResponse.totalAmount.toFixed(2),
         "receipt-total"
        );

        // Clear the cart after a successful order
        menuItems.forEach(function (item) {
           const input = document.querySelector(`#${item.id}-quantity`);

           if (input) {
              input.value = 0;
         }
});

updateOrderTotal();
    });
}

// <------------------------------- Reset Order Button ------------------------------------------>
if (orderForm) {
    orderForm.addEventListener("reset", function (event) {

      if (isSubmittingOrder) {
          event.preventDefault();
          return;
        }

        console.log("Reset button clicked!");

        if (receiptContainer) {
            receiptContainer.hidden = true;
        }

        setTimeout(function () { // Use setTimeout to ensure the order total is updated after the form reset has completed
            updateOrderTotal();
        }, 0);
    });
}


// Download the receipt as a PDF using the browser's print option
const downloadPdfBtn = document.querySelector("#download-pdf-btn");

if (downloadPdfBtn) {
    downloadPdfBtn.addEventListener("click", function () {
        window.print();
    });
}

// <------------------------------- Load Products from MongoDB ------------------------------------------>
function renderProducts(products, menuGrid) {

    products.forEach(function (product) {

        const section = document.createElement("section");

        const image = document.createElement("img");
        image.classList.add("menu-image");
        image.src = product.imageUrl;
        image.alt = product.name;

        section.appendChild(image);

        const name = document.createElement("h2");
        name.textContent = product.name;

        section.appendChild(name);

        const price = document.createElement("p");
        price.classList.add("menu-price");
        price.textContent = `$${product.price.toFixed(2)}`;

        section.appendChild(price);
        
        const subtotal = document.createElement("p");
        subtotal.textContent = "subtotal: $";

        const subtotalAmount = document.createElement("span");
        subtotalAmount.id = `product-${product._id}-subtotal`;
        subtotalAmount.textContent = "0.00";

        subtotal.appendChild(subtotalAmount);
        section.appendChild(subtotal);

        const controls = document.createElement("div");
        controls.classList.add("menu-quantity-controls");

        const label = document.createElement("label");
        label.textContent = "Quantity:";
        label.htmlFor = `product-${product._id}-quantity`;

        controls.appendChild(label);

        const minusButton = document.createElement("button");
        minusButton.type = "button";
        minusButton.classList.add("menu-quantity-minus");
        minusButton.textContent = "−";

        controls.appendChild(minusButton);

        const quantityInput = document.createElement("input");

        quantityInput.type = "number";
        quantityInput.id = `product-${product._id}-quantity`;
        quantityInput.min = "0";
        quantityInput.max = "20";
        quantityInput.step = "1";
        quantityInput.defaultValue = "0";
        quantityInput.value = "0";
        quantityInput.required = true;
        quantityInput.readOnly = true;

        controls.appendChild(quantityInput);

        const plusButton = document.createElement("button");
        plusButton.type = "button";
        plusButton.classList.add("menu-quantity-plus");
        plusButton.textContent = "+";

        controls.appendChild(plusButton);

        section.appendChild(controls);
        menuGrid.appendChild(section);

    });
}

// temporary function to load products from the backend and log them to the console
async function loadProducts() {

     const menuGrid = document.querySelector(".menu-grid");

        if (!menuGrid) {
          return;
}

menuGrid.textContent = "Loading menu...";

    try {
        const response = await fetch("/api/products");

        if (!response.ok) {
            throw new Error("Failed to retrieve products");
        }

        const products = await response.json();

       
        console.log("Products from MongoDB:", products);

        // what this does is it takes the array of products retrieved from the backend and maps it to a new array of menu items with the required properties for the frontend. 
        // It also converts the price from dollars to cents by multiplying by 100 and rounding to the nearest integer.
        menuItems = products.map(function (product) {
    return {
        id: `product-${product._id}`,
        productId: product._id,
        name: product.name,
        priceCents: Math.round(product.price * 100)
    };
});

console.log("Converted menu items:", menuItems);

// what this does is it clears the existing menu grid and renders the new products from MongoDB.
//  It also initializes the menu controls for the new products.
menuGrid.innerHTML = "";
renderProducts(products, menuGrid);
initializeMenuControls();

    } catch (error) {
    console.error("Error loading products:", error.message);

    menuItems = [];
    menuGrid.textContent = "Unable to load the menu. Please try again later.";

    updateOrderTotal();
}

}

loadProducts();