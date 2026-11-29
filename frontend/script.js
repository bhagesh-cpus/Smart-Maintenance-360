
/* =========================================================
   MAINTENANCE360 — APPLICATION ENGINE
   Premium Industrial Edition
   Complete frontend application
   ========================================================= */

"use strict";

/* ---------------------------------------------------------
   1. APPLICATION STATE
--------------------------------------------------------- */

const API = "";

let equipmentData = [];
let faultData = [];
let maintenanceData = [];

let equipmentChartInstance = null;
let faultChartInstance = null;
let maintenanceChartInstance = null;

let currentSection = "dashboard";
let isLoading = false;

const $ = (selector) => document.querySelector(selector);

const STATUS = {
    OPERATIONAL: "Operational",
    UNDER_MAINTENANCE: "Under Maintenance",
    PENDING: "Pending",
    IN_PROGRESS: "In Progress",
    RESOLVED: "Resolved",
    ASSIGNED: "Assigned",
    COMPLETED: "Completed"
};


/* ---------------------------------------------------------
   2. SAFE UTILITIES
--------------------------------------------------------- */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function setText(selector, value) {
    const element = $(selector);
    if (element) element.textContent = value ?? "—";
}

function numeric(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
}

function normalise(value) {
    return String(value ?? "").trim().toLowerCase();
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return escapeHTML(value);

    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

function getEquipmentName(id) {
    const equipment = equipmentData.find(item =>
        Number(item.id) === Number(id)
    );

    return equipment?.name || `Equipment #${id ?? "—"}`;
}

function getFaultTitle(id) {
    const fault = faultData.find(item =>
        Number(item.id) === Number(id)
    );

    return fault?.title || `Fault #${id ?? "—"}`;
}

function isResolved(status) {
    return ["resolved", "completed", "closed"].includes(normalise(status));
}

function isActive(status) {
    return ["pending", "open", "in progress", "assigned"]
        .includes(normalise(status));
}

function statusClass(status) {
    const value = normalise(status);

    if (["operational", "resolved", "completed", "closed"].includes(value)) {
        return "status-success";
    }

    if (["under maintenance", "in progress", "medium"].includes(value)) {
        return "status-warning";
    }

    if (["critical", "high", "overdue", "failed"].includes(value)) {
        return "status-danger";
    }

    if (["pending", "open", "low", "assigned"].includes(value)) {
        return "status-info";
    }

    return "status-neutral";
}

function statusBadge(status) {
    const safeStatus = escapeHTML(status || "Unknown");

    return `
        <span class="status-badge ${statusClass(status)}">
            ${safeStatus}
        </span>
    `;
}

function equipmentIcon(category, name) {
    const text = normalise(`${category} ${name}`);

    if (text.includes("solar") || text.includes("heater")) return "bi-sun";
    if (text.includes("pump")) return "bi-droplet";
    if (text.includes("compressor")) return "bi-wind";
    if (text.includes("generator") || text.includes("power")) return "bi-lightning-charge";
    if (text.includes("cnc") || text.includes("machine")) return "bi-gear-wide-connected";
    if (text.includes("motor")) return "bi-arrow-repeat";
    if (text.includes("water")) return "bi-water";

    return "bi-cpu";
}


/* ---------------------------------------------------------
   3. API CONNECTION
--------------------------------------------------------- */

async function apiRequest(path, options = {}) {
    const config = {
        ...options,
        headers: {
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            ...(options.headers || {})
        }
    };

    let response;

    try {
        response = await fetch(`${API}${path}`, config);
    } catch (error) {
        throw new Error(
            "Cannot connect to the server. Check that FastAPI is running."
        );
    }

    const raw = await response.text();
    let result = null;

    if (raw) {
        try {
            result = JSON.parse(raw);
        } catch {
            result = raw;
        }
    }

    if (!response.ok) {
        let message = `Request failed (${response.status})`;

        if (result && typeof result === "object") {
            if (Array.isArray(result.detail)) {
                message = result.detail
                    .map(item => item.msg || "Invalid input")
                    .join(", ");
            } else {
                message = result.detail || result.message || message;
            }
        }

        throw new Error(message);
    }

    return result;
}

function showToast(message, type = "success") {
    const container = $("#toastContainer");
    if (!container) return;

    const toast = document.createElement("div");

    toast.className = `app-toast ${
        type === "error" ? "error" :
        type === "warning" ? "warning" : ""
    }`;

    const icon = type === "error"
        ? "bi-exclamation-circle"
        : type === "warning"
            ? "bi-exclamation-triangle"
            : "bi-check-circle";

    const iconColor = type === "error"
        ? "#dc2626"
        : type === "warning"
            ? "#d97706"
            : "#16a34a";

    toast.innerHTML = `
        <i class="bi ${icon}"
           style="color:${iconColor};font-size:17px"></i>
        <span>${escapeHTML(message)}</span>
    `;

    container.appendChild(toast);

    window.setTimeout(() => {
        toast.style.opacity = "0";
        toast.style.transform = "translateX(12px)";

        window.setTimeout(() => toast.remove(), 250);
    }, 3500);
}

function setSystemConnection(online) {
    const element = $("#systemStatus");
    if (!element) return;

    element.innerHTML = online
        ? '<span class="online-dot"></span><span>System online</span>'
        : '<span style="color:#dc2626">●</span><span style="color:#dc2626">Connection issue</span>';
}


/* ---------------------------------------------------------
   4. NAVIGATION
--------------------------------------------------------- */

function showSection(section, scrollTarget = null) {
    const requestedSection = section;

    if (section === "analytics") {
        section = "dashboard";
        scrollTarget = "analytics";
    }

    const validSections = [
        "dashboard",
        "equipment",
        "faults",
        "maintenance"
    ];

    if (!validSections.includes(section)) return;

    currentSection = section;

    document.querySelectorAll(".page-section").forEach(element => {
        element.classList.remove("active");
    });

    const target = document.getElementById(`${section}Section`);

    if (target) {
        target.classList.add("active");
    }

    document.querySelectorAll("[data-section], .nav-link").forEach(button => {
        const buttonSection = button.dataset.section;

        button.classList.toggle(
            "active",
            buttonSection === requestedSection
        );
    });

    const titles = {
        dashboard: "Overview",
        equipment: "Equipment assets",
        faults: "Fault management",
        maintenance: "Work orders",
        analytics: "Analytics"
    };

    setText(
        "#breadcrumbTitle",
        titles[requestedSection] || titles[section]
    );

    $("#sidebar")?.classList.remove("sidebar-open");
    $("#sidebarOverlay")?.classList.remove("visible");

    if (scrollTarget) {
        window.setTimeout(() => {
            document.getElementById(scrollTarget)?.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }, 150);
    } else {
        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    }
}

window.showSection = showSection;


/* ---------------------------------------------------------
   5. EQUIPMENT MANAGEMENT
--------------------------------------------------------- */

function renderEquipmentTable(list = equipmentData) {
    const table = $("#equipmentTable");
    if (!table) return;

    if (!list.length) {
        table.innerHTML = `
            <tr>
                <td colspan="5">
                    <div class="empty-state">
                        <i class="bi bi-cpu" style="font-size:27px"></i>
                        <p>No equipment records found.</p>
                        <small>
                            Add equipment to start building your asset register.
                        </small>
                    </div>
                </td>
            </tr>
        `;

        setText("#equipmentTableCount", "0 equipment records");
        return;
    }

    table.innerHTML = list.map(item => `
        <tr>
            <td>
                <div class="equipment-name-cell">
                    <span class="equipment-mini-icon">
                        <i class="bi ${equipmentIcon(item.category, item.name)}"></i>
                    </span>

                    <div>
                        <strong>${escapeHTML(item.name)}</strong>
                        <div style="color:#98a3b3;font-size:9px">
                            Asset #${escapeHTML(item.id)}
                        </div>
                    </div>
                </div>
            </td>

            <td>${escapeHTML(item.category || "—")}</td>
            <td>${escapeHTML(item.location || "—")}</td>
            <td>${statusBadge(item.status)}</td>

            <td>
                <button
                    class="table-action"
                    data-action="edit-equipment"
                    data-id="${escapeHTML(item.id)}"
                    title="Edit equipment"
                    aria-label="Edit equipment">
                    <i class="bi bi-pencil"></i>
                </button>

                <button
                    class="table-action danger"
                    data-action="delete-equipment"
                    data-id="${escapeHTML(item.id)}"
                    title="Delete equipment"
                    aria-label="Delete equipment">
                    <i class="bi bi-trash3"></i>
                </button>
            </td>
        </tr>
    `).join("");

    setText("#equipmentTableCount", `${list.length} equipment records`);
}

function updateEquipmentSummary() {
    const total = equipmentData.length;

    const operational = equipmentData.filter(item =>
        normalise(item.status) === "operational"
    ).length;

    const maintenance = equipmentData.filter(item =>
        normalise(item.status) === "under maintenance"
    ).length;

    setText("#equipmentTotalPage", total);
    setText("#equipmentOperationalPage", operational);
    setText("#equipmentMaintenancePage", maintenance);
    setText("#sidebarEquipmentCount", total);
}

function populateEquipmentDropdown() {
    const select = $("#faultEquipment");
    if (!select) return;

    const previousValue = select.value;

    select.innerHTML = `
        <option value="">Select equipment</option>

        ${equipmentData.map(item => `
            <option value="${escapeHTML(item.id)}">
                ${escapeHTML(item.name)} —
                ${escapeHTML(item.location || "Location not specified")}
            </option>
        `).join("")}
    `;

    if (equipmentData.some(item => String(item.id) === previousValue)) {
        select.value = previousValue;
    }
}

function openEquipmentEditModal(id) {
    const item = equipmentData.find(record =>
        Number(record.id) === Number(id)
    );

    if (!item) return;

    const existing = $("#dynamicEquipmentEditModal");
    existing?.remove();

    const modal = document.createElement("div");

    modal.className = "modal fade";
    modal.id = "dynamicEquipmentEditModal";
    modal.tabIndex = -1;

    modal.innerHTML = `
        <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content app-modal">

                <div class="modal-header">
                    <div>
                        <h5 class="modal-title">Edit equipment</h5>
                        <p class="modal-subtitle">
                            Update asset information for
                            ${escapeHTML(item.name)}.
                        </p>
                    </div>

                    <button
                        type="button"
                        class="btn-close"
                        data-bs-dismiss="modal"
                        aria-label="Close">
                    </button>
                </div>

                <form id="dynamicEquipmentEditForm">
                    <div class="modal-body">

                        <div class="form-field">
                            <label for="editEquipmentName">
                                Equipment name *
                            </label>

                            <input
                                id="editEquipmentName"
                                class="form-control"
                                required
                                value="${escapeHTML(item.name)}">
                        </div>

                        <div class="form-field">
                            <label for="editEquipmentCategory">
                                Category *
                            </label>

                            <input
                                id="editEquipmentCategory"
                                class="form-control"
                                required
                                value="${escapeHTML(item.category || "")}">
                        </div>

                        <div class="form-field">
                            <label for="editEquipmentLocation">
                                Location *
                            </label>

                            <input
                                id="editEquipmentLocation"
                                class="form-control"
                                required
                                value="${escapeHTML(item.location || "")}">
                        </div>

                    </div>

                    <div class="modal-footer">
                        <button
                            type="button"
                            class="secondary-button"
                            data-bs-dismiss="modal">
                            Cancel
                        </button>

                        <button type="submit" class="primary-button">
                            Save changes
                        </button>
                    </div>
                </form>

            </div>
        </div>
    `;

    document.body.appendChild(modal);

    const modalInstance = new bootstrap.Modal(modal);
    modalInstance.show();

    $("#dynamicEquipmentEditForm").addEventListener("submit", async event => {
        event.preventDefault();

        const payload = {
            name: $("#editEquipmentName").value.trim(),
            category: $("#editEquipmentCategory").value.trim(),
            location: $("#editEquipmentLocation").value.trim()
        };

        try {
            await apiRequest(`/equipment/${id}`, {
                method: "PUT",
                body: JSON.stringify(payload)
            });

            modalInstance.hide();

            showToast("Equipment updated successfully.");

            await loadAllData();

        } catch (error) {
            showToast(error.message, "error");
        }
    });

    modal.addEventListener(
        "hidden.bs.modal",
        () => modal.remove(),
        { once: true }
    );
}

async function addEquipment(event) {
    event.preventDefault();

    const payload = {
        name: $("#equipmentName").value.trim(),
        category: $("#equipmentCategory").value.trim(),
        location: $("#equipmentLocation").value.trim()
    };

    if (!payload.name || !payload.category || !payload.location) {
        showToast("Please complete all equipment fields.", "warning");
        return;
    }

    try {
        await apiRequest("/equipment/", {
            method: "POST",
            body: JSON.stringify(payload)
        });

        event.target.reset();

        bootstrap.Modal
            .getOrCreateInstance($("#equipmentModal"))
            .hide();

        showToast("New equipment added successfully.");

        await loadAllData();

    } catch (error) {
        showToast(error.message, "error");
    }
}

async function deleteEquipment(id) {
    const item = equipmentData.find(record =>
        Number(record.id) === Number(id)
    );

    if (!item) return;

    const confirmed = window.confirm(
        `Delete "${item.name}" from your equipment register?\n\nThis action may be blocked if the equipment has linked fault records.`
    );

    if (!confirmed) return;

    try {
        await apiRequest(`/equipment/${id}`, {
            method: "DELETE"
        });

        showToast("Equipment deleted successfully.");

        await loadAllData();

    } catch (error) {
        showToast(error.message, "error");
    }
}

function searchEquipment() {
    const query = normalise($("#equipmentSearch")?.value);

    const filtered = equipmentData.filter(item => {
        const searchable = [
            item.name,
            item.category,
            item.location,
            item.status,
            item.id
        ].join(" ");

        return normalise(searchable).includes(query);
    });

    renderEquipmentTable(filtered);
}


/* ---------------------------------------------------------
   6. FAULT MANAGEMENT
--------------------------------------------------------- */

function renderFaultTable() {
    const table = $("#faultTable");
    if (!table) return;

    setText(
        "#sidebarFaultCount",
        faultData.filter(item => !isResolved(item.status)).length
    );

    if (!faultData.length) {
        table.innerHTML = `
            <tr>
                <td colspan="5">
                    <div class="empty-state">
                        <i
                            class="bi bi-check-circle"
                            style="font-size:27px;color:#16a34a">
                        </i>

                        <p>No fault reports yet.</p>

                        <small>
                            Reported equipment issues will appear here.
                        </small>
                    </div>
                </td>
            </tr>
        `;

        return;
    }

    table.innerHTML = faultData.map(item => `
        <tr>
            <td>
                <strong>${escapeHTML(item.title)}</strong>

                <div style="color:#98a3b3;font-size:9px">
                    Fault #${escapeHTML(item.id)}
                </div>
            </td>

            <td>
                ${escapeHTML(getEquipmentName(item.equipment_id))}
            </td>

            <td>${statusBadge(item.priority)}</td>
            <td>${statusBadge(item.status)}</td>

            <td>
                <select
                    class="form-select form-select-sm fault-status-select"
                    data-fault-id="${escapeHTML(item.id)}"
                    aria-label="Update fault status"
                    style="min-width:112px;font-size:10px">

                    ${["Pending", "In Progress", "Resolved"].map(status => `
                        <option
                            value="${status}"
                            ${normalise(item.status) === normalise(status) ? "selected" : ""}>
                            ${status}
                        </option>
                    `).join("")}

                </select>
            </td>
        </tr>
    `).join("");
}

async function addFault(event) {
    event.preventDefault();

    const payload = {
        equipment_id: Number($("#faultEquipment").value),
        reporter_name: $("#reporterName").value.trim(),
        title: $("#faultTitle").value.trim(),
        priority: $("#faultPriority").value,
        description: $("#faultDescription").value.trim()
    };

    if (
        !payload.equipment_id ||
        !payload.reporter_name ||
        !payload.title ||
        !payload.description
    ) {
        showToast("Please complete all required fault details.", "warning");
        return;
    }

    try {
        await apiRequest("/faults/", {
            method: "POST",
            body: JSON.stringify(payload)
        });

        event.target.reset();

        showToast("Fault report submitted successfully.");

        await loadAllData();

    } catch (error) {
        showToast(error.message, "error");
    }
}

async function updateFaultStatus(id, status) {
    try {
        const query = new URLSearchParams({ status });

        await apiRequest(
            `/faults/${id}/status?${query.toString()}`,
            { method: "PUT" }
        );

        showToast("Fault status updated.");

        await loadAllData();

    } catch (error) {
        showToast(error.message, "error");

        await loadAllData();
    }
}


/* ---------------------------------------------------------
   7. MAINTENANCE WORK ORDERS
--------------------------------------------------------- */

function populateMaintenanceDropdown() {
    const select = $("#maintenanceFault");
    if (!select) return;

    const previousValue = select.value;

    const availableFaults = faultData.filter(item =>
        !isResolved(item.status)
    );

    select.innerHTML = `
        <option value="">Select a fault</option>

        ${availableFaults.map(item => `
            <option value="${escapeHTML(item.id)}">
                ${escapeHTML(item.title)} —
                ${escapeHTML(getEquipmentName(item.equipment_id))}
            </option>
        `).join("")}
    `;

    if (availableFaults.some(item => String(item.id) === previousValue)) {
        select.value = previousValue;
    }
}

function renderMaintenanceTable() {
    const table = $("#maintenanceTable");
    if (!table) return;

    if (!maintenanceData.length) {
        table.innerHTML = `
            <tr>
                <td colspan="5">
                    <div class="empty-state">
                        <i
                            class="bi bi-clipboard-check"
                            style="font-size:27px">
                        </i>

                        <p>No work orders have been created.</p>

                        <small>
                            Create a work order to schedule maintenance.
                        </small>
                    </div>
                </td>
            </tr>
        `;

        return;
    }

    table.innerHTML = maintenanceData.map(item => `
        <tr>
            <td>
                <strong>
                    ${escapeHTML(getFaultTitle(item.fault_id))}
                </strong>

                <div style="color:#98a3b3;font-size:9px">
                    Work order #${escapeHTML(item.id)}
                </div>
            </td>

            <td>
                ${escapeHTML(item.technician_name || "—")}
            </td>

            <td>${formatDate(item.scheduled_date)}</td>

            <td>${statusBadge(item.status)}</td>

            <td>
                <button
                    class="table-action"
                    data-action="update-maintenance"
                    data-id="${escapeHTML(item.id)}"
                    title="Update work order"
                    aria-label="Update work order">

                    <i class="bi bi-pencil-square"></i>
                </button>
            </td>
        </tr>
    `).join("");
}

async function addMaintenance(event) {
    event.preventDefault();

    const date = $("#scheduledDate").value;

    const payload = {
        fault_id: Number($("#maintenanceFault").value),
        technician_name: $("#technicianName").value.trim(),
        scheduled_date: date ? `${date}T09:00:00` : ""
    };

    if (
        !payload.fault_id ||
        !payload.technician_name ||
        !date
    ) {
        showToast("Please complete all work order details.", "warning");
        return;
    }

    try {
        await apiRequest("/maintenance/", {
            method: "POST",
            body: JSON.stringify(payload)
        });

        event.target.reset();

        showToast("Maintenance work order created.");

        await loadAllData();

    } catch (error) {
        showToast(error.message, "error");
    }
}

function openMaintenanceUpdate(id) {
    const item = maintenanceData.find(record =>
        Number(record.id) === Number(id)
    );

    if (!item) return;

    $("#updateMaintenanceId").value = item.id;
    $("#updateMaintenanceStatus").value = item.status || STATUS.ASSIGNED;
    $("#maintenanceAction").value = item.action_taken || "";

    bootstrap.Modal
        .getOrCreateInstance($("#updateMaintenanceModal"))
        .show();
}

async function updateMaintenance(event) {
    event.preventDefault();

    const id = $("#updateMaintenanceId").value;

    const payload = {
        status: $("#updateMaintenanceStatus").value,
        action_taken: $("#maintenanceAction").value.trim()
    };

    try {
        await apiRequest(`/maintenance/${id}`, {
            method: "PUT",
            body: JSON.stringify(payload)
        });

        bootstrap.Modal
            .getOrCreateInstance($("#updateMaintenanceModal"))
            .hide();

        showToast("Work order updated successfully.");

        await loadAllData();

    } catch (error) {
        showToast(error.message, "error");
    }
}


/* ---------------------------------------------------------
   8. DASHBOARD CALCULATIONS
--------------------------------------------------------- */

function updateDashboard(serverDashboard = null) {
    const totalEquipment = equipmentData.length;

    const operational = equipmentData.filter(item =>
        normalise(item.status) === "operational"
    ).length;

    const underMaintenance = equipmentData.filter(item =>
        normalise(item.status) === "under maintenance"
    ).length;

    const totalFaults = faultData.length;

    const resolvedFaults = faultData.filter(item =>
        isResolved(item.status)
    ).length;

    const pendingFaults = totalFaults - resolvedFaults;

    const totalMaintenance = maintenanceData.length;

    const completedMaintenance = maintenanceData.filter(item =>
        isResolved(item.status)
    ).length;

    const activeMaintenance = totalMaintenance - completedMaintenance;

    const overdueMaintenance = maintenanceData.filter(item => {
        if (isResolved(item.status) || !item.scheduled_date) {
            return false;
        }

        const date = new Date(item.scheduled_date);

        return (
            !Number.isNaN(date.getTime()) &&
            date < new Date(new Date().toDateString())
        );
    }).length;

    setText("#totalEquipment", totalEquipment);
    setText("#totalFaults", totalFaults);
    setText("#pendingFaults", pendingFaults);
    setText("#resolvedFaults", resolvedFaults);

    setText("#operationalEquipment", operational);
    setText("#underMaintenance", underMaintenance);

    setText(
        "#completionRate",
        `${totalMaintenance
            ? Math.round(completedMaintenance / totalMaintenance * 100)
            : 0}%`
    );

    setText("#overdueMaintenance", overdueMaintenance);

    setText("#totalMaintenance", totalMaintenance);
    setText("#completedMaintenance", completedMaintenance);
    setText("#activeMaintenance", activeMaintenance);

    const equipmentPercent = totalEquipment
        ? operational / totalEquipment * 100
        : 0;

    const maintenancePercent = totalEquipment
        ? underMaintenance / totalEquipment * 100
        : 0;

    const completionPercent = totalMaintenance
        ? completedMaintenance / totalMaintenance * 100
        : 0;

    const overduePercent = totalMaintenance
        ? overdueMaintenance / totalMaintenance * 100
        : 0;

    setProgress("#operationalProgress", equipmentPercent);
    setProgress("#maintenanceProgress", maintenancePercent);
    setProgress("#completionProgress", completionPercent);
    setProgress("#overdueProgress", overduePercent);

    if (serverDashboard && typeof serverDashboard === "object") {
        console.info(
            "Maintenance360 dashboard API data:",
            serverDashboard
        );
    }
}

function setProgress(selector, percentage) {
    const element = $(selector);

    if (element) {
        element.style.width =
            `${Math.max(0, Math.min(100, percentage))}%`;
    }
}


/* ---------------------------------------------------------
   9. CHARTS
--------------------------------------------------------- */

function createOrUpdateChart(canvasId, existingChart, config) {
    const canvas = document.getElementById(canvasId);

    if (!canvas || typeof Chart === "undefined") {
        return existingChart;
    }

    if (existingChart) {
        existingChart.destroy();
    }

    return new Chart(canvas, config);
}

function chartOptions() {
    return {
        responsive: true,
        maintainAspectRatio: false,

        plugins: {
            legend: {
                position: "bottom",

                labels: {
                    usePointStyle: true,
                    pointStyle: "circle",
                    padding: 17,
                    color: "#64748b",

                    font: {
                        family: "DM Sans",
                        size: 10
                    }
                }
            }
        }
    };
}

function updateCharts() {
    const equipmentCounts = {};

    equipmentData.forEach(item => {
        const label = item.status || "Unknown";

        equipmentCounts[label] =
            (equipmentCounts[label] || 0) + 1;
    });

    const faultCounts = {};

    faultData.forEach(item => {
        const label = item.priority || "Unknown";

        faultCounts[label] =
            (faultCounts[label] || 0) + 1;
    });

    const maintenanceCounts = {};

    maintenanceData.forEach(item => {
        const label = item.status || "Unknown";

        maintenanceCounts[label] =
            (maintenanceCounts[label] || 0) + 1;
    });

    const equipmentLabels = Object.keys(equipmentCounts);
    const faultLabels = Object.keys(faultCounts);
    const maintenanceLabels = Object.keys(maintenanceCounts);

    equipmentChartInstance = createOrUpdateChart(
        "equipmentChart",
        equipmentChartInstance,
        {
            type: "doughnut",

            data: {
                labels: equipmentLabels.length
                    ? equipmentLabels
                    : ["No equipment"],

                datasets: [{
                    data: equipmentLabels.length
                        ? Object.values(equipmentCounts)
                        : [1],

                    backgroundColor: equipmentLabels.length
                        ? [
                            "#16a34a",
                            "#f59e0b",
                            "#3b82f6",
                            "#94a3b8",
                            "#dc2626"
                        ]
                        : ["#e7ebf1"],

                    borderWidth: 0,
                    hoverOffset: 5
                }]
            },

            options: {
                ...chartOptions(),
                cutout: "70%"
            }
        }
    );

    faultChartInstance = createOrUpdateChart(
        "faultChart",
        faultChartInstance,
        {
            type: "bar",

            data: {
                labels: faultLabels.length
                    ? faultLabels
                    : ["No faults"],

                datasets: [{
                    label: "Reported faults",

                    data: faultLabels.length
                        ? Object.values(faultCounts)
                        : [0],

                    backgroundColor: [
                        "#60a5fa",
                        "#f59e0b",
                        "#f97316",
                        "#dc2626"
                    ],

                    borderRadius: 7,
                    maxBarThickness: 38
                }]
            },

            options: {
                ...chartOptions(),

                plugins: {
                    legend: {
                        display: false
                    }
                },

                scales: {
                    x: {
                        grid: {
                            display: false
                        },

                        ticks: {
                            color: "#64748b",
                            font: {
                                size: 10
                            }
                        }
                    },

                    y: {
                        beginAtZero: true,

                        ticks: {
                            precision: 0,
                            color: "#64748b",
                            font: {
                                size: 10
                            }
                        },

                        grid: {
                            color: "#eef1f5"
                        }
                    }
                }
            }
        }
    );

    maintenanceChartInstance = createOrUpdateChart(
        "maintenanceChart",
        maintenanceChartInstance,
        {
            type: "doughnut",

            data: {
                labels: maintenanceLabels.length
                    ? maintenanceLabels
                    : ["No work orders"],

                datasets: [{
                    data: maintenanceLabels.length
                        ? Object.values(maintenanceCounts)
                        : [1],

                    backgroundColor: maintenanceLabels.length
                        ? [
                            "#2563eb",
                            "#06b6d4",
                            "#16a34a",
                            "#f59e0b",
                            "#94a3b8"
                        ]
                        : ["#e7ebf1"],

                    borderWidth: 0,
                    hoverOffset: 5
                }]
            },

            options: {
                ...chartOptions(),
                cutout: "70%"
            }
        }
    );
}


/* ---------------------------------------------------------
   10. RECENT EQUIPMENT AND ALERTS
--------------------------------------------------------- */

function renderRecentEquipment() {
    const table = $("#recentEquipmentTable");
    if (!table) return;

    /*
       BACKEND RETURNS EQUIPMENT IN DESCENDING ID ORDER.
       Therefore, the first five records are the newest assets.
       Do not use slice(-5).reverse() here.
    */

    const recent = [...equipmentData]
        .sort((a, b) => Number(b.id) - Number(a.id))
        .slice(0, 5);

    if (!recent.length) {
        table.innerHTML = `
            <tr>
                <td colspan="4" class="table-loading">
                    No equipment registered yet.
                </td>
            </tr>
        `;

        return;
    }

    table.innerHTML = recent.map(item => `
        <tr>
            <td>
                <div class="equipment-name-cell">
                    <span class="equipment-mini-icon">
                        <i class="bi ${equipmentIcon(item.category, item.name)}"></i>
                    </span>

                    <strong>${escapeHTML(item.name)}</strong>
                </div>
            </td>

            <td>${escapeHTML(item.category || "—")}</td>
            <td>${escapeHTML(item.location || "—")}</td>
            <td>${statusBadge(item.status)}</td>
        </tr>
    `).join("");
}

function renderAlerts() {
    const container = $("#recentAlerts");
    if (!container) return;

    const alerts = [];

    faultData
        .filter(item => !isResolved(item.status))
        .forEach(item => {
            alerts.push({
                title: item.title || "Unresolved fault",

                description:
                    `${getEquipmentName(item.equipment_id)} · ${item.priority || "Normal"} priority`,

                type: normalise(item.priority) === "critical"
                    ? "critical"
                    : "warning"
            });
        });

    maintenanceData
        .filter(item => {
            if (isResolved(item.status) || !item.scheduled_date) {
                return false;
            }

            const date = new Date(item.scheduled_date);

            return (
                !Number.isNaN(date.getTime()) &&
                date < new Date(new Date().toDateString())
            );
        })
        .forEach(item => {
            alerts.push({
                title: "Maintenance overdue",

                description:
                    `${getFaultTitle(item.fault_id)} · ${item.technician_name || "Unassigned"}`,

                type: "critical"
            });
        });

    setText("#alertCount", alerts.length);

    if (!alerts.length) {
        container.innerHTML = `
            <div class="empty-state compact-empty">
                <i
                    class="bi bi-shield-check"
                    style="font-size:23px;color:#16a34a">
                </i>

                <p>No outstanding alerts</p>

                <small>
                    There are no unresolved faults or overdue work orders.
                </small>
            </div>
        `;

        return;
    }

    container.innerHTML = alerts.slice(0, 5).map(alert => `
        <div class="alert-item">
            <span class="alert-indicator ${
                alert.type === "critical" ? "critical" : ""
            }"></span>

            <div>
                <strong>${escapeHTML(alert.title)}</strong>
                <small>${escapeHTML(alert.description)}</small>
            </div>
        </div>
    `).join("");
}


/* ---------------------------------------------------------
   11. LOAD ALL DATA
--------------------------------------------------------- */

async function loadAllData() {
    if (isLoading) return;

    isLoading = true;

    const refreshButton = $("#refreshButton");
    const originalIcon = refreshButton?.innerHTML;

    if (refreshButton) {
        refreshButton.innerHTML =
            '<i class="bi bi-arrow-clockwise"></i>';

        refreshButton.disabled = true;
    }

    try {
        const results = await Promise.allSettled([
            apiRequest("/equipment/"),
            apiRequest("/faults/"),
            apiRequest("/maintenance/"),
            apiRequest("/dashboard/")
        ]);

        const failures = [];

        if (
            results[0].status === "fulfilled" &&
            Array.isArray(results[0].value)
        ) {
            equipmentData = results[0].value;
        } else {
            failures.push("equipment");
        }

        if (
            results[1].status === "fulfilled" &&
            Array.isArray(results[1].value)
        ) {
            faultData = results[1].value;
        } else {
            failures.push("faults");
        }

        if (
            results[2].status === "fulfilled" &&
            Array.isArray(results[2].value)
        ) {
            maintenanceData = results[2].value;
        } else {
            failures.push("maintenance");
        }

        const dashboard = results[3].status === "fulfilled"
            ? results[3].value
            : null;

        const coreDataAvailable = results
            .slice(0, 3)
            .some(result => result.status === "fulfilled");

        setSystemConnection(coreDataAvailable);

        updateEquipmentSummary();

        populateEquipmentDropdown();
        populateMaintenanceDropdown();

        renderEquipmentTable();
        renderFaultTable();
        renderMaintenanceTable();

        renderRecentEquipment();
        renderAlerts();

        updateDashboard(dashboard);
        updateCharts();

        if (failures.length === 3) {
            showToast(
                "Could not load application data. Check your backend.",
                "error"
            );
        } else if (failures.length > 0) {
            showToast(
                `Some data could not be loaded: ${failures.join(", ")}.`,
                "warning"
            );
        }

    } catch (error) {
        setSystemConnection(false);
        showToast(error.message, "error");

    } finally {
        isLoading = false;

        if (refreshButton) {
            refreshButton.innerHTML =
                originalIcon || '<i class="bi bi-arrow-clockwise"></i>';

            refreshButton.disabled = false;
        }
    }
}


/* ---------------------------------------------------------
   12. EVENT LISTENERS
--------------------------------------------------------- */

function setupNavigation() {
    document.querySelectorAll("[data-section], .nav-link").forEach(button => {
        button.addEventListener("click", () => {
            showSection(
                button.dataset.section,
                button.dataset.scroll || null
            );
        });
    });

    $("#menuToggle")?.addEventListener("click", () => {
        $("#sidebar")?.classList.add("sidebar-open");
        $("#sidebarOverlay")?.classList.add("visible");
    });

    $("#closeSidebar")?.addEventListener("click", () => {
        $("#sidebar")?.classList.remove("sidebar-open");
        $("#sidebarOverlay")?.classList.remove("visible");
    });

    $("#sidebarOverlay")?.addEventListener("click", () => {
        $("#sidebar")?.classList.remove("sidebar-open");
        $("#sidebarOverlay")?.classList.remove("visible");
    });
}

function setupForms() {
    $("#equipmentForm")?.addEventListener("submit", addEquipment);
    $("#faultForm")?.addEventListener("submit", addFault);
    $("#maintenanceForm")?.addEventListener("submit", addMaintenance);

    $("#updateMaintenanceForm")?.addEventListener(
        "submit",
        updateMaintenance
    );
}

function setupTableActions() {
    document.addEventListener("click", event => {
        const button = event.target.closest("[data-action]");
        if (!button) return;

        const id = button.dataset.id;
        const action = button.dataset.action;

        if (action === "edit-equipment") {
            openEquipmentEditModal(id);
        }

        if (action === "delete-equipment") {
            deleteEquipment(id);
        }

        if (action === "update-maintenance") {
            openMaintenanceUpdate(id);
        }
    });

    document.addEventListener("change", event => {
        const select = event.target.closest(".fault-status-select");
        if (!select) return;

        updateFaultStatus(
            select.dataset.faultId,
            select.value
        );
    });
}

function setupSearch() {
    $("#equipmentSearch")?.addEventListener(
        "input",
        searchEquipment
    );
}

function setupRefresh() {
    $("#refreshButton")?.addEventListener(
        "click",
        loadAllData
    );

    $("#dashboardRefresh")?.addEventListener(
        "click",
        loadAllData
    );
}


/* ---------------------------------------------------------
   13. APPLICATION STARTUP
--------------------------------------------------------- */

document.addEventListener("DOMContentLoaded", () => {
    setupNavigation();
    setupForms();
    setupTableActions();
    setupSearch();
    setupRefresh();

    const dateInput = $("#scheduledDate");

    if (dateInput) {
        const today = new Date();

        const localToday = [
            today.getFullYear(),
            String(today.getMonth() + 1).padStart(2, "0"),
            String(today.getDate()).padStart(2, "0")
        ].join("-");

        dateInput.min = localToday;
    }

    loadAllData();
});








