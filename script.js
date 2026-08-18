// ==========================================================================
// RAILGO - ADVANCED IRCTC TRAIN RESERVATION & TELEMETRY ENGINE
// ==========================================================================

// Global Booking State
let booking = {
    source: "Bengaluru (SBC)",
    destination: "Belagavi (BGM)",
    date: "",
    quota: "GN",
    quotaName: "General Quota",
    train: null,
    class: "Sleeper (SL)",
    passengers: [
        { id: 1, name: "Rahul Sharma", age: 28, gender: "Male", berth: "LB", meal: "Veg", senior: false }
    ],
    contact: { mobile: "9876543210", email: "traveller@gmail.com" },
    allocatedSeats: ["S4-21 (LB)"],
    baseFare: 420,
    gstFare: 0,
    charges: 40,
    discount: 0,
    finalPrice: 460,
    couponApplied: null,
    pnr: "",
    bookingId: "",
    paymentMethod: "UPI",
    coach: "S4",
    status: "CONFIRMED",
    bookedAt: ""
};

let bookings = [];
let selectedSeats = [];
let activeQuota = "GN";
let foodCart = [];

// --------------------------------------------------------------------------
// 1. PAGE NAVIGATION CONTROLLER
// --------------------------------------------------------------------------

function showPage(page) {
    document.querySelectorAll(".page").forEach(p => {
        p.classList.remove("active");
    });

    const targetPage = document.getElementById(page);
    if (targetPage) {
        targetPage.classList.add("active");
    }

    // Update active nav button
    document.querySelectorAll("nav button").forEach(btn => {
        btn.classList.remove("active");
    });
    const activeNavBtn = document.getElementById(`nav-${page}`);
    if (activeNavBtn) {
        activeNavBtn.classList.add("active");
    }

    // Page-specific lifecycle hooks
    if (page === "history") {
        displayHistory();
    }
    if (page === "cancellation") {
        displayCancellation();
    }
    if (page === "passenger") {
        renderPassengerRows();
    }
    if (page === "class") {
        updateClassPricePreviews();
    }
    if (page === "seats") {
        renderCoachLayout();
    }
    if (page === "payment") {
        calculateFareBreakdown();
        paymentMethod(booking.paymentMethod || "UPI");
    }
    if (page === "food") {
        renderFoodMenu();
        updateFoodCartUI();
    }
    if (page === "tracking") {
        updateLiveTelemetry();
        renderStationTimetable();
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
}

// --------------------------------------------------------------------------
// 2. STATION SWAPPING & QUOTA SELECTOR
// --------------------------------------------------------------------------

function swapStations(isBookingPage = false) {
    if (isBookingPage) {
        const src = document.getElementById("bookingSource");
        const dst = document.getElementById("bookingDestination");
        if (src && dst) {
            const temp = src.value;
            src.value = dst.value;
            dst.value = temp;
        }
    } else {
        const src = document.getElementById("source");
        const dst = document.getElementById("destination");
        if (src && dst) {
            const temp = src.value;
            src.value = dst.value;
            dst.value = temp;
        }
    }
}

function setQuota(code, element) {
    activeQuota = code;
    booking.quota = code;
    
    const quotaNames = {
        GN: "General Quota (GN)",
        TQ: "Tatkal Quota (TQ)",
        LD: "Ladies Quota (LD)",
        SS: "Senior Citizen (SS)",
        PT: "Premium Tatkal (PT)"
    };
    booking.quotaName = quotaNames[code] || "General Quota";

    document.querySelectorAll(".quota-tab").forEach(tab => tab.classList.remove("active"));
    if (element) element.classList.add("active");

    // Re-run search if results exist
    const resultsContainer = document.getElementById("trainResults");
    if (resultsContainer && resultsContainer.innerHTML.trim() !== "") {
        searchTrains();
    }
}

// --------------------------------------------------------------------------
// 3. REALISTIC TRAIN DATABASE & SEARCH ENGINE
// --------------------------------------------------------------------------

const trainDatabase = [
    {
        number: "20608",
        name: "Vande Bharat Superfast Express",
        type: "vande",
        typeLabel: "Vande Bharat",
        departure: "05:45 AM",
        arrival: "01:15 PM",
        duration: "7h 30m",
        pantry: true,
        runsOn: ["M", "T", "W", "T", "F", "S", "S"],
        classes: {
            "CC": { name: "AC Chair Car", price: 1250, status: "AVL 64", statusCode: "avl" },
            "EC": { name: "Executive Chair", price: 2350, status: "AVL 18", statusCode: "avl" },
            "3A": { name: "3 Tier AC", price: 1450, status: "AVL 42", statusCode: "avl" },
            "2A": { name: "2 Tier AC", price: 2100, status: "AVL 12", statusCode: "avl" }
        }
    },
    {
        number: "12627",
        name: "Karnataka Superfast Express",
        type: "superfast",
        typeLabel: "Superfast",
        departure: "06:30 AM",
        arrival: "03:45 PM",
        duration: "9h 15m",
        pantry: true,
        runsOn: ["M", "T", "W", "T", "F", "S", "S"],
        classes: {
            "SL": { name: "Sleeper", price: 420, status: "AVL 48", statusCode: "avl" },
            "3A": { name: "AC 3 Tier", price: 1120, status: "AVL 24", statusCode: "avl" },
            "2A": { name: "AC 2 Tier", price: 1680, status: "AVL 14", statusCode: "avl" },
            "1A": { name: "First AC", price: 2850, status: "RAC 4", statusCode: "rac" }
        }
    },
    {
        number: "16589",
        name: "Rani Chennamma Express",
        type: "express",
        typeLabel: "Express",
        departure: "09:15 PM",
        arrival: "06:30 AM",
        duration: "9h 15m",
        pantry: false,
        runsOn: ["M", "T", "W", "T", "F", "S", "S"],
        classes: {
            "SL": { name: "Sleeper", price: 390, status: "AVL 92", statusCode: "avl" },
            "3A": { name: "AC 3 Tier", price: 1050, status: "AVL 36", statusCode: "avl" },
            "2A": { name: "AC 2 Tier", price: 1550, status: "AVL 16", statusCode: "avl" },
            "1A": { name: "First AC", price: 2600, status: "WL 8", statusCode: "wl" }
        }
    },
    {
        number: "22692",
        name: "Bengaluru - Delhi Rajdhani Express",
        type: "rajdhani",
        typeLabel: "Rajdhani SF",
        departure: "08:00 PM",
        arrival: "05:30 AM",
        duration: "9h 30m",
        pantry: true,
        runsOn: ["M", "T", "W", "T", "F", "S", "S"],
        classes: {
            "3A": { name: "AC 3 Tier", price: 1650, status: "AVL 82", statusCode: "avl" },
            "2A": { name: "AC 2 Tier", price: 2450, status: "AVL 28", statusCode: "avl" },
            "1A": { name: "First AC", price: 3850, status: "AVL 8", statusCode: "avl" }
        }
    },
    {
        number: "16535",
        name: "Gol Gumbaz Express",
        type: "express",
        typeLabel: "Express",
        departure: "07:30 PM",
        arrival: "05:15 AM",
        duration: "9h 45m",
        pantry: true,
        runsOn: ["M", "T", "W", "T", "F", "S", "S"],
        classes: {
            "SL": { name: "Sleeper", price: 380, status: "AVL 114", statusCode: "avl" },
            "3A": { name: "AC 3 Tier", price: 1020, status: "AVL 44", statusCode: "avl" },
            "2A": { name: "AC 2 Tier", price: 1500, status: "RAC 6", statusCode: "rac" }
        }
    }
];

function searchTrains() {
    const source = document.getElementById("source").value.trim();
    const destination = document.getElementById("destination").value.trim();
    const date = document.getElementById("journeyDate").value;

    if (!source || !destination || !date) {
        alert("Please enter both origin and destination stations and pick a journey date.");
        return;
    }

    if (source.toLowerCase() === destination.toLowerCase()) {
        alert("Source and Destination stations cannot be the same.");
        return;
    }

    booking.source = source;
    booking.destination = destination;
    booking.date = date;

    const result = document.getElementById("trainResults");
    if (!result) return;

    result.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 40px; margin-bottom: 20px; flex-wrap: wrap; gap: 10px;">
            <div>
                <h2 style="color: #0b3d91; font-size: 24px;">
                    🚆 Available Trains (${source} ➔ ${destination})
                </h2>
                <p style="color: #64748b; font-size: 14px;">
                    Showing <strong>${trainDatabase.length} trains</strong> for <strong>${date}</strong> | Quota: <strong style="color: #0b63ce;">${booking.quotaName}</strong>
                </p>
            </div>
            <div style="font-size: 13px; color: #16a34a; background: #ecfdf5; border: 1px solid #a7f3d0; padding: 6px 12px; border-radius: 8px; font-weight: 700;">
                ✓ Direct IRCTC Gateway Active
            </div>
        </div>
    `;

    trainDatabase.forEach((train, idx) => {
        const trainCard = document.createElement("div");
        trainCard.className = "train-card";

        // Generate day pills
        const dayPills = train.runsOn.map(d => `<span class="run-day active">${d}</span>`).join("");

        // Generate class availability cards
        let classCardsHTML = "";
        for (const [clsCode, clsData] of Object.entries(train.classes)) {
            // Apply Tatkal surcharge if TQ is selected
            let price = clsData.price;
            let statusText = clsData.status;
            let statusClass = `status-${clsData.statusCode}`;

            if (activeQuota === "TQ") {
                price += (clsCode === "SL" ? 150 : 350);
                statusText = (clsData.statusCode === "avl") ? `TQ AVL ${Math.max(4, parseInt(clsData.status.replace(/\D/g, '')) - 10)}` : "TQ RAC 2";
            } else if (activeQuota === "LD") {
                statusText = `LD AVL 6`;
                statusClass = "status-avl";
            }

            classCardsHTML += `
                <div class="class-avail-card" onclick='pickTrainAndClass(${JSON.stringify(train)}, "${clsCode}", ${price})'>
                    <div class="class-code">
                        <span>${clsCode}</span>
                        <span>₹${price}</span>
                    </div>
                    <div style="font-size: 11.5px; color: #64748b; margin-top: 2px;">${clsData.name}</div>
                    <div class="class-status ${statusClass}">${statusText}</div>
                </div>
            `;
        }

        trainCard.innerHTML = `
            <div class="train-header">
                <div>
                    <div class="train-name-badge">
                        <h3 style="color: #0b3d91; font-size: 18px; margin: 0;">${train.name}</h3>
                        <span class="train-type-tag tag-${train.type}">${train.typeLabel}</span>
                        <strong style="color: #64748b; font-size: 13px;">#${train.number}</strong>
                    </div>
                    <div class="train-runs-on">
                        <span>Runs on:</span>
                        ${dayPills}
                        <span style="margin-left: 10px; color: ${train.pantry ? '#16a34a' : '#94a3b8'};">
                            ${train.pantry ? '🍽️ Pantry Car' : '🚫 No Pantry'}
                        </span>
                    </div>
                </div>
                <div style="text-align: right;">
                    <span style="font-size: 12px; color: #64748b;">Fastest</span>
                    <strong style="display: block; font-size: 16px; color: #0b63ce;">${train.duration}</strong>
                </div>
            </div>

            <div class="train-schedule">
                <div class="schedule-station">
                    <div class="time">${train.departure}</div>
                    <div class="stn-name">${source.split(' ')[0]}</div>
                </div>

                <div class="schedule-duration">
                    <span style="font-size: 12px; color: #64748b; font-weight: 600;">⏱️ ${train.duration}</span>
                    <div class="duration-line"></div>
                    <span style="font-size: 11.5px; color: #16a34a; font-weight: 700;">Daily Express</span>
                </div>

                <div class="schedule-station right">
                    <div class="time">${train.arrival}</div>
                    <div class="stn-name">${destination.split(' ')[0]}</div>
                </div>
            </div>

            <!-- Class & Fare Grid -->
            <div class="class-avail-grid">
                ${classCardsHTML}
            </div>
        `;

        result.appendChild(trainCard);
    });

    result.scrollIntoView({ behavior: "smooth" });
}

function startBooking() {
    const source = document.getElementById("bookingSource").value.trim();
    const destination = document.getElementById("bookingDestination").value.trim();
    const date = document.getElementById("bookingDate").value;

    if (!source || !destination || !date) {
        alert("Please specify travel route and date.");
        return;
    }

    document.getElementById("source").value = source;
    document.getElementById("destination").value = destination;
    document.getElementById("journeyDate").value = date;

    searchTrains();
    showPage("home");
}

function pickTrainAndClass(train, classCode, price) {
    booking.train = train;
    booking.class = `${classCode} - ${train.classes[classCode]?.name || classCode}`;
    booking.baseFare = price;
    
    // Default coach
    booking.coach = classCode.startsWith("3A") ? "B2" : (classCode.startsWith("2A") ? "A1" : (classCode.startsWith("1A") ? "H1" : "S4"));

    showPage("passenger");
}

// --------------------------------------------------------------------------
// 4. MULTI-PASSENGER MANAGER
// --------------------------------------------------------------------------

function renderPassengerRows() {
    const container = document.getElementById("passengerListContainer");
    if (!container) return;

    container.innerHTML = "";

    booking.passengers.forEach((pax, index) => {
        const row = document.createElement("div");
        row.className = "passenger-row";
        row.innerHTML = `
            <div class="passenger-row-header">
                <strong>Passenger #${index + 1}</strong>
                ${booking.passengers.length > 1 ? `<button type="button" class="remove-pax-btn" onclick="removePassengerRow(${pax.id})">❌ Remove</button>` : ''}
            </div>

            <div class="pax-fields">
                <div>
                    <label>Full Name (as per Govt ID)</label>
                    <input type="text" id="paxName_${pax.id}" value="${pax.name}" placeholder="e.g. Rahul Sharma" required>
                </div>
                <div>
                    <label>Age</label>
                    <input type="number" id="paxAge_${pax.id}" value="${pax.age}" placeholder="Age" min="1" max="120" required>
                </div>
                <div>
                    <label>Gender</label>
                    <select id="paxGender_${pax.id}">
                        <option value="Male" ${pax.gender === 'Male' ? 'selected' : ''}>Male</option>
                        <option value="Female" ${pax.gender === 'Female' ? 'selected' : ''}>Female</option>
                        <option value="Transgender" ${pax.gender === 'Transgender' ? 'selected' : ''}>Transgender</option>
                    </select>
                </div>
                <div>
                    <label>Berth Preference</label>
                    <select id="paxBerth_${pax.id}">
                        <option value="LB" ${pax.berth === 'LB' ? 'selected' : ''}>Lower Berth (LB)</option>
                        <option value="MB" ${pax.berth === 'MB' ? 'selected' : ''}>Middle Berth (MB)</option>
                        <option value="UB" ${pax.berth === 'UB' ? 'selected' : ''}>Upper Berth (UB)</option>
                        <option value="SL" ${pax.berth === 'SL' ? 'selected' : ''}>Side Lower (SL)</option>
                        <option value="SU" ${pax.berth === 'SU' ? 'selected' : ''}>Side Upper (SU)</option>
                        <option value="NP" ${pax.berth === 'NP' ? 'selected' : ''}>No Preference</option>
                    </select>
                </div>
            </div>

            <div style="display: flex; gap: 20px; margin-top: 10px; font-size: 13px; color: #475569;">
                <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-weight: 500;">
                    <input type="checkbox" id="paxSenior_${pax.id}" ${pax.senior ? 'checked' : ''} style="width: auto; margin: 0;">
                    Senior Citizen Concession (60+ yrs)
                </label>
                <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; font-weight: 500;">
                    Meal Choice:
                    <select id="paxMeal_${pax.id}" style="width: auto; padding: 4px 8px; margin: 0; font-size: 12px;">
                        <option value="Veg" ${pax.meal === 'Veg' ? 'selected' : ''}>Veg Meal</option>
                        <option value="Non-Veg" ${pax.meal === 'Non-Veg' ? 'selected' : ''}>Non-Veg</option>
                        <option value="Jain" ${pax.meal === 'Jain' ? 'selected' : ''}>Jain Meal</option>
                        <option value="None" ${pax.meal === 'None' ? 'selected' : ''}>No Meal</option>
                    </select>
                </label>
            </div>
        `;
        container.appendChild(row);
    });
}

function addPassengerRow() {
    if (booking.passengers.length >= 6) {
        alert("Maximum 6 passengers are allowed per booking under Indian Railways reservation rules.");
        return;
    }

    const nextId = Date.now();
    booking.passengers.push({
        id: nextId,
        name: "",
        age: "",
        gender: "Male",
        berth: "LB",
        meal: "Veg",
        senior: false
    });

    renderPassengerRows();
}

function removePassengerRow(id) {
    if (booking.passengers.length <= 1) return;
    booking.passengers = booking.passengers.filter(p => p.id !== id);
    renderPassengerRows();
}

function savePassengers() {
    // Read and validate all rows
    const updatedPassengers = [];

    for (let i = 0; i < booking.passengers.length; i++) {
        const p = booking.passengers[i];
        const nameEl = document.getElementById(`paxName_${p.id}`);
        const ageEl = document.getElementById(`paxAge_${p.id}`);
        const genderEl = document.getElementById(`paxGender_${p.id}`);
        const berthEl = document.getElementById(`paxBerth_${p.id}`);
        const mealEl = document.getElementById(`paxMeal_${p.id}`);
        const seniorEl = document.getElementById(`paxSenior_${p.id}`);

        if (!nameEl || !nameEl.value.trim()) {
            alert(`Please enter the full name for Passenger #${i + 1}.`);
            return;
        }

        const ageVal = parseInt(ageEl.value, 10);
        if (!ageVal || ageVal < 1 || ageVal > 120) {
            alert(`Please enter a valid age for Passenger #${i + 1}.`);
            return;
        }

        updatedPassengers.push({
            id: p.id,
            name: nameEl.value.trim(),
            age: ageVal,
            gender: genderEl.value,
            berth: berthEl.value,
            meal: mealEl.value,
            senior: seniorEl.checked
        });
    }

    const mob = document.getElementById("contactMobile").value.trim();
    const eml = document.getElementById("contactEmail").value.trim();

    if (!mob || mob.length < 10) {
        alert("Please enter a valid 10-digit mobile number for E-Ticket SMS delivery.");
        return;
    }

    booking.passengers = updatedPassengers;
    booking.contact = { mobile: mob, email: eml };

    showPage("class");
}

// --------------------------------------------------------------------------
// 5. CLASS SELECTION & DYNAMIC PRICING
// --------------------------------------------------------------------------

function updateClassPricePreviews() {
    const base = booking.train ? booking.train.classes?.["SL"]?.price || 420 : 420;
    const paxCount = booking.passengers.length || 1;

    const elSL = document.getElementById("classPriceSL");
    const el3A = document.getElementById("classPrice3A");
    const el2A = document.getElementById("classPrice2A");
    const el1A = document.getElementById("classPrice1A");

    if (elSL) elSL.innerText = `₹${Math.round(base * paxCount)}`;
    if (el3A) el3A.innerText = `₹${Math.round(base * 2.65 * paxCount)}`;
    if (el2A) el2A.innerText = `₹${Math.round(base * 4.0 * paxCount)}`;
    if (el1A) el1A.innerText = `₹${Math.round(base * 6.8 * paxCount)}`;
}

function selectClass(className) {
    booking.class = className;

    let multiplier = 1.0;
    if (className.includes("3A")) multiplier = 2.65;
    else if (className.includes("2A")) multiplier = 4.0;
    else if (className.includes("1A")) multiplier = 6.8;

    const baseUnit = booking.train ? booking.train.classes?.["SL"]?.price || 420 : 420;
    booking.baseFare = Math.round(baseUnit * multiplier);

    booking.coach = className.includes("3A") ? "B2" : (className.includes("2A") ? "A1" : (className.includes("1A") ? "H1" : "S4"));

    showPage("seats");
}

// --------------------------------------------------------------------------
// 6. AUTHENTIC COACH BERTH LAYOUT & AUTO-ASSIGN
// --------------------------------------------------------------------------

function renderCoachLayout() {
    const container = document.getElementById("seatContainer");
    const seatsNeededEl = document.getElementById("seatsNeededCount");
    if (!container) return;

    const neededCount = booking.passengers.length || 1;
    if (seatsNeededEl) seatsNeededEl.innerText = neededCount;

    container.innerHTML = "";
    selectedSeats = [];
    updateSelectedSeatsDisplay();

    // Indian Railways Standard 32-Seat Compartment Demo Matrix
    // Structure: LB, MB, UB, LB | Aisle | SL, SU
    const berthTypes = ["LB", "MB", "UB", "LB", "MB", "UB", "SL", "SU"];
    const occupiedSeatNumbers = [3, 7, 12, 18, 22, 27, 29];

    for (let i = 1; i <= 32; i++) {
        const berthType = berthTypes[(i - 1) % berthTypes.length];
        const seatBtn = document.createElement("button");
        seatBtn.className = "berth-seat";
        seatBtn.type = "button";
        seatBtn.innerHTML = `
            <span>${i}</span>
            <span class="berth-type-tag">${berthType}</span>
        `;

        if (occupiedSeatNumbers.includes(i)) {
            seatBtn.classList.add("occupied-seat");
            seatBtn.disabled = true;
            seatBtn.title = "Berth already booked";
        } else {
            seatBtn.onclick = function () {
                toggleSeatSelection(seatBtn, `${booking.coach}-${i} (${berthType})`);
            };
        }

        container.appendChild(seatBtn);

        // Add aisle gap after every 4 seats
        if (i % 6 === 4) {
            const aisleSpace = document.createElement("div");
            aisleSpace.style.width = "10px";
            container.appendChild(aisleSpace);
        }
    }

    // Auto assign initial berths based on passenger count
    autoAssignSeats();
}

function toggleSeatSelection(element, seatLabel) {
    const needed = booking.passengers.length || 1;

    if (selectedSeats.includes(seatLabel)) {
        selectedSeats = selectedSeats.filter(s => s !== seatLabel);
        element.classList.remove("selected-seat");
    } else {
        if (selectedSeats.length >= needed) {
            // Drop first
            const oldest = selectedSeats.shift();
            document.querySelectorAll(".berth-seat").forEach(btn => {
                if (btn.innerText.includes(oldest.split(' ')[0].split('-')[1])) {
                    btn.classList.remove("selected-seat");
                }
            });
        }
        selectedSeats.push(seatLabel);
        element.classList.add("selected-seat");
    }

    updateSelectedSeatsDisplay();
}

function updateSelectedSeatsDisplay() {
    const display = document.getElementById("selectedSeat");
    if (display) {
        display.innerText = selectedSeats.length > 0 ? selectedSeats.join(", ") : "None";
    }
}

function autoAssignSeats() {
    selectedSeats = [];
    document.querySelectorAll(".berth-seat").forEach(b => b.classList.remove("selected-seat"));

    const needed = booking.passengers.length || 1;
    const allAvailable = document.querySelectorAll(".berth-seat:not(.occupied-seat)");

    for (let i = 0; i < needed && i < allAvailable.length; i++) {
        const btn = allAvailable[i];
        btn.classList.add("selected-seat");
        const seatNo = btn.querySelector("span").innerText;
        const bType = btn.querySelector(".berth-type-tag").innerText;
        selectedSeats.push(`${booking.coach}-${seatNo} (${bType})`);
    }

    updateSelectedSeatsDisplay();
}

function continuePayment() {
    const needed = booking.passengers.length || 1;
    if (selectedSeats.length < needed) {
        alert(`Please select all ${needed} berths on the coach layout.`);
        return;
    }

    booking.allocatedSeats = [...selectedSeats];
    showPage("payment");
}

// --------------------------------------------------------------------------
// 7. FARE CALCULATION & COUPON CODE SYSTEM
// --------------------------------------------------------------------------

function calculateFareBreakdown() {
    const paxCount = booking.passengers.length || 1;
    const baseTotal = booking.baseFare * paxCount;
    const charges = 40;
    const isAC = booking.class.includes("AC") || booking.class.includes("1A") || booking.class.includes("2A") || booking.class.includes("3A");
    const gst = isAC ? Math.round(baseTotal * 0.05) : 0;
    const discount = booking.discount || 0;
    const total = Math.max(0, baseTotal + charges + gst - discount);

    booking.gstFare = gst;
    booking.charges = charges;
    booking.finalPrice = total;

    const elPax = document.getElementById("payPaxCount");
    const elBase = document.getElementById("payBaseFare");
    const elGst = document.getElementById("payGstAmount");
    const elTotal = document.getElementById("payTotalAmount");

    if (elPax) elPax.innerText = paxCount;
    if (elBase) elBase.innerText = `₹${baseTotal}`;
    if (elGst) elGst.innerText = `₹${gst}`;
    if (elTotal) elTotal.innerText = `₹${total}`;
}

function applyCoupon() {
    const input = document.getElementById("couponInput");
    const msg = document.getElementById("couponMessage");
    const discRow = document.getElementById("discountRow");
    const discAmt = document.getElementById("payDiscountAmount");

    if (!input || !msg) return;

    const code = input.value.trim().toUpperCase();

    if (code === "RAIL50") {
        booking.discount = 50;
        booking.couponApplied = "RAIL50";
        msg.innerHTML = `<span style="color: #16a34a; font-weight: bold;">✓ Flat ₹50 Discount Applied!</span>`;
    } else if (code === "FIRSTTRIP") {
        booking.discount = Math.round(booking.baseFare * 0.10);
        booking.couponApplied = "FIRSTTRIP";
        msg.innerHTML = `<span style="color: #16a34a; font-weight: bold;">✓ 10% First Booking Discount Applied!</span>`;
    } else if (code === "IRCTC100") {
        booking.discount = 100;
        booking.couponApplied = "IRCTC100";
        msg.innerHTML = `<span style="color: #16a34a; font-weight: bold;">✓ ₹100 Special Festival Voucher Applied!</span>`;
    } else {
        booking.discount = 0;
        booking.couponApplied = null;
        msg.innerHTML = `<span style="color: #dc2626; font-weight: bold;">✗ Invalid or expired coupon code.</span>`;
    }

    if (booking.discount > 0 && discRow && discAmt) {
        discRow.style.display = "flex";
        discAmt.innerText = `-₹${booking.discount}`;
    }

    calculateFareBreakdown();
}

function paymentMethod(method) {
    booking.paymentMethod = method;

    const btnUPI = document.getElementById("payMethodUPI");
    const btnCard = document.getElementById("payMethodCard");
    const btnBank = document.getElementById("payMethodBank");

    if (btnUPI) btnUPI.classList.toggle("active", method === "UPI");
    if (btnCard) btnCard.classList.toggle("active", method === "Card");
    if (btnBank) btnBank.classList.toggle("active", method === "NetBanking");

    const form = document.getElementById("paymentForm");
    if (!form) return;

    if (method === "UPI") {
        form.innerHTML = `
            <div style="background: #f8fafc; padding: 18px; border-radius: 12px; border: 1px solid #e2e8f0;">
                <label for="upiVpa">Enter UPI ID (Google Pay, PhonePe, Paytm, BHIM)</label>
                <input id="upiVpa" placeholder="username@oksbi / 9876543210@paytm" value="passenger@okaxis">
                <div style="display: flex; gap: 8px; margin-top: 4px;">
                    <span style="background: #dbeafe; color: #1e40af; font-size: 11px; padding: 3px 8px; border-radius: 4px; font-weight: 700;">GPay</span>
                    <span style="background: #ede9fe; color: #5b21b6; font-size: 11px; padding: 3px 8px; border-radius: 4px; font-weight: 700;">PhonePe</span>
                    <span style="background: #e0f2fe; color: #0369a1; font-size: 11px; padding: 3px 8px; border-radius: 4px; font-weight: 700;">Paytm</span>
                </div>
            </div>
        `;
    } else if (method === "Card") {
        form.innerHTML = `
            <div style="background: #f8fafc; padding: 18px; border-radius: 12px; border: 1px solid #e2e8f0;">
                <label for="cardNum">Credit / Debit Card Number</label>
                <input id="cardNum" placeholder="4532 •••• •••• 8892" maxlength="19" value="4532 8901 2345 8892">

                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                    <div>
                        <label for="cardExp">Expiry (MM/YY)</label>
                        <input id="cardExp" placeholder="08/28" maxlength="5" value="08/28">
                    </div>
                    <div>
                        <label for="cardCvv">CVV</label>
                        <input id="cardCvv" type="password" placeholder="•••" maxlength="4" value="789">
                    </div>
                </div>
            </div>
        `;
    } else {
        form.innerHTML = `
            <div style="background: #f8fafc; padding: 18px; border-radius: 12px; border: 1px solid #e2e8f0;">
                <label for="bankSelect">Select Bank for Net Banking</label>
                <select id="bankSelect">
                    <option>State Bank of India</option>
                    <option>HDFC Bank</option>
                    <option>ICICI Bank</option>
                    <option>Axis Bank</option>
                    <option>Kotak Mahindra Bank</option>
                    <option>Punjab National Bank</option>
                    <option>Canara Bank</option>
                </select>
            </div>
        `;
    }
}

// --------------------------------------------------------------------------
// 8. MAKE PAYMENT & TICKET GENERATION
// --------------------------------------------------------------------------

function makePayment() {
    const pnr = Math.floor(2000000000 + Math.random() * 7999999999).toString();
    const bookingId = "RG" + Math.floor(100000 + Math.random() * 900000);

    booking.pnr = pnr;
    booking.bookingId = bookingId;
    booking.status = "CONFIRMED";
    booking.bookedAt = new Date().toLocaleString();

    // If train wasn't picked, fallback
    if (!booking.train) {
        booking.train = trainDatabase[1]; // Karnataka SF
    }

    // Save to persistent storage
    bookings.push(JSON.parse(JSON.stringify(booking)));
    localStorage.setItem("railgoBookings", JSON.stringify(bookings));

    generateTicket();
    showPage("ticket");
}

function generateTicket() {
    const container = document.getElementById("ticketDetails");
    if (!container) return;

    // Generate passenger rows
    let paxTableRows = "";
    booking.passengers.forEach((p, idx) => {
        const seatAlloc = booking.allocatedSeats[idx] || `S4-${21 + idx}`;
        paxTableRows += `
            <tr>
                <td><strong>#${idx + 1}</strong> ${p.name}</td>
                <td>${p.age} / ${p.gender}</td>
                <td><span style="color: #16a34a; font-weight: 800;">CNF</span> / ${seatAlloc}</td>
                <td>${p.meal} Meal</td>
            </tr>
        `;
    });

    container.innerHTML = `
        <div class="ticket-row">
            <div>
                <small style="color: #64748b; font-weight: 600;">PNR NUMBER</small>
                <div style="font-family: monospace; font-size: 20px; font-weight: 800; color: #0b3d91;">${booking.pnr}</div>
            </div>
            <div style="text-align: right;">
                <small style="color: #64748b; font-weight: 600;">BOOKING REF / TRANSACTION ID</small>
                <div style="font-family: monospace; font-size: 16px; font-weight: 700;">#${booking.bookingId}</div>
            </div>
        </div>

        <div class="ticket-row">
            <div>
                <small style="color: #64748b; font-weight: 600;">TRAIN NAME & NUMBER</small>
                <strong style="display: block; font-size: 15px; color: #0b3d91;">${booking.train.number} - ${booking.train.name}</strong>
            </div>
            <div style="text-align: right;">
                <small style="color: #64748b; font-weight: 600;">CLASS & QUOTA</small>
                <strong style="display: block; font-size: 15px;">${booking.class} (${booking.quota})</strong>
            </div>
        </div>

        <div class="ticket-row">
            <div>
                <small style="color: #64748b; font-weight: 600;">FROM (DEPARTURE)</small>
                <div style="font-size: 16px; font-weight: 800;">${booking.source}</div>
                <small style="color: #0b63ce; font-weight: 700;">Time: ${booking.train.departure} | ${booking.date}</small>
            </div>
            <div style="text-align: right;">
                <small style="color: #64748b; font-weight: 600;">TO (ARRIVAL)</small>
                <div style="font-size: 16px; font-weight: 800;">${booking.destination}</div>
                <small style="color: #0b63ce; font-weight: 700;">Time: ${booking.train.arrival}</small>
            </div>
        </div>

        <!-- Passenger Details Table -->
        <div style="margin: 18px 0;">
            <small style="color: #64748b; font-weight: 700; text-transform: uppercase;">Passenger Roster & Berth Allocation</small>
            <table class="pax-status-table">
                <thead>
                    <tr>
                        <th>Passenger Name</th>
                        <th>Age / Sex</th>
                        <th>Status / Coach & Berth</th>
                        <th>Pantry Choice</th>
                    </tr>
                </thead>
                <tbody>
                    ${paxTableRows}
                </tbody>
            </table>
        </div>

        <!-- Coach Position Sequence Visualizer -->
        <div>
            <small style="color: #64748b; font-weight: 700; text-transform: uppercase;">Train Coach Sequence on Platform</small>
            <div class="coach-train-visual">
                <div class="coach-block">🚂 ENG</div>
                <div class="coach-block">GEN</div>
                <div class="coach-block">S1</div>
                <div class="coach-block">S2</div>
                <div class="coach-block">S3</div>
                <div class="coach-block user-coach">★ ${booking.coach} (Your Coach)</div>
                <div class="coach-block">S5</div>
                <div class="coach-block">B1</div>
                <div class="coach-block">B2</div>
                <div class="coach-block">A1</div>
                <div class="coach-block">SLR</div>
            </div>
        </div>

        <!-- 24x7 Emergency Helplines Strip on E-Ticket -->
        <div style="background: #fef2f2; border: 1px dashed #fca5a5; border-radius: 8px; padding: 10px 14px; margin-top: 14px; display: flex; justify-content: space-between; align-items: center; font-size: 12px; flex-wrap: wrap; gap: 8px;">
            <div>
                <strong style="color: #991b1b;">🚨 24x7 Passenger Safety & Helpline:</strong>
                <span style="color: #475569;"> Dial <strong>139</strong> (RailMadad) | <strong>182</strong> (RPF Security) | <strong>108</strong> (Medical)</span>
            </div>
            <button type="button" class="sos-header-btn" style="padding: 4px 10px; font-size: 11px;" onclick="openSosModal()">SOS Dispatch</button>
        </div>

        <div class="ticket-row" style="border-bottom: none; margin-top: 10px;">
            <div>
                <small style="color: #64748b; font-weight: 600;">PRIMARY CONTACT</small>
                <div>${booking.contact.mobile} • ${booking.contact.email}</div>
            </div>
            <div style="text-align: right;">
                <small style="color: #64748b; font-weight: 600;">TOTAL FARE PAID</small>
                <div style="font-size: 20px; font-weight: 800; color: #0b63ce;">₹${booking.finalPrice} <span style="font-size: 12px; color: #16a34a;">(Verified via ${booking.paymentMethod})</span></div>
            </div>
        </div>
    `;
}

// --------------------------------------------------------------------------
// 9. PNR STATUS ENQUIRY MODULE
// --------------------------------------------------------------------------

function checkPnrStatus() {
    const input = document.getElementById("pnrSearchInput");
    const container = document.getElementById("pnrResultContainer");
    if (!input || !container) return;

    const pnrQuery = input.value.trim();

    if (!pnrQuery || pnrQuery.length !== 10 || isNaN(pnrQuery)) {
        alert("Please enter a valid 10-digit PNR Number.");
        return;
    }

    // Check if matching locally booked ticket
    const match = bookings.find(b => b.pnr === pnrQuery);

    if (match) {
        renderPnrCard(match, container, true);
    } else {
        // Generate dynamic live simulated PNR result
        const mockPnr = {
            pnr: pnrQuery,
            train: { number: "12627", name: "Karnataka Superfast Express" },
            source: "Bengaluru City (SBC)",
            destination: "Belagavi (BGM)",
            date: new Date().toISOString().split("T")[0],
            class: "AC 3 Tier (3A)",
            quota: "GN",
            status: "CONFIRMED",
            coach: "B2",
            passengers: [
                { name: "Demo Passenger", age: 32, gender: "Male" }
            ],
            allocatedSeats: ["B2-34 (MB)"]
        };
        renderPnrCard(mockPnr, container, false);
    }
}

function renderPnrCard(data, container, isUserBooking) {
    container.innerHTML = `
        <div class="pnr-result-card">
            <div class="pnr-header">
                <div>
                    <span style="font-size: 12px; text-transform: uppercase; opacity: 0.85;">PNR Number</span>
                    <h3 style="font-family: monospace; font-size: 20px; margin: 0;">${data.pnr}</h3>
                </div>
                <div style="text-align: right;">
                    <span style="background: #10b981; color: white; padding: 4px 10px; border-radius: 20px; font-weight: 800; font-size: 12px;">
                        ● CHART PREPARED
                    </span>
                </div>
            </div>

            <div class="pnr-body">
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 15px; font-size: 14px;">
                    <div><strong>Train:</strong> #${data.train.number} - ${data.train.name}</div>
                    <div><strong>Date:</strong> ${data.date}</div>
                    <div><strong>Route:</strong> ${data.source} ➔ ${data.destination}</div>
                    <div><strong>Class / Quota:</strong> ${data.class} (${data.quota || 'GN'})</div>
                </div>

                <div style="background: #ecfdf5; border: 1px solid #a7f3d0; padding: 12px 16px; border-radius: 10px; margin-bottom: 15px;">
                    <div style="color: #065f46; font-weight: 700;">🎯 Confirmation Probability: 100% Guaranteed</div>
                    <small style="color: #047857;">All berths are firmly allocated in Coach ${data.coach || 'S4'}.</small>
                </div>

                <table class="pax-status-table">
                    <thead>
                        <tr>
                            <th>Passenger</th>
                            <th>Booking Status</th>
                            <th>Current Status</th>
                            <th>Coach & Berth</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${data.passengers.map((p, idx) => `
                            <tr>
                                <td>${p.name}</td>
                                <td><span style="color: #d97706; font-weight: 700;">RAC 4</span></td>
                                <td><span style="color: #16a34a; font-weight: 800;">CNF (Confirmed)</span></td>
                                <td><strong>${data.allocatedSeats[idx] || 'S4-21'}</strong></td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

// --------------------------------------------------------------------------
// 10. BOOKING HISTORY & CANCELLATIONS
// --------------------------------------------------------------------------

function displayHistory() {
    const container = document.getElementById("bookingHistory");
    if (!container) return;

    bookings = JSON.parse(localStorage.getItem("railgoBookings")) || [];

    if (bookings.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; color: #64748b;">
                <div style="font-size: 45px; margin-bottom: 10px;">🎫</div>
                <h3 style="color: #0b3d91;">No Active or Past Bookings</h3>
                <p style="margin-top: 6px;">Start exploring routes and book your train journey now.</p>
                <button class="primary" style="margin-top: 15px;" onclick="showPage('home')">Search Trains</button>
            </div>
        `;
        return;
    }

    container.innerHTML = "";

    bookings.forEach((b, index) => {
        const isCancelled = b.status === "CANCELLED";
        const statusBadge = isCancelled 
            ? `<span style="background: #fee2e2; color: #dc2626; padding: 4px 10px; border-radius: 6px; font-weight: 800; font-size: 12px;">❌ CANCELLED</span>`
            : `<span style="background: #dcfce7; color: #16a34a; padding: 4px 10px; border-radius: 6px; font-weight: 800; font-size: 12px;">🟢 CONFIRMED</span>`;

        container.innerHTML += `
            <div class="train-card" style="margin-bottom: 15px; background: ${isCancelled ? '#fff5f5' : 'white'};">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                    <div>
                        <h3 style="color: #0b3d91; font-size: 18px; margin: 0;">🚆 ${b.train ? b.train.name : 'Express'} (#${b.train ? b.train.number : '12627'})</h3>
                        <small style="color: #64748b;">Booked on: ${b.bookedAt || 'Recent'}</small>
                    </div>
                    ${statusBadge}
                </div>

                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; margin-bottom: 15px; font-size: 14px;">
                    <div><strong>Route:</strong> ${b.source} ➜ ${b.destination}</div>
                    <div><strong>Date:</strong> ${b.date}</div>
                    <div><strong>PNR:</strong> <span style="font-family: monospace; font-weight: 700;">${b.pnr}</span></div>
                    <div><strong>Class:</strong> ${b.class}</div>
                    <div><strong>Passengers:</strong> ${b.passengers ? b.passengers.length : 1} Pax</div>
                    <div><strong>Berths:</strong> ${b.allocatedSeats ? b.allocatedSeats.join(', ') : 'S4-21'}</div>
                    <div><strong>Total Fare:</strong> ₹${b.finalPrice || 850}</div>
                </div>

                <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                    <button class="primary" style="padding: 8px 16px; font-size: 13px;" onclick="viewTicket(${index})">
                        📄 View Official E-Ticket
                    </button>
                    ${!isCancelled ? `<button class="cancel-btn" onclick="cancelTicket(${index})">Cancel Ticket</button>` : ''}
                </div>
            </div>
        `;
    });
}

function viewTicket(index) {
    booking = bookings[index];
    generateTicket();
    showPage("ticket");
}

function displayCancellation() {
    const container = document.getElementById("cancelList");
    if (!container) return;

    bookings = JSON.parse(localStorage.getItem("railgoBookings")) || [];
    const activeBookings = bookings.filter(b => b.status !== "CANCELLED");

    if (activeBookings.length === 0) {
        container.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; color: #64748b;">
                <div style="font-size: 45px; margin-bottom: 10px;">✅</div>
                <h3 style="color: #0b3d91;">No Active Tickets to Cancel</h3>
                <p style="margin-top: 6px;">All your tickets are either already cancelled or you have no bookings.</p>
                <button class="secondary" style="margin-top: 15px;" onclick="showPage('home')">Back to Home</button>
            </div>
        `;
        return;
    }

    container.innerHTML = "";

    bookings.forEach((b, index) => {
        if (b.status !== "CANCELLED") {
            container.innerHTML += `
                <div class="train-card" style="margin-bottom: 15px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                        <h3 style="color: #0b3d91; font-size: 18px; margin: 0;">🚆 ${b.train ? b.train.name : 'Express'}</h3>
                        <strong style="color: #0b63ce; font-size: 18px;">Refund: ₹${b.finalPrice || 850}</strong>
                    </div>

                    <p style="font-size: 14px;"><strong>PNR:</strong> ${b.pnr} | <strong>Berths:</strong> ${b.allocatedSeats ? b.allocatedSeats.join(', ') : 'S4-21'}</p>
                    <p style="color: #64748b; font-size: 14px; margin: 6px 0 14px;"><strong>Journey:</strong> ${b.source} ➔ ${b.destination} on ${b.date}</p>

                    <button class="cancel-btn" onclick="cancelTicket(${index})">
                        ❌ Confirm Instant Cancellation
                    </button>
                </div>
            `;
        }
    });
}

function cancelTicket(index) {
    if (!confirm("Are you sure you want to cancel this reservation? 100% full refund will be processed back to your original payment mode.")) {
        return;
    }

    bookings[index].status = "CANCELLED";
    bookings[index].refundNote = "Refund of ₹" + (bookings[index].finalPrice || 850) + " initiated successfully.";

    localStorage.setItem("railgoBookings", JSON.stringify(bookings));

    alert("Ticket cancelled successfully! Refund has been initiated.");
    displayCancellation();
    displayHistory();
}

// --------------------------------------------------------------------------
// 11. ADVANCED SATELLITE GPS TELEMETRY & COCKPIT ENGINE
// --------------------------------------------------------------------------

const trainTelemetryData = {
    "12627": {
        number: "12627",
        name: "Karnataka Superfast Express",
        loco: "WAP-7 #30485 (Electric 6000 HP)",
        pilot: "Chief Loco Pilot S. Kumar • Shed: KJM",
        origin: "Bengaluru City (06:30 AM)",
        destination: "Belagavi (03:45 PM)",
        totalDistance: 359,
        maxSpeed: 130,
        weather: "26°C ⛅ Partly Cloudy • Wind: 12 km/h",
        stations: [
            { code: "SBC", name: "Bengaluru City (SBC)", schArr: "06:30 AM", actArr: "06:30 AM", pf: "4", halt: "Origin", dist: 0, status: "Passed", top: 70 },
            { code: "TK", name: "Tumakuru (TK)", schArr: "07:45 AM", actArr: "07:45 AM", pf: "2", halt: "2 min", dist: 95, status: "Current", top: 145 },
            { code: "DVG", name: "Davangere (DVG)", schArr: "10:15 AM", actArr: "10:18 AM", pf: "1", halt: "3 min", dist: 210, status: "Upcoming", top: 220 },
            { code: "UBL", name: "Hubballi Jnc (UBL)", schArr: "12:30 PM", actArr: "12:30 PM", pf: "3", halt: "10 min", dist: 280, status: "Upcoming", top: 295 },
            { code: "DWR", name: "Dharwad (DWR)", schArr: "01:10 PM", actArr: "01:10 PM", pf: "2", halt: "2 min", dist: 325, status: "Upcoming", top: 370 },
            { code: "BGM", name: "Belagavi (BGM)", schArr: "03:45 PM", actArr: "03:45 PM", pf: "1", halt: "Terminus", dist: 359, status: "Upcoming", top: 445 }
        ]
    },
    "20608": {
        number: "20608",
        name: "Vande Bharat Superfast Express",
        loco: "Trainset 18 (Distributed Power 12,000 HP)",
        pilot: "Commander V. Rajan • Shed: MAS",
        origin: "Bengaluru City (05:45 AM)",
        destination: "Chennai Central (01:15 PM)",
        totalDistance: 362,
        maxSpeed: 160,
        weather: "29°C ☀️ Sunny • Wind: 16 km/h",
        stations: [
            { code: "SBC", name: "Bengaluru City (SBC)", schArr: "05:45 AM", actArr: "05:45 AM", pf: "1", halt: "Origin", dist: 0, status: "Passed", top: 70 },
            { code: "KJM", name: "Krishnarajapuram (KJM)", schArr: "06:05 AM", actArr: "06:05 AM", pf: "2", halt: "2 min", dist: 14, status: "Current", top: 145 },
            { code: "BWT", name: "Bangarapet (BWT)", schArr: "06:50 AM", actArr: "06:50 AM", pf: "4", halt: "2 min", dist: 70, status: "Upcoming", top: 220 },
            { code: "JTJ", name: "Jolarpettai Jnc (JTJ)", schArr: "07:55 AM", actArr: "07:55 AM", pf: "3", halt: "3 min", dist: 145, status: "Upcoming", top: 295 },
            { code: "KPD", name: "Katpadi Junction (KPD)", schArr: "09:10 AM", actArr: "09:12 AM", pf: "2", halt: "5 min", dist: 225, status: "Upcoming", top: 370 },
            { code: "MAS", name: "Chennai Central (MAS)", schArr: "01:15 PM", actArr: "01:15 PM", pf: "2A", halt: "Terminus", dist: 362, status: "Upcoming", top: 445 }
        ]
    },
    "22692": {
        number: "22692",
        name: "Bengaluru - Delhi Rajdhani Express",
        loco: "Twin WAP-7 #30512 + #30513 (12000 HP)",
        pilot: "Sr. Loco Pilot M. Joshi • Shed: GZB",
        origin: "Bengaluru (08:00 PM)",
        destination: "New Delhi (05:30 AM +2)",
        totalDistance: 2365,
        maxSpeed: 140,
        weather: "24°C 🌙 Clear Night • Wind: 8 km/h",
        stations: [
            { code: "SBC", name: "Bengaluru City (SBC)", schArr: "08:00 PM", actArr: "08:00 PM", pf: "8", halt: "Origin", dist: 0, status: "Passed", top: 70 },
            { code: "DMM", name: "Dharmavaram (DMM)", schArr: "10:50 PM", actArr: "10:50 PM", pf: "1", halt: "2 min", dist: 180, status: "Current", top: 145 },
            { code: "ATP", name: "Anantapur (ATP)", schArr: "11:25 PM", actArr: "11:28 PM", pf: "2", halt: "2 min", dist: 215, status: "Upcoming", top: 220 },
            { code: "GTL", name: "Guntakal Jnc (GTL)", schArr: "01:10 AM", actArr: "01:10 AM", pf: "3", halt: "5 min", dist: 290, status: "Upcoming", top: 295 },
            { code: "SC", name: "Secunderabad (SC)", schArr: "05:55 AM", actArr: "05:55 AM", pf: "1", halt: "15 min", dist: 630, status: "Upcoming", top: 370 },
            { code: "NDLS", name: "New Delhi (NDLS)", schArr: "05:30 AM", actArr: "05:30 AM", pf: "16", halt: "Terminus", dist: 2365, status: "Upcoming", top: 445 }
        ]
    },
    "16589": {
        number: "16589",
        name: "Rani Chennamma Express",
        loco: "WAP-4 #22510 (Electric 5000 HP)",
        pilot: "Loco Pilot P. Kulkarni • Shed: UBL",
        origin: "Bengaluru City (09:15 PM)",
        destination: "Belagavi (06:30 AM)",
        totalDistance: 359,
        maxSpeed: 110,
        weather: "22°C 🌌 Calm • Wind: 6 km/h",
        stations: [
            { code: "SBC", name: "Bengaluru City (SBC)", schArr: "09:15 PM", actArr: "09:15 PM", pf: "6", halt: "Origin", dist: 0, status: "Passed", top: 70 },
            { code: "TK", name: "Tumakuru (TK)", schArr: "10:30 PM", actArr: "10:30 PM", pf: "2", halt: "2 min", dist: 95, status: "Current", top: 145 },
            { code: "ASK", name: "Arsikere Jnc (ASK)", schArr: "11:55 PM", actArr: "11:58 PM", pf: "1", halt: "5 min", dist: 165, status: "Upcoming", top: 220 },
            { code: "DVG", name: "Davangere (DVG)", schArr: "02:10 AM", actArr: "02:10 AM", pf: "1", halt: "3 min", dist: 210, status: "Upcoming", top: 295 },
            { code: "UBL", name: "Hubballi Jnc (UBL)", schArr: "04:30 AM", actArr: "04:30 AM", pf: "2", halt: "10 min", dist: 280, status: "Upcoming", top: 370 },
            { code: "BGM", name: "Belagavi (BGM)", schArr: "06:30 AM", actArr: "06:30 AM", pf: "1", halt: "Terminus", dist: 359, status: "Upcoming", top: 445 }
        ]
    }
};

let activeTrackedTrainId = "12627";
let activeWaypointIndex = 1; // Current station is second stop
let countdownSeconds = 868; // 14 mins 28s
let liveSpeed = 108;
let wakeupAlarmActive = false;

function switchTrackedTrain(trainNum, element) {
    if (!trainTelemetryData[trainNum]) return;
    activeTrackedTrainId = trainNum;
    activeWaypointIndex = 1;
    countdownSeconds = 868;

    document.querySelectorAll(".train-switch-pill").forEach(pill => pill.classList.remove("active"));
    if (element) element.classList.add("active");

    const t = trainTelemetryData[trainNum];

    const titleEl = document.getElementById("hudTrainTitle");
    const locoEl = document.getElementById("hudLoco");
    const weatherEl = document.getElementById("hudWeather");
    const originEl = document.getElementById("hudOrigin");
    const destEl = document.getElementById("hudDestination");

    if (titleEl) titleEl.innerText = `#${t.number} ${t.name}`;
    if (locoEl) {
        locoEl.innerText = t.loco;
        const sub = locoEl.nextElementSibling;
        if (sub) sub.innerText = t.pilot;
    }
    if (weatherEl) weatherEl.innerText = t.weather;
    if (originEl) originEl.innerText = `Origin: ${t.origin}`;
    if (destEl) destEl.innerText = `Destination: ${t.destination}`;

    // Update map station nodes
    t.stations.forEach((stn, idx) => {
        const node = document.getElementById(`stnNode${idx + 1}`);
        if (node) {
            node.setAttribute("data-name", `${stn.name} • Arr: ${stn.schArr} (PF #${stn.pf})`);
        }
    });

    renderStationTimetable();
    updateLiveTelemetry();
}

function renderStationTimetable() {
    const tbody = document.getElementById("stationTimetableBody");
    if (!tbody) return;

    const t = trainTelemetryData[activeTrackedTrainId];
    if (!t) return;

    tbody.innerHTML = "";

    t.stations.forEach((stn, idx) => {
        let statusBadge = "";
        let rowBg = "transparent";

        if (idx < activeWaypointIndex) {
            statusBadge = `<span class="stn-status-badge stn-passed">Passed 🟢</span>`;
        } else if (idx === activeWaypointIndex) {
            statusBadge = `<span class="stn-status-badge stn-current">Approaching 🚆</span>`;
            rowBg = "#eff6ff";
        } else {
            statusBadge = `<span class="stn-status-badge stn-upcoming">Upcoming ⏱️</span>`;
        }

        tbody.innerHTML += `
            <tr style="background: ${rowBg};">
                <td>
                    <strong>${stn.name}</strong>
                    <div style="font-size: 11px; color: #64748b;">Halt: ${stn.halt} • ${stn.dist} km</div>
                </td>
                <td>
                    <strong>${stn.actArr}</strong>
                    <div style="font-size: 11px; color: #64748b;">Sch: ${stn.schArr}</div>
                </td>
                <td>
                    <span style="background: #e0f2fe; color: #0369a1; font-weight: 700; padding: 2px 7px; border-radius: 4px; font-size: 11.5px;">PF #${stn.pf}</span>
                </td>
                <td>${statusBadge}</td>
            </tr>
        `;
    });
}

function updateLiveTelemetry() {
    const t = trainTelemetryData[activeTrackedTrainId];
    if (!t) return;

    // Fluctuate speed realistically
    liveSpeed += (Math.random() > 0.5 ? 1 : -1) * Math.floor(Math.random() * 3);
    if (liveSpeed > t.maxSpeed) liveSpeed = t.maxSpeed;
    if (liveSpeed < 92) liveSpeed = 98;

    const spdEl = document.getElementById("hudSpeed");
    if (spdEl) spdEl.innerHTML = `${liveSpeed} <span style="font-size: 16px; font-weight: 600;">km/h</span>`;

    // Update Next Station HUD info
    const curStn = t.stations[activeWaypointIndex];
    const nextStnEl = document.getElementById("hudNextStnName");
    if (nextStnEl && curStn) {
        nextStnEl.innerText = `Approaching ${curStn.name} (PF #${curStn.pf})`;
    }

    // Update Progress Bar
    const progressPct = Math.round((curStn.dist / t.totalDistance) * 100);
    const fillEl = document.getElementById("hudProgressBar");
    const txtEl = document.getElementById("hudProgressText");

    if (fillEl) fillEl.style.width = `${Math.max(15, progressPct)}%`;
    if (txtEl) txtEl.innerText = `${curStn.dist} km / ${t.totalDistance} km (${progressPct}% Traveled)`;

    // Update Map Marker position
    const markerEl = document.getElementById("trainMarker");
    if (markerEl && curStn) {
        markerEl.style.top = `${curStn.top}px`;
    }

    // Update Map Station Node highlighted states
    t.stations.forEach((stn, idx) => {
        const node = document.getElementById(`stnNode${idx + 1}`);
        if (node) {
            node.classList.toggle("passed", idx <= activeWaypointIndex);
        }
    });

    renderStationTimetable();
}

// Digital Countdown Clock Ticker (Runs every 1s)
setInterval(() => {
    if (countdownSeconds > 0) {
        countdownSeconds--;
    } else {
        countdownSeconds = 840; // loop back 14 mins
        const t = trainTelemetryData[activeTrackedTrainId];
        activeWaypointIndex = (activeWaypointIndex + 1) % t.stations.length;
        if (activeWaypointIndex === 0) activeWaypointIndex = 1;
        updateLiveTelemetry();
    }

    const mins = String(Math.floor(countdownSeconds / 60)).padStart(2, '0');
    const secs = String(countdownSeconds % 60).padStart(2, '0');

    const clockEl = document.getElementById("hudCountdown");
    if (clockEl) {
        clockEl.innerText = `00:${mins}:${secs}`;
    }
}, 1000);

// Periodic Telemetry Position & Speed Update (Runs every 4s)
setInterval(updateLiveTelemetry, 4000);

// Voice Platform Announcement Simulation
function playVoiceAnnouncement() {
    const t = trainTelemetryData[activeTrackedTrainId];
    const curStn = t.stations[activeWaypointIndex];
    const stnName = curStn ? curStn.name.split('(')[0] : "Tumakuru";
    const pfNum = curStn ? curStn.pf : "2";

    const speechText = `Attention please. Train number ${t.number.split('').join(' ')}, ${t.name}, from ${t.origin.split('(')[0]} to ${t.destination.split('(')[0]}, is arriving shortly on Platform Number ${pfNum}. Passengers are requested to check their coach positions. Have a safe journey.`;

    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(speechText);
        utterance.rate = 0.92;
        utterance.pitch = 1.05;
        utterance.lang = 'en-IN';
        window.speechSynthesis.speak(utterance);
    } else {
        alert(`📢 [Platform Announcement]\n\n${speechText}`);
    }
}

function toggleWakeupAlarm() {
    wakeupAlarmActive = !wakeupAlarmActive;
    if (wakeupAlarmActive) {
        alert("🔔 Destination Wake-Up Alert is now ACTIVE!\n\nRailGo will alert you 15 minutes before your destination arrival with acoustic chimes.");
    } else {
        alert("🔕 Destination Wake-Up Alert has been turned OFF.");
    }
}

// --------------------------------------------------------------------------
// 12. ADVANCED ON-BOARD IRCTC E-CATERING ENGINE
// --------------------------------------------------------------------------

const foodMenu = [
    {
        id: "m1",
        name: "Royal Deluxe Veg Thali",
        category: "THALI",
        diet: "VEG",
        price: 180,
        rating: 4.9,
        reviews: "1.8k",
        time: "20 mins",
        emoji: "🍱",
        description: "Paneer Butter Masala, Dal Makhani, Jeera Rice, 3 Butter Rotis, Gulab Jamun, Salad & Papad"
    },
    {
        id: "m2",
        name: "Hyderabadi Dum Chicken Biryani",
        category: "BIRYANI",
        diet: "NONVEG",
        price: 240,
        rating: 4.8,
        reviews: "3.2k",
        time: "25 mins",
        emoji: "🍗",
        description: "Aromatic aged Basmati rice layered with 2 tender chicken pieces, Boiled Egg, Mirchi Salan & Raita"
    },
    {
        id: "m3",
        name: "Maharaja Non-Veg Thali",
        category: "THALI",
        diet: "NONVEG",
        price: 280,
        rating: 4.9,
        reviews: "950",
        time: "25 mins",
        emoji: "🥘",
        description: "Mughlai Butter Chicken, Spiced Mutton Rogan, Steamed Rice, 3 Laccha Parathas, Boondi Raita & Sweet"
    },
    {
        id: "m4",
        name: "Mysore Special Masala Dosa",
        category: "BREAKFAST",
        diet: "VEG",
        price: 95,
        rating: 4.7,
        reviews: "2.1k",
        time: "15 mins",
        emoji: "🥞",
        description: "Crispy red garlic butter dosa stuffed with spiced potato palya, hot sambar & fresh coconut chutney"
    },
    {
        id: "m5",
        name: "Steamed Idli Vada Sambar Combo",
        category: "BREAKFAST",
        diet: "VEG",
        price: 75,
        rating: 4.8,
        reviews: "1.4k",
        time: "10 mins",
        emoji: "🥟",
        description: "2 soft melt-in-mouth idlis & 1 crunchy medu vada served with drumstick sambar & tomato chutney"
    },
    {
        id: "m6",
        name: "Smoked Paneer Tikka Biryani",
        category: "BIRYANI",
        diet: "VEG",
        price: 210,
        rating: 4.7,
        reviews: "1.1k",
        time: "20 mins",
        emoji: "🍛",
        description: "Charcoal tandoori marinated cottage cheese cubes cooked in aromatic saffron basmati & mint raita"
    },
    {
        id: "m7",
        name: "Tandoori Grilled Paneer Sandwich",
        category: "SNACKS",
        diet: "VEG",
        price: 120,
        rating: 4.6,
        reviews: "820",
        time: "15 mins",
        emoji: "🥪",
        description: "Triple-decker artisan toasted bread stuffed with spicy tandoori paneer, bell peppers & mint mayonnaise"
    },
    {
        id: "m8",
        name: "Aloo Tikki Burger & Crispy Fries",
        category: "SNACKS",
        diet: "VEG",
        price: 110,
        rating: 4.5,
        reviews: "640",
        time: "15 mins",
        emoji: "🍔",
        description: "Golden spiced potato patty burger with cheddar cheese slice, peri-peri seasoning and hot fries"
    },
    {
        id: "m9",
        name: "Kulhad Ginger Cardamom Chai (Flask)",
        category: "DRINKS",
        diet: "VEG",
        price: 70,
        rating: 4.9,
        reviews: "4.5k",
        time: "10 mins",
        emoji: "☕",
        description: "Insulated 4-cup thermal flask of hot clay-pot brewed ginger cardamom tea served with butter cookies"
    },
    {
        id: "m10",
        name: "Traditional South Indian Filter Coffee",
        category: "DRINKS",
        diet: "VEG",
        price: 45,
        rating: 4.9,
        reviews: "2.8k",
        time: "10 mins",
        emoji: "☕",
        description: "Authentic chicory roasted milk filter coffee brewed fresh in travel-safe thermal tumbler"
    },
    {
        id: "m11",
        name: "Fresh Alphonso Mango Lassi (400ml)",
        category: "DRINKS",
        diet: "VEG",
        price: 65,
        rating: 4.8,
        reviews: "1.7k",
        time: "5 mins",
        emoji: "🥤",
        description: "Thick sweet dahi blended with fresh Alphonso mango pulp and topped with chopped almonds"
    },
    {
        id: "m12",
        name: "Hot Punjabi Samosas (2 Pcs) & Chutney",
        category: "SNACKS",
        diet: "VEG",
        price: 50,
        rating: 4.7,
        reviews: "3.9k",
        time: "10 mins",
        emoji: "🧆",
        description: "2 large crispy golden crusts loaded with spiced potato & green peas, served with sweet tamarind dip"
    },
    {
        id: "m13",
        name: "Pure Jain Sattvik Thali (No Onion/Garlic)",
        category: "THALI",
        diet: "JAIN",
        price: 175,
        rating: 4.9,
        reviews: "750",
        time: "20 mins",
        emoji: "🌿",
        description: "Pure Jain certified: Shahi Paneer, Yellow Dal Tadka, Jeera Rice, 3 Phulkas, Fresh Curd, Sweet & Salad"
    },
    {
        id: "m14",
        name: "Hot Gulab Jamun (2 Pcs) with Rabdi",
        category: "DESSERT",
        diet: "VEG",
        price: 70,
        rating: 4.9,
        reviews: "2.4k",
        time: "5 mins",
        emoji: "🍨",
        description: "Warm melt-in-mouth khoya dumplings soaked in saffron rose sugar syrup and topped with chilled rabdi"
    }
];

let selectedFoodCategory = "ALL";
let selectedDietFilter = "ALL";
let foodSearchTerm = "";
let foodDiscount = 0;
let foodPaymentMethod = "UPI";
let activeFoodTrackerTimer = null;

function renderFoodMenu() {
    const grid = document.getElementById("foodMenuGrid");
    if (!grid) return;

    // Sync active booking info if present
    if (booking.train) {
        const trnInput = document.getElementById("foodTrainName");
        const seatInput = document.getElementById("foodSeatInfo");
        const paxInput = document.getElementById("foodPassengerName");
        if (trnInput) trnInput.value = `#${booking.train.number} ${booking.train.name}`;
        if (seatInput && booking.allocatedSeats && booking.allocatedSeats.length > 0) seatInput.value = booking.allocatedSeats.join(", ");
        if (paxInput && booking.passengers && booking.passengers.length > 0) paxInput.value = booking.passengers[0].name;
    }

    grid.innerHTML = "";

    const filtered = foodMenu.filter(item => {
        const matchesCat = (selectedFoodCategory === "ALL") || (item.category === selectedFoodCategory);
        const matchesDiet = (selectedDietFilter === "ALL") || (item.diet === selectedDietFilter);
        const matchesQuery = !foodSearchTerm || item.name.toLowerCase().includes(foodSearchTerm.toLowerCase()) || item.description.toLowerCase().includes(foodSearchTerm.toLowerCase());
        return matchesCat && matchesDiet && matchesQuery;
    });

    if (filtered.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 40px 20px; color: #64748b;">
                <div style="font-size: 40px; margin-bottom: 8px;">🍽️</div>
                <h3>No Dishes Found</h3>
                <p>Try clearing filters or searching for something else like Thali, Biryani, Chai, Dosa.</p>
            </div>
        `;
        return;
    }

    filtered.forEach(item => {
        const inCartItem = foodCart.find(c => c.id === item.id);
        const qty = inCartItem ? inCartItem.quantity : 0;

        const card = document.createElement("div");
        card.className = "food-card";

        const dietClass = item.diet === "NONVEG" ? "non-veg" : (item.diet === "JAIN" ? "jain" : "veg");
        const dietTitle = item.diet === "NONVEG" ? "Non-Vegetarian" : (item.diet === "JAIN" ? "Jain Certified" : "100% Pure Veg");

        card.innerHTML = `
            <div>
                <div class="food-image">
                    <span class="diet-dot ${dietClass}" title="${dietTitle}"></span>
                    <span>${item.emoji}</span>
                    <span class="rating-badge">⭐ ${item.rating} (${item.reviews})</span>
                </div>

                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 6px;">
                    <h3 style="font-size: 16px; color: #0f172a; margin: 0; font-weight: 700;">${item.name}</h3>
                </div>

                <p style="color: #64748b; font-size: 12.5px; line-height: 1.45; margin-bottom: 15px; min-height: 38px;">
                    ${item.description}
                </p>
            </div>

            <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px dashed #e2e8f0; padding-top: 12px; margin-top: auto;">
                <div>
                    <span style="font-size: 11px; color: #64748b; display: block;">⏱️ ${item.time}</span>
                    <strong style="font-size: 19px; color: #0b63ce;">₹${item.price}</strong>
                </div>

                <div id="foodBtnContainer_${item.id}">
                    ${qty > 0 ? `
                        <div class="qty-control">
                            <button class="qty-btn" onclick="changeFoodQty('${item.id}', -1)">-</button>
                            <span class="qty-count">${qty}</span>
                            <button class="qty-btn" onclick="changeFoodQty('${item.id}', 1)">+</button>
                        </div>
                    ` : `
                        <button class="primary" style="padding: 8px 16px; font-size: 13px;" onclick="addFoodItem('${item.id}')">
                            + Add
                        </button>
                    `}
                </div>
            </div>
        `;

        grid.appendChild(card);
    });
}

function setFoodCategory(cat, element) {
    selectedFoodCategory = cat;
    document.querySelectorAll(".food-cat-btn").forEach(btn => btn.classList.remove("active"));
    if (element) element.classList.add("active");
    renderFoodMenu();
}

function setDietFilter(diet, element) {
    selectedDietFilter = diet;
    document.querySelectorAll(".diet-badge-btn").forEach(btn => {
        btn.classList.remove("active-all", "active-veg", "active-nonveg");
    });

    if (element) {
        if (diet === "ALL") element.classList.add("active-all");
        else if (diet === "VEG" || diet === "JAIN") element.classList.add("active-veg");
        else if (diet === "NONVEG") element.classList.add("active-nonveg");
    }

    renderFoodMenu();
}

function filterFoodMenu() {
    const searchInput = document.getElementById("foodSearchInput");
    if (searchInput) {
        foodSearchTerm = searchInput.value.trim();
        renderFoodMenu();
    }
}

function addFoodItem(id) {
    const dish = foodMenu.find(m => m.id === id);
    if (!dish) return;

    const existing = foodCart.find(item => item.id === id);
    if (existing) {
        existing.quantity++;
    } else {
        foodCart.push({
            id: dish.id,
            name: dish.name,
            price: dish.price,
            quantity: 1,
            emoji: dish.emoji
        });
    }

    updateFoodCartUI();
    renderFoodMenu();
}

function changeFoodQty(id, delta) {
    const existing = foodCart.find(item => item.id === id);
    if (!existing) return;

    existing.quantity += delta;

    if (existing.quantity <= 0) {
        foodCart = foodCart.filter(item => item.id !== id);
    }

    updateFoodCartUI();
    renderFoodMenu();
}

function removeFoodItem(id) {
    foodCart = foodCart.filter(item => item.id !== id);
    updateFoodCartUI();
    renderFoodMenu();
}

function updateFoodCartUI() {
    const container = document.getElementById("cartItems");
    const subtotalEl = document.getElementById("foodSubtotal");
    const gstEl = document.getElementById("foodGst");
    const totalEl = document.getElementById("cartTotal");
    const discRow = document.getElementById("foodDiscountRow");
    const discAmtEl = document.getElementById("foodDiscountAmount");

    if (!container || !totalEl) return;

    if (foodCart.length === 0) {
        container.innerHTML = `<p style="color: #64748b;">Your meal tray is empty. Add delicious items from the menu above!</p>`;
        if (subtotalEl) subtotalEl.innerText = "₹0";
        if (gstEl) gstEl.innerText = "₹0";
        totalEl.innerText = "₹0";
        if (discRow) discRow.style.display = "none";
        return;
    }

    container.innerHTML = "";
    let subtotal = 0;

    foodCart.forEach(item => {
        const itemTotal = item.price * item.quantity;
        subtotal += itemTotal;

        container.innerHTML += `
            <div style="padding: 10px 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center;">
                <div style="display: flex; align-items: center; gap: 10px;">
                    <span style="font-size: 22px;">${item.emoji}</span>
                    <div>
                        <strong style="font-size: 13.5px; color: #0f172a;">${item.name}</strong>
                        <div style="color: #64748b; font-size: 12px;">₹${item.price} × ${item.quantity} = <strong>₹${itemTotal}</strong></div>
                    </div>
                </div>

                <div class="qty-control">
                    <button class="qty-btn" onclick="changeFoodQty('${item.id}', -1)">-</button>
                    <span class="qty-count">${item.quantity}</span>
                    <button class="qty-btn" onclick="changeFoodQty('${item.id}', 1)">+</button>
                </div>
            </div>
        `;
    });

    const gst = Math.round(subtotal * 0.05);
    const finalTotal = Math.max(0, subtotal + gst - foodDiscount);

    if (subtotalEl) subtotalEl.innerText = `₹${subtotal}`;
    if (gstEl) gstEl.innerText = `₹${gst}`;
    if (totalEl) totalEl.innerText = `₹${finalTotal}`;

    if (foodDiscount > 0 && discRow && discAmtEl) {
        discRow.style.display = "flex";
        discAmtEl.innerText = `-₹${foodDiscount}`;
    } else if (discRow) {
        discRow.style.display = "none";
    }
}

function applyFoodCoupon() {
    const input = document.getElementById("foodCouponInput");
    const msg = document.getElementById("foodCouponMessage");
    if (!input || !msg) return;

    const code = input.value.trim().toUpperCase();

    let subtotal = 0;
    foodCart.forEach(item => subtotal += (item.price * item.quantity));

    if (code === "HUNGRY50") {
        if (subtotal < 200) {
            msg.innerHTML = `<span style="color: #d97706; font-weight: 700;">⚠️ Add items worth ₹${200 - subtotal} more to apply HUNGRY50.</span>`;
            return;
        }
        foodDiscount = 50;
        msg.innerHTML = `<span style="color: #16a34a; font-weight: 700;">✓ Flat ₹50 Meal Discount Applied!</span>`;
    } else if (code === "FOOD10") {
        foodDiscount = Math.round(subtotal * 0.10);
        msg.innerHTML = `<span style="color: #16a34a; font-weight: 700;">✓ 10% IRCTC e-Catering Discount Applied!</span>`;
    } else if (code === "FREECHAI") {
        foodDiscount = 45;
        msg.innerHTML = `<span style="color: #16a34a; font-weight: 700;">✓ ₹45 Complimentary Hot Chai Credit Applied!</span>`;
    } else {
        foodDiscount = 0;
        msg.innerHTML = `<span style="color: #dc2626; font-weight: 700;">✗ Invalid meal coupon code.</span>`;
    }

    updateFoodCartUI();
}

function setFoodPayMethod(method, element) {
    foodPaymentMethod = method;
    document.querySelectorAll(".pay-btn").forEach(btn => {
        if (btn.id.startsWith("foodPay")) btn.classList.remove("active");
    });
    if (element) element.classList.add("active");
}

function foodPayment() {
    if (foodCart.length === 0) {
        alert("Please add meals to your tray before placing order.");
        return;
    }

    const trn = document.getElementById("foodTrainName")?.value || "#12627 Karnataka SF Express";
    const stn = document.getElementById("foodDeliveryStation")?.value || "Tumakuru Jnc (Arr: 07:45 AM)";
    const seat = document.getElementById("foodSeatInfo")?.value || "Coach S4, Berth 21";
    const pax = document.getElementById("foodPassengerName")?.value || "Rahul Sharma";
    const note = document.getElementById("foodCookingNote")?.value || "Standard Prep";

    const orderId = "IRCTC-FD-" + Math.floor(100000 + Math.random() * 900000);
    const totalAmount = document.getElementById("cartTotal")?.innerText || "₹180";

    const statusEl = document.getElementById("foodStatus");
    if (!statusEl) return;

    // Render interactive 4-step live order tracking widget
    statusEl.innerHTML = `
        <div class="food-tracker-box">
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 15px;">
                <div>
                    <h3 style="color: #065f46; font-size: 18px; margin: 0;">✅ Order Confirmed with Station Kitchen!</h3>
                    <small style="color: #64748b;">Order Reference ID: <strong style="color: #0b3d91;">#${orderId}</strong> • Amount: <strong>${totalAmount}</strong> (${foodPaymentMethod})</small>
                </div>
                <span style="background: #10b981; color: white; padding: 4px 10px; border-radius: 6px; font-weight: 800; font-size: 12px;">
                    ● KITCHEN ACTIVE
                </span>
            </div>

            <!-- Delivery Summary -->
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; background: white; padding: 14px; border-radius: 10px; border: 1px solid #cbd5e1; font-size: 13px; margin-bottom: 20px;">
                <div><strong>🚆 Train:</strong> ${trn}</div>
                <div><strong>🚉 Station:</strong> ${stn}</div>
                <div><strong>💺 Deliver To:</strong> ${seat}</div>
                <div><strong>👤 Passenger:</strong> ${pax}</div>
                ${note !== 'Standard Prep' ? `<div><strong>📝 Note:</strong> ${note}</div>` : ''}
            </div>

            <!-- 4-Step Live Progress Tracker -->
            <div class="food-step-tracker">
                <div class="food-step-node active" id="fStep1">
                    <div class="node-icon">👨‍🍳</div>
                    <strong style="font-size: 12px; display: block;">Kitchen Preparing</strong>
                    <small style="color: #059669; font-size: 11px;">In Progress</small>
                </div>
                <div class="food-step-node" id="fStep2">
                    <div class="node-icon">📦</div>
                    <strong style="font-size: 12px; display: block;">Packed & Sealed</strong>
                    <small style="color: #64748b; font-size: 11px;">Next</small>
                </div>
                <div class="food-step-node" id="fStep3">
                    <div class="node-icon">🏃</div>
                    <strong style="font-size: 12px; display: block;">Boarding Coach</strong>
                    <small style="color: #64748b; font-size: 11px;">At Platform</small>
                </div>
                <div class="food-step-node" id="fStep4">
                    <div class="node-icon">🍱</div>
                    <strong style="font-size: 12px; display: block;">Delivered to Seat</strong>
                    <small style="color: #64748b; font-size: 11px;">Final</small>
                </div>
            </div>

            <div style="text-align: center; margin-top: 15px; font-size: 13px; color: #047857;">
                ⏱️ Estimated meal handover at <strong>${stn.split('•')[0]}</strong> right at your seat.
            </div>
        </div>
    `;

    // Simulate real-time food delivery progress steps
    if (activeFoodTrackerTimer) clearTimeout(activeFoodTrackerTimer);

    setTimeout(() => {
        const s2 = document.getElementById("fStep2");
        if (s2) {
            s2.classList.add("active");
            s2.querySelector("small").innerText = "Completed";
            s2.querySelector("small").style.color = "#059669";
        }
    }, 4000);

    setTimeout(() => {
        const s3 = document.getElementById("fStep3");
        if (s3) {
            s3.classList.add("active");
            s3.querySelector("small").innerText = `Boarded ${seat.split(',')[0]}`;
            s3.querySelector("small").style.color = "#059669";
        }
    }, 9000);

    setTimeout(() => {
        const s4 = document.getElementById("fStep4");
        if (s4) {
            s4.classList.add("active");
            s4.querySelector("small").innerText = "Enjoy Your Meal! 😋";
            s4.querySelector("small").style.color = "#059669";
        }
    }, 15000);

    foodCart = [];
    foodDiscount = 0;
    updateFoodCartUI();
    renderFoodMenu();
}

// --------------------------------------------------------------------------
// 13. 24x7 EMERGENCY HELPLINE & IN-TRAIN SOS DISPATCH CONTROLLER
// --------------------------------------------------------------------------

function openSosModal() {
    const modal = document.getElementById("sosModal");
    if (!modal) return;

    // Auto-populate train & seat details if an active booking exists
    const seatInput = document.getElementById("sosSeatDetails");
    if (seatInput) {
        if (booking.train && booking.allocatedSeats && booking.allocatedSeats.length > 0) {
            seatInput.value = `#${booking.train.number} ${booking.train.name} • ${booking.allocatedSeats.join(', ')}`;
        } else if (booking.train) {
            seatInput.value = `#${booking.train.number} ${booking.train.name} • Coach S4, Berth 21`;
        }
    }

    modal.classList.add("active");
}

function closeSosModal() {
    const modal = document.getElementById("sosModal");
    if (modal) modal.classList.remove("active");
}

function closeSosModalOnBackdrop(event) {
    if (event.target.id === "sosModal") {
        closeSosModal();
    }
}

function dispatchEmergencySos() {
    const cat = document.getElementById("sosCategory")?.value || "Medical Emergency";
    const seat = document.getElementById("sosSeatDetails")?.value || "Coach S4, Berth 21";
    const phone = document.getElementById("sosMobile")?.value || "9876543210";
    const desc = document.getElementById("sosDescription")?.value || "Immediate assistance requested.";

    const incidentId = "SOS-RPF-" + Math.floor(10000 + Math.random() * 90000);
    const statusEl = document.getElementById("sosDispatchStatus");

    if (!statusEl) return;

    // Play high-priority alert chime or speech
    if ('speechSynthesis' in window) {
        const speech = new SpeechSynthesisUtterance("Emergency alert dispatched. Railway Protection Force and Train Superintendent have been notified.");
        speech.rate = 1.0;
        window.speechSynthesis.speak(speech);
    }

    statusEl.innerHTML = `
        <div style="background: #fef2f2; border: 2px solid #ef4444; border-radius: 12px; padding: 16px; color: #991b1b; animation: pulseNode 1.5s infinite;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                <strong style="font-size: 15px;">🚨 DISTRESS SIGNAL ACTIVE</strong>
                <span style="background: #dc2626; color: white; font-size: 11px; font-weight: 800; padding: 3px 8px; border-radius: 4px;">HIGH PRIORITY</span>
            </div>
            <div style="font-size: 13px; margin-bottom: 6px;">
                Incident Docket ID: <strong>#${incidentId}</strong>
            </div>
            <div style="font-size: 13px; margin-bottom: 8px;">
                Category: <strong>${cat}</strong> | Location: <strong>${seat}</strong>
            </div>
            <div style="background: white; border: 1px solid #fca5a5; padding: 10px; border-radius: 8px; font-size: 12.5px; color: #0f172a;">
                👮 <strong>RPF Escort Unit (Officer In-Charge):</strong> Inspector R. Deshmukh & Onboard TTE have acknowledged the SOS signal. Approaching your berth immediately.
            </div>
            <div style="margin-top: 10px; font-size: 12px; color: #b91c1c;">
                📞 RPF Control Room calling your mobile <strong>+91-${phone}</strong> in 30 seconds.
            </div>
        </div>
    `;
}

// --------------------------------------------------------------------------
// 14. APP INITIALIZATION
// --------------------------------------------------------------------------

window.onload = function () {
    bookings = JSON.parse(localStorage.getItem("railgoBookings")) || [];

    const today = new Date().toISOString().split("T")[0];

    const jd = document.getElementById("journeyDate");
    if (jd) {
        jd.setAttribute("min", today);
        jd.value = today;
    }

    const bd = document.getElementById("bookingDate");
    if (bd) {
        bd.setAttribute("min", today);
        bd.value = today;
    }

    // Initialize satellite telemetry & timetable
    updateLiveTelemetry();
    renderStationTimetable();

    // Auto-load available trains on initial load
    searchTrains();

    // Initialize food menu catalog
    renderFoodMenu();
};