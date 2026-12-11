
/* ==========================================
   1. GET HTML ELEMENTS
========================================== */

const cpuElement = document.getElementById("cpu");
const ramElement = document.getElementById("ram");

const downloadElement = document.getElementById("download");
const uploadElement = document.getElementById("upload");

const downloadSpeedElement = document.getElementById("downloadSpeed");
const uploadSpeedElement = document.getElementById("uploadSpeed");

const statusElement = document.getElementById("connectionStatus");
const alertsList = document.getElementById("alertsList");
const dashboardAlerts = document.getElementById("dashboardAlerts");

const alertCount = document.getElementById("alertCount");
const totalAlerts = document.getElementById("totalAlerts");
const alertSystemStatus = document.getElementById("alertSystemStatus");

const devicesTable = document.getElementById("devicesTable");
const deviceNetworkStatus = document.getElementById("deviceNetworkStatus");

const pageTitle = document.getElementById("pageTitle");
const currentDate = document.getElementById("currentDate");


// ==========================================
// 2. GLOBAL VARIABLES
// ==========================================

let monitoringTimer = null;
let monitoringEnabled = true;

let alertHistory = [];
let previousAlerts = [];

const REFRESH_INTERVAL = 5000;

const labels = [];
const downloadData = [];
const uploadData = [];


// ==========================================
// 3. CHART CONFIGURATION
// ==========================================

function createTrafficChart(canvasId) {

    const canvas = document.getElementById(canvasId);

    if (!canvas) return null;

    return new Chart(canvas, {

        type: "line",

        data: {
            labels: labels,

            datasets: [

                {
                    label: "Download Speed",
                    data: downloadData,

                    borderColor: "#38bdf8",
                    backgroundColor: "rgba(56,189,248,0.12)",

                    borderWidth: 3,
                    pointRadius: 3,
                    pointHoverRadius: 7,

                    fill: true,
                    tension: 0.4
                },

                {
                    label: "Upload Speed",
                    data: uploadData,

                    borderColor: "#9b87f5",
                    backgroundColor: "rgba(155,135,245,0.10)",

                    borderWidth: 3,
                    pointRadius: 3,
                    pointHoverRadius: 7,

                    fill: true,
                    tension: 0.4
                }

            ]
        },

        options: {

            responsive: true,
            maintainAspectRatio: false,
            animation: false,

            interaction: {
                intersect: false,
                mode: "index"
            },

            plugins: {

                legend: {
                    position: "top",

                    labels: {
                        color: "#94a3b8",
                        usePointStyle: true,
                        padding: 20
                    }
                },

                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return context.dataset.label +
                                ": " + context.parsed.y + " KB/s";
                        }
                    }
                }

            },

            scales: {

                x: {
                    ticks: {
                        color: "#94a3b8",
                        maxRotation: 0
                    },

                    grid: {
                        color: "rgba(148,163,184,0.08)"
                    }
                },

                y: {
                    beginAtZero: true,

                    title: {
                        display: true,
                        text: "Speed (KB/s)",
                        color: "#94a3b8"
                    },

                    ticks: {
                        color: "#94a3b8"
                    },

                    grid: {
                        color: "rgba(148,163,184,0.10)"
                    }
                }

            }

        }

    });
}


// Create two independent charts
const dashboardChart = createTrafficChart("trafficChart");
const trafficDetailChart = createTrafficChart("trafficDetailChart");


// ==========================================
// 4. UPDATE BOTH GRAPHS
// ==========================================

function updateTrafficGraph(download, upload) {

    const time = new Date().toLocaleTimeString();

    labels.push(time);

    downloadData.push(download);
    uploadData.push(upload);

    // Keep latest 12 readings
    if (labels.length > 12) {

        labels.shift();
        downloadData.shift();
        uploadData.shift();

    }

    if (dashboardChart) {
        dashboardChart.update("none");
    }

    if (trafficDetailChart) {
        trafficDetailChart.update("none");
    }

}


// ==========================================
// 5. UPDATE DASHBOARD DATA
// ==========================================

async function updateDashboard() {

    try {

        const response = await fetch("/api/monitor", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error("Monitoring API is unavailable");
        }

        const data = await response.json();

        if (!data.cpu || !data.ram || !data.network) {
            throw new Error("Invalid monitoring data");
        }

        const cpu = Number(data.cpu.usage);
        const ram = Number(data.ram.usage);

        const download = Number(data.network.download) || 0;
        const upload = Number(data.network.upload) || 0;

        if (!Number.isFinite(cpu) || !Number.isFinite(ram)) {
            throw new Error("Invalid CPU or RAM data");
        }


        // CPU and RAM
        cpuElement.textContent = cpu + "%";
        ramElement.textContent = ram + "%";


        // Old dashboard cards
        downloadElement.textContent = download + " KB/s";
        uploadElement.textContent = upload + " KB/s";


        // New traffic cards
        downloadSpeedElement.innerHTML =
            `${download} <small>KB/s</small>`;

        uploadSpeedElement.innerHTML =
            `${upload} <small>KB/s</small>`;


        // Online status means the monitoring API responded
        statusElement.textContent = "● System Online";

        deviceNetworkStatus.textContent = "Online";


        // Update graphs
        updateTrafficGraph(download, upload);


        // Update device information
        updateDevices(download, upload);


        // Check alerts
        showAlerts(data);


    } catch (error) {

        console.error("Dashboard Error:", error);

        statusElement.textContent = "● Server Offline";

        deviceNetworkStatus.textContent = "Unavailable";

        devicesTable.innerHTML =
            `<tr><td colspan="4">Unable to load monitoring data.</td></tr>`;

        alertsList.innerHTML =
            `<p class="alert-item">Unable to fetch monitoring data. Check the server.</p>`;

        dashboardAlerts.innerHTML =
            `<p class="alert-item">Monitoring API unavailable.</p>`;

    }

}


// ==========================================
// 6. DEVICE INFORMATION
// ==========================================

function updateDevices(download, upload) {

    devicesTable.innerHTML = `

        <tr>
            <td>Local System</td>
            <td>${download} KB/s</td>
            <td>${upload} KB/s</td>
            <td>● Monitoring API Online</td>
        </tr>

    `;

}


// ==========================================
// 7. ALERT MANAGEMENT
// ==========================================

function showAlerts(data) {

    const currentAlerts = [];

    if (data.cpu.usage > 80) {
        currentAlerts.push("High CPU usage detected!");
    }

    if (data.ram.usage > 80) {
        currentAlerts.push("High RAM usage detected!");
    }


    // Add only newly detected alerts to history
    currentAlerts.forEach(message => {

        if (!previousAlerts.includes(message)) {

            const newAlert = {
                message: message,
                time: new Date().toLocaleTimeString()
            };

            alertHistory.unshift(newAlert);

            // Keep latest 20 alerts
            alertHistory = alertHistory.slice(0, 20);

            sendDesktopNotification(message);

            playAlertSound();

        }

    });


    previousAlerts = currentAlerts;


    // Active alert count
    alertCount.textContent = currentAlerts.length;
    totalAlerts.textContent = currentAlerts.length;


    alertSystemStatus.textContent =
        currentAlerts.length > 0 ? "Warning" : "Healthy";


    // Show alert history
    if (alertHistory.length === 0) {

        alertsList.innerHTML =
            `<p class="alert-item normal">All systems are running normally.</p>`;

    } else {

        alertsList.innerHTML = alertHistory.map(alert => `

            <div class="alert-item">
                ⚠️ ${alert.message}
                <small style="display:block;margin-top:6px;">
                    ${alert.time}
                </small>
            </div>

        `).join("");

    }


    // Dashboard recent alerts
    if (currentAlerts.length === 0) {

        dashboardAlerts.innerHTML =
            `<p class="alert-item normal">✓ All systems are running normally.</p>`;

    } else {

        dashboardAlerts.innerHTML = currentAlerts.map(message => `

            <p class="alert-item">⚠️ ${message}</p>

        `).join("");

    }

}


// ==========================================
// 8. DESKTOP NOTIFICATIONS
// ==========================================

function sendDesktopNotification(message) {

    const enabled =
        document.getElementById("desktopNotifications").checked;

    if (
        enabled &&
        "Notification" in window &&
        Notification.permission === "granted"
    ) {

        new Notification("NetWatch Alert", {
            body: message
        });

    }

}


// ==========================================
// 9. SOUND ALERTS
// ==========================================

function playAlertSound() {

    const enabled =
        document.getElementById("soundAlerts").checked;

    if (!enabled) return;

    try {

        const audioContext =
            new (window.AudioContext || window.webkitAudioContext)();

        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        oscillator.connect(gain);
        gain.connect(audioContext.destination);

        oscillator.frequency.value = 700;
        gain.gain.value = 0.08;

        oscillator.start();

        oscillator.stop(audioContext.currentTime + 0.2);

    } catch (error) {

        console.log("Sound is not available.");

    }

}


// ==========================================
// 10. PAGE NAVIGATION
// ==========================================

const navigationLinks =
    document.querySelectorAll(".nav-link");

const pageSections =
    document.querySelectorAll(".page-section");

function openPage(pageName) {

    pageSections.forEach(section => {
        section.classList.remove("active");
    });

    navigationLinks.forEach(link => {
        link.classList.remove("active");
    });

    const selectedPage =
        document.getElementById(pageName + "Page");

    const selectedLink =
        document.querySelector(`[data-page="${pageName}"]`);

    if (!selectedPage) return;

    selectedPage.classList.add("active");

    if (selectedLink) {
        selectedLink.classList.add("active");
    }

    const titles = {
        dashboard: "Dashboard",
        devices: "Devices",
        traffic: "Network Traffic",
        alerts: "System Alerts",
        settings: "Settings",
        admin: "Admin Panel"
    };

    pageTitle.textContent = titles[pageName] || "Dashboard";

    history.replaceState(null, "", "#" + pageName);

    // Refresh chart dimensions after switching pages
    setTimeout(() => {

        if (dashboardChart) dashboardChart.resize();
        if (trafficDetailChart) trafficDetailChart.resize();

    }, 50);

}


// Navigation clicks
navigationLinks.forEach(link => {

    link.addEventListener("click", event => {

        event.preventDefault();

        openPage(link.dataset.page);

    });

});


// Buttons that navigate to another page
document.querySelectorAll("[data-go]").forEach(button => {

    button.addEventListener("click", () => {

        openPage(button.dataset.go);

    });

});


// Admin profile shortcut
document.getElementById("adminProfileButton")
    .addEventListener("click", () => openPage("admin"));


// Notification shortcut
document.getElementById("notificationButton")
    .addEventListener("click", () => openPage("alerts"));


// Open page from URL hash
const initialPage = location.hash.replace("#", "");

const validPages = [
    "dashboard",
    "devices",
    "traffic",
    "alerts",
    "settings",
    "admin"
];

openPage(validPages.includes(initialPage) ? initialPage : "dashboard");


// ==========================================
// 11. MONITORING START AND STOP
// ==========================================

function startMonitoring() {

    if (monitoringTimer) {
        clearInterval(monitoringTimer);
    }

    monitoringEnabled = true;

    updateDashboard();

    monitoringTimer = setInterval(
        updateDashboard,
        REFRESH_INTERVAL
    );

}


function stopMonitoring() {

    if (monitoringTimer) {

        clearInterval(monitoringTimer);
        monitoringTimer = null;

    }

    monitoringEnabled = false;

}


// ==========================================
// 12. SETTINGS
// ==========================================

const liveMonitoring =
    document.getElementById("liveMonitoring");

const desktopNotifications =
    document.getElementById("desktopNotifications");

const darkMode =
    document.getElementById("darkMode");

const soundAlerts =
    document.getElementById("soundAlerts");


function loadSettings() {

    const savedSettings =
        JSON.parse(localStorage.getItem("netwatchSettings") || "{}");

    liveMonitoring.checked =
        savedSettings.liveMonitoring ?? true;

    desktopNotifications.checked =
        savedSettings.desktopNotifications ?? false;

    darkMode.checked =
        savedSettings.darkMode ?? true;

    soundAlerts.checked =
        savedSettings.soundAlerts ?? false;

    document.body.classList.toggle(
        "dark-theme",
        darkMode.checked
    );

    if (liveMonitoring.checked) {
        startMonitoring();
    } else {
        stopMonitoring();
        statusElement.textContent = "● Monitoring Paused";
    }

}


// Save settings button
document.getElementById("saveSettings")
    .addEventListener("click", async () => {

        if (
            desktopNotifications.checked &&
            "Notification" in window &&
            Notification.permission === "default"
        ) {

            await Notification.requestPermission();

        }

        const settings = {

            liveMonitoring: liveMonitoring.checked,
            desktopNotifications: desktopNotifications.checked,
            darkMode: darkMode.checked,
            soundAlerts: soundAlerts.checked

        };

        localStorage.setItem(
            "netwatchSettings",
            JSON.stringify(settings)
        );

        // Apply dark mode
        document.body.classList.toggle(
            "dark-theme",
            darkMode.checked
        );

        // Apply monitoring setting
        if (liveMonitoring.checked) {
            startMonitoring();
        } else {
            stopMonitoring();
            statusElement.textContent = "● Monitoring Paused";
        }

        document.getElementById("settingsMessage")
            .textContent = "✓ Settings saved successfully!";

    });


// ==========================================
// 13. ADMIN REFRESH BUTTON
// ==========================================

document.getElementById("refreshSystem")
    .addEventListener("click", () => {

        if (!monitoringEnabled) {
            startMonitoring();
        } else {
            updateDashboard();
        }

    });


// ==========================================
// 14. CURRENT DATE
// ==========================================

function updateDate() {

    currentDate.textContent =
        new Date().toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        });

}


// ==========================================
// 15. START APPLICATION
// ==========================================

updateDate();
loadSettings();
