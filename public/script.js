
const form = document.getElementById("bookingForm");
const doctor = document.getElementById("doctor");
const date = document.getElementById("date");
const slotsContainer = document.getElementById("slots");
const message = document.getElementById("message");

const authContainer = document.getElementById("authContainer");
const userDashboard = document.getElementById("userDashboard");
const authButton = document.getElementById("authButton");
const authSwitch = document.getElementById("authSwitch");
const authMessage = document.getElementById("authMessage");
const registerFields = document.getElementById("registerFields");

const bookingSection = document.querySelector(".booking-container");
const appointmentsSection = document.querySelector(".appointments-container");

let selectedSlot = "";
let isLogin = false;

let token = localStorage.getItem("token");
let currentUser = JSON.parse(localStorage.getItem("user") || "null");

const timeSlots = [
    "09:00 AM", "10:00 AM", "11:00 AM",
    "12:00 PM", "02:00 PM", "03:00 PM", "04:00 PM"
];

function authHeaders() {
    return {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
    };
}

// Show login or registration
function showDashboard() {
    console.log("Dashboard:", document.getElementById("userDashboard"));
    console.log("Welcome:", document.getElementById("welcomeUser"));
    console.log("User:", currentUser);
    const loggedIn = Boolean(token && currentUser);

    authContainer.hidden = loggedIn;
    userDashboard.hidden = !loggedIn;
    bookingSection.hidden = !loggedIn;
    appointmentsSection.hidden = !loggedIn;

    if (loggedIn) {
        document.getElementById("welcomeUser").textContent =
            `Welcome, ${currentUser.name}!`;

        loadAppointments();
    }
}

// Switch between login and registration
authSwitch.addEventListener("click", (event) => {
    event.preventDefault();

    isLogin = !isLogin;

    registerFields.hidden = isLogin;
    authButton.textContent = isLogin ? "Login" : "Register";

    authSwitch.textContent = isLogin
        ? "Create an account"
        : "Login here";

    authMessage.textContent = "";
});

// Register or login
authButton.addEventListener("click", async () => {
    const email = document.getElementById("authEmail").value.trim();
    const password = document.getElementById("authPassword").value;

    const name = document.getElementById("registerName").value.trim();

    if (!email || !password || (!isLogin && !name)) {
        authMessage.textContent = "Please fill all required fields.";
        authMessage.style.color = "red";
        return;
    }

    const endpoint = isLogin ? "/api/login" : "/api/register";

    const body = isLogin
        ? { email, password }
        : { name, email, password };

    try {
        const response = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message);
        }

        if (isLogin) {
            token = result.token;
            currentUser = result.user;

            localStorage.setItem("token", token);
            localStorage.setItem("user", JSON.stringify(currentUser));

            authMessage.textContent = "Login successful!";
            authMessage.style.color = "green";

            showDashboard();
        } else {
            authMessage.textContent =
                "Registration successful! Please log in.";

            authMessage.style.color = "green";

            isLogin = true;
            registerFields.hidden = true;
            authButton.textContent = "Login";
            authSwitch.textContent = "Create an account";
        }

    } catch (error) {
        authMessage.textContent = error.message;
        authMessage.style.color = "red";
    }
});

// Logout
document.getElementById("logoutButton").addEventListener("click", () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    token = null;
    currentUser = null;

    form.reset();
    selectedSlot = "";

    slotsContainer.innerHTML = "<p>Select a doctor and date first.</p>";

    showDashboard();
});

// Prevent past dates
const today = new Date();
date.min = new Date(
    today.getTime() - today.getTimezoneOffset() * 60000
).toISOString().split("T")[0];

// Load available slots
async function loadSlots() {
    selectedSlot = "";
    slotsContainer.innerHTML = "";

    if (!doctor.value || !date.value) {
        slotsContainer.innerHTML =
            "<p>Select a doctor and date first.</p>";
        return;
    }

    try {
        const response = await fetch(
            `/api/slots?doctor=${encodeURIComponent(doctor.value)}&date=${date.value}`
        );

        if (!response.ok) {
            throw new Error("Unable to load slots.");
        }

        const bookedSlots = await response.json();

        timeSlots.forEach(time => {
            const button = document.createElement("button");

            button.type = "button";
            button.className = "slot";
            button.textContent = time;

            if (bookedSlots.includes(time)) {
                button.disabled = true;
                button.textContent += " (Booked)";
            }

            button.addEventListener("click", () => {
                document.querySelectorAll(".slot").forEach(slot => {
                    slot.classList.remove("selected");
                });

                button.classList.add("selected");
                selectedSlot = time;
            });

            slotsContainer.appendChild(button);
        });

    } catch (error) {
        slotsContainer.textContent = error.message;
    }
}

doctor.addEventListener("change", loadSlots);
date.addEventListener("change", loadSlots);

// Book appointment
form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!selectedSlot) {
        message.textContent = "Please select a time slot.";
        message.style.color = "red";
        return;
    }

    const appointment = {
        name: document.getElementById("name").value,
        email: document.getElementById("email").value,
        doctor: doctor.value,
        date: date.value,
        time: selectedSlot
    };

    try {
        const response = await fetch("/api/book", {
            method: "POST",
            headers: authHeaders(),
            body: JSON.stringify(appointment)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message);
        }

        message.textContent = result.message;
        message.style.color = "green";

        form.reset();
        selectedSlot = "";

        slotsContainer.innerHTML =
            "<p>Select a doctor and date first.</p>";

        await loadAppointments();

    } catch (error) {
        message.textContent = error.message;
        message.style.color = "red";
    }
});

// Display appointments
async function loadAppointments() {
    const list = document.getElementById("appointmentsList");

    try {
        const response = await fetch("/api/appointments", {
            headers: authHeaders()
        });

        if (response.status === 401 || response.status === 403) {
            logoutSession();
            return;
        }

        const appointments = await response.json();

        list.innerHTML = "";

        if (appointments.length === 0) {
            list.textContent = "No appointments booked yet.";
            return;
        }

        appointments.forEach(appointment => {
            const card = document.createElement("div");
            card.className = "appointment-card";

            const details = [
                ["Name", appointment.name],
                ["Doctor", appointment.doctor],
                ["Date", appointment.appointment_date],
                ["Time", appointment.appointment_time]
            ];

            details.forEach(([label, value]) => {
                const p = document.createElement("p");
                const strong = document.createElement("strong");

                strong.textContent = label + ": ";
                p.append(strong, document.createTextNode(value));

                card.appendChild(p);
            });

            const cancelButton = document.createElement("button");
            cancelButton.className = "cancel-btn";
            cancelButton.textContent = "Cancel Appointment";

            cancelButton.addEventListener("click", () => {
                cancelAppointment(appointment.id);
            });

            card.appendChild(cancelButton);
            list.appendChild(card);
        });

    } catch (error) {
        list.textContent = "Unable to load appointments.";
    }
}

// Cancel appointment
async function cancelAppointment(id) {
    if (!confirm("Are you sure you want to cancel?")) {
        return;
    }

    try {
        const response = await fetch(`/api/appointments/${id}`, {
            method: "DELETE",
            headers: authHeaders()
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message);
        }

        alert("Appointment cancelled successfully!");

        await loadAppointments();

        if (doctor.value && date.value) {
            await loadSlots();
        }

    } catch (error) {
        alert(error.message);
    }
}

function logoutSession() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    token = null;
    currentUser = null;

    showDashboard();
}


// Forgot Password
const resetContainer = document.getElementById("resetContainer");
const forgotPassword = document.getElementById("forgotPassword");
const backToLogin = document.getElementById("backToLogin");
const resetButton = document.getElementById("resetButton");
const resetMessage = document.getElementById("resetMessage");

forgotPassword.addEventListener("click", (event) => {
    event.preventDefault();

    authContainer.hidden = true;
    resetContainer.hidden = false;
    resetMessage.textContent = "";
});

backToLogin.addEventListener("click", (event) => {
    event.preventDefault();

    resetContainer.hidden = true;
    authContainer.hidden = false;

    isLogin = true;
    registerFields.hidden = true;
    authButton.textContent = "Login";
    authSwitch.textContent = "Create an account";
});

resetButton.addEventListener("click", async () => {
    const email = document.getElementById("resetEmail").value.trim();
    const newPassword = document.getElementById("newPassword").value;

    if (!email || !newPassword) {
        resetMessage.textContent = "Please fill all fields.";
        resetMessage.style.color = "red";
        return;
    }

    try {
        const response = await fetch("/api/reset-password", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, newPassword })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message);
        }

        resetMessage.textContent = result.message;
        resetMessage.style.color = "green";

        document.getElementById("resetEmail").value = "";
        document.getElementById("newPassword").value = "";

    } catch (error) {
        resetMessage.textContent = error.message;
        resetMessage.style.color = "red";
    }
});

// Initial page setup
showDashboard();
