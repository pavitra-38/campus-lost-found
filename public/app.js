
const API = "/api";

function getToken() {
    return localStorage.getItem("token");
}

function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "login.html";
}

async function apiRequest(path, options = {}) {
    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {})
    };

    if (getToken()) {
        headers.Authorization = `Bearer ${getToken()}`;
    }

    const response = await fetch(API + path, {
        ...options,
        headers
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Something went wrong");
    }

    return data;
}

function showMessage(message) {
    const element = document.getElementById("message");
    if (element) element.textContent = message;
}

// REGISTER
const registerForm = document.getElementById("registerForm");

if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        try {
            const data = await apiRequest("/auth/register", {
                method: "POST",
                body: JSON.stringify({
                    name: document.getElementById("name").value,
                    email: document.getElementById("email").value,
                    password: document.getElementById("password").value
                })
            });

            localStorage.setItem("token", data.token);
            localStorage.setItem("user", JSON.stringify(data.user));

            window.location.href = "dashboard.html";

        } catch (error) {
            showMessage(error.message);
        }
    });
}

// LOGIN
const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        try {
            const data = await apiRequest("/auth/login", {
                method: "POST",
                body: JSON.stringify({
                    email: document.getElementById("email").value,
                    password: document.getElementById("password").value
                })
            });

            localStorage.setItem("token", data.token);
            localStorage.setItem("user", JSON.stringify(data.user));

            if (data.user.role === "admin") {
                window.location.href = "admin.html";
            } else {
                window.location.href = "dashboard.html";
            }

        } catch (error) {
            showMessage(error.message);
        }
    });
}

// REPORT ITEM
const reportForm = document.getElementById("reportForm");

if (reportForm) {
    reportForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        try {
            await apiRequest("/items", {
                method: "POST",
                body: JSON.stringify({
                    title: document.getElementById("title").value,
                    category: document.getElementById("category").value,
                    description: document.getElementById("description").value,
                    location: document.getElementById("location").value,
                    date: document.getElementById("date").value,
                    type: document.getElementById("type").value,
                    imageUrl: document.getElementById("imageUrl").value
                })
            });

            showMessage("Item reported successfully!");
            reportForm.reset();

        } catch (error) {
            showMessage(error.message);
        }
    });
}

// DISPLAY ITEMS
async function loadItems() {
    const container = document.getElementById("items");
    if (!container) return;

    try {
        const search = document.getElementById("search")?.value || "";
        const type = document.getElementById("filterType")?.value || "";

        const params = new URLSearchParams();

        if (search) params.set("search", search);
        if (type) params.set("type", type);

        const items = await apiRequest("/items?" + params.toString());

        container.innerHTML = "";

        if (!items.length) {
            container.textContent = "No items found.";
            return;
        }

        items.forEach(item => {
            const card = document.createElement("div");
            card.className = "item-card";

            const title = document.createElement("h3");
            title.textContent = item.title;

            const description = document.createElement("p");
            description.textContent = item.description;

            const location = document.createElement("p");
            location.textContent = "Location: " + item.location;

            const typeText = document.createElement("p");
            typeText.textContent = "Type: " + item.type;

            const status = document.createElement("p");
            status.textContent = "Status: " + item.status;

            card.append(title, description, location, typeText, status);

            if (item.imageUrl) {
                const image = document.createElement("img");
                image.src = item.imageUrl;
                image.alt = item.title;
                image.className = "item-image";
                card.prepend(image);
            }

            if (getToken() && item.status === "open") {
                const claimButton = document.createElement("button");
                claimButton.textContent = "Claim Item";

                claimButton.onclick = async () => {
                    const message = prompt("Why does this item belong to you?");
                    if (!message || !message.trim()) return;

                    try {
                        await apiRequest(`/claims/${item._id}`, {
                            method: "POST",
                            body: JSON.stringify({ message })
                        });

                        alert("Claim submitted successfully!");
                        loadMyClaims();

                    } catch (error) {
                        alert(error.message);
                    }
                };

                card.appendChild(claimButton);
            }

            container.appendChild(card);
        });

    } catch (error) {
        container.textContent = error.message;
    }
}

// MY CLAIMS
async function loadMyClaims() {
    const container = document.getElementById("myClaims");
    if (!container || !getToken()) return;

    try {
        const claims = await apiRequest("/claims/my/claims");

        container.innerHTML = "";

        claims.forEach(claim => {
            const div = document.createElement("div");
            div.className = "item-card";

            const title = document.createElement("h3");
            title.textContent = claim.item?.title || "Item unavailable";

            const status = document.createElement("p");
            status.textContent = "Claim status: " + claim.status;

            div.append(title, status);
            container.appendChild(div);
        });

    } catch (error) {
        container.textContent = error.message;
    }
}

// ADMIN DASHBOARD
async function loadAdmin() {
    if (!document.getElementById("stats")) return;

    try {
        const user = JSON.parse(localStorage.getItem("user") || "null");

        if (!getToken() || user?.role !== "admin") {
            logout();
            return;
        }

        const stats = await apiRequest("/admin/stats");
        const statsContainer = document.getElementById("stats");

        Object.entries(stats).forEach(([key, value]) => {
            const card = document.createElement("div");
            card.className = "stat-card";

            const heading = document.createElement("h3");
            heading.textContent = key;

            const number = document.createElement("p");
            number.textContent = value;

            card.append(heading, number);
            statsContainer.appendChild(card);
        });

        // CLAIMS
        const claims = await apiRequest("/claims");
        const claimsContainer = document.getElementById("claims");

        claims.forEach(claim => {
            const div = document.createElement("div");
            div.className = "item-card";

            const info = document.createElement("p");
            info.textContent =
                `${claim.item?.title || "Item"} | ${claim.claimant?.name || "User"} | ${claim.status}`;

            div.appendChild(info);

            if (claim.status === "pending") {
                ["approved", "rejected"].forEach(status => {
                    const button = document.createElement("button");
                    button.textContent = status;

                    button.onclick = async () => {
                        try {
                            await apiRequest(`/claims/${claim._id}`, {
                                method: "PUT",
                                body: JSON.stringify({ status })
                            });

                            alert("Claim " + status);
                            location.reload();

                        } catch (error) {
                            alert(error.message);
                        }
                    };

                    div.appendChild(button);
                });
            }

            claimsContainer.appendChild(div);
        });

        // DUPLICATE ALERTS
        const duplicates = await apiRequest("/items/admin/duplicates");
        const duplicateContainer = document.getElementById("duplicates");

        if (!duplicates.length) {
            duplicateContainer.textContent = "No duplicate items detected.";
        }

        duplicates.forEach(pair => {
            const div = document.createElement("p");
            div.textContent =
                pair.firstItem.title + " - " + pair.firstItem.location;
            duplicateContainer.appendChild(div);
        });

        // USERS
        const users = await apiRequest("/admin/users");
        const usersContainer = document.getElementById("users");

        users.forEach(user => {
            const div = document.createElement("p");
            div.textContent = user.name + " - " + user.email;
            usersContainer.appendChild(div);
        });

        // ITEMS
        const items = await apiRequest("/items");
        const itemContainer = document.getElementById("adminItems");

        items.forEach(item => {
            const div = document.createElement("div");
            div.className = "item-card";

            const info = document.createElement("p");
            info.textContent = `${item.title} - ${item.status}`;

            div.appendChild(info);

            if (item.status !== "returned") {
                const button = document.createElement("button");
                button.textContent = "Mark Returned";

                button.onclick = async () => {
                    try {
                        await apiRequest(`/admin/items/${item._id}/returned`, {
                            method: "PUT"
                        });

                        alert("Item marked as returned");
                        location.reload();

                    } catch (error) {
                        alert(error.message);
                    }
                };

                div.appendChild(button);
            }

            itemContainer.appendChild(div);
        });

    } catch (error) {
        alert(error.message);
    }
}

// PAGE INITIALIZATION
const user = JSON.parse(localStorage.getItem("user") || "null");

if (document.getElementById("welcome")) {
    if (!getToken() || !user) {
        window.location.href = "login.html";
    } else {
        document.getElementById("welcome").textContent =
            "Welcome, " + user.name;

        loadItems();
        loadMyClaims();
    }
}

if (document.getElementById("items") &&
    !document.getElementById("search")) {
    loadItems();
}

loadAdmin();
