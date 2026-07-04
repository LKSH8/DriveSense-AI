/* ==========================================================================
   DRIVESENSE AI - AUTOMOTIVE APPLICATION LOGIC (OBD-II EMULATION & EDGE AI)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // -------------------------------------------------------------
    // 1. STATE INITIALIZATION
    // -------------------------------------------------------------
    const state = {
        currentTab: 'dashboard',
        activeFault: null, // 'battery' | 'coolant' | 'engine_mount' | 'alternator' | 'misfire' | 'vacuum_leak'
        healthScore: 96,
        nexonBattery: 82,
        todayTrip: {
            distance: 42.8,
            energy: 18.5,
            runtime: '1h 12m',
            speed: 38
        },
        settings: {
            offlineMode: true,
            autoconnect: true,
            sensitivity: 'low',
            darkTheme: true,
            telemetry: true
        },
        sensors: {
            rpm: 2200,
            speed: 48,
            engineTemp: 91,
            coolantTemp: 88,
            batteryVolt: 13.9,
            fuelLevel: 63,
            throttlePos: 27,
            oilPressure: 'Normal',
            maf: 8.3,
            engineLoad: 36
        },
        dtcCodes: [],
        notifications: [
            {
                id: 1,
                priority: 'normal', // 'critical' | 'warning' | 'normal'
                title: 'Tyre pressure corrected',
                body: 'TPMS system reports all 4 tires successfully inflated to 33 PSI.',
                time: '1h ago'
            }
        ],
        voiceHistory: [],
        charts: {} // Chart.js instances
    };

    // Sensor limits for normal jittering
    const sensorRanges = {
        rpm: { min: 2150, max: 2250 },
        speed: { min: 46, max: 50 },
        engineTemp: { min: 89, max: 92 },
        coolantTemp: { min: 86, max: 89 },
        batteryVolt: { min: 13.8, max: 14.1 },
        fuelLevel: { min: 62.8, max: 63.2 },
        throttlePos: { min: 25, max: 29 },
        maf: { min: 8.1, max: 8.5 },
        engineLoad: { min: 34, max: 37 }
    };

    // -------------------------------------------------------------
    // 2. DOM ELEMENTS CACHE
    // -------------------------------------------------------------
    const elements = {
        pageTitle: document.getElementById('page-title'),
        navItems: document.querySelectorAll('.nav-item'),
        pageViews: document.querySelectorAll('.page-view'),
        nexonBatteryPct: document.getElementById('nexon-battery-pct'),
        
        // Notification elements
        notifBtn: document.getElementById('notif-toggle-btn'),
        notifTray: document.getElementById('notif-tray'),
        notifList: document.getElementById('notif-list-container'),
        notifBadge: document.getElementById('alert-badge-count'),
        clearAllAlerts: document.getElementById('clear-all-alerts'),
        
        // Dashboard Hero Elements
        healthRing: document.getElementById('health-ring'),
        healthScoreVal: document.getElementById('health-score-val'),
        healthStatusTitle: document.getElementById('health-status-title'),
        healthStatusSub: document.getElementById('health-status-sub'),
        tripDistance: document.getElementById('trip-distance'),
        tripEnergy: document.getElementById('trip-energy'),
        tripRuntime: document.getElementById('trip-runtime'),
        tripSpeed: document.getElementById('trip-speed'),
        
        // Dashboard Subsections
        sensorCardsContainer: document.getElementById('sensor-cards-container'),
        aiInsightsContainer: document.getElementById('ai-insights-container'),
        maintenanceTimeline: document.getElementById('maintenance-timeline'),
        dtcListContainer: document.getElementById('dtc-list-container'),
        activeDtcCount: document.getElementById('active-dtc-count'),
        
        // Edge AI Pipeline nodes
        pipelineNodes: [
            document.getElementById('node-obd'),
            document.getElementById('node-fusion'),
            document.getElementById('node-filter'),
            document.getElementById('node-tinyml'),
            document.getElementById('node-anomaly'),
            document.getElementById('node-event')
        ],
        edgeLatency: document.getElementById('edge-latency'),
        
        // Agentic AI nodes
        agenticNodes: [
            document.getElementById('g-node-event'),
            document.getElementById('g-node-memory'),
            document.getElementById('g-node-history'),
            document.getElementById('g-node-prediction'),
            document.getElementById('g-node-reasoning'),
            document.getElementById('g-node-recommendation'),
            document.getElementById('g-node-notification')
        ],

        // Service Pre-Check Checklist Status Icons
        chkBattery: document.getElementById('chk-battery-status'),
        chkCoolant: document.getElementById('chk-coolant-status'),
        chkVacuum: document.getElementById('chk-vacuum-status'),
        serviceCountdownText: document.getElementById('service-countdown-text'),
        servicePrice: document.getElementById('service-price'),
        bookServiceBtn: document.getElementById('book-service-btn'),
        serviceCenterBtns: document.querySelectorAll('.select-center-btn'),

        // Settings Elements
        settingOffline: document.getElementById('setting-offline'),
        settingDark: document.getElementById('setting-darktheme'),
        settingSensitivity: document.getElementById('setting-sensitivity'),
        
        // Fault Simulator Elements
        simulatorPanel: document.getElementById('simulator-panel'),
        simulatorToggleBtn: document.getElementById('simulator-toggle-btn'),
        simButtons: document.querySelectorAll('.sim-btn'),
        simResetBtn: document.getElementById('sim-reset-btn'),
        
        // Voice Assistant Elements
        voiceWidget: document.getElementById('voice-widget'),
        voiceTrigger: document.getElementById('voice-trigger'),
        voiceChatPanel: document.getElementById('voice-chat-panel'),
        voiceCloseBtn: document.getElementById('voice-close-btn'),
        voiceChatBody: document.getElementById('voice-chat-body'),
        voiceChatInput: document.getElementById('voice-chat-input'),
        voiceSendBtn: document.getElementById('voice-send-btn'),
        voiceQuickChips: document.getElementById('voice-quick-chips'),
        
        // DTC Detail Modal
        dtcModal: document.getElementById('dtc-modal'),
        modalDtcSeverity: document.getElementById('modal-dtc-severity'),
        modalDtcTitle: document.getElementById('modal-dtc-title'),
        modalDtcClose: document.getElementById('modal-dtc-close'),
        modalDtcDesc: document.getElementById('modal-dtc-desc'),
        modalDtcCauses: document.getElementById('modal-dtc-causes'),
        modalDtcCost: document.getElementById('modal-dtc-cost'),
        modalDtcDriving: document.getElementById('modal-dtc-driving'),
        modalDtcConfidence: document.getElementById('modal-dtc-confidence'),
        modalCloseActionBtn: document.getElementById('modal-close-action-btn'),
        modalBookActionBtn: document.getElementById('modal-book-action-btn'),
        
        // Toast
        bookingToast: document.getElementById('booking-toast'),
        
        // Background particles canvas
        bgCanvas: document.getElementById('bg-particles')
    };

    // -------------------------------------------------------------
    // 3. TELEMETRY SENSOR CARD RENDERER
    // -------------------------------------------------------------
    const sensorMetadata = {
        rpm: { name: 'Engine RPM', icon: 'activity', unit: 'RPM' },
        speed: { name: 'Vehicle Speed', icon: 'gauge', unit: 'km/h' },
        engineTemp: { name: 'Engine Temp', icon: 'thermometer', unit: '°C' },
        coolantTemp: { name: 'Coolant Temp', icon: 'thermometer-snowflake', unit: '°C' },
        batteryVolt: { name: 'Battery Voltage', icon: 'zap', unit: 'V' },
        fuelLevel: { name: 'Fuel Level', icon: 'droplet', unit: '%' },
        throttlePos: { name: 'Throttle Position', icon: 'milestone', unit: '%' },
        oilPressure: { name: 'Oil Pressure', icon: 'circle-dot', unit: '' },
        maf: { name: 'MAF Sensor', icon: 'wind', unit: 'g/s' },
        engineLoad: { name: 'Engine Load', icon: 'bar-chart-3', unit: '%' }
    };

    function renderSensors() {
        elements.sensorCardsContainer.innerHTML = '';
        Object.keys(state.sensors).forEach(key => {
            const val = state.sensors[key];
            const meta = sensorMetadata[key];
            
            // Check anomaly status to apply CSS alerting class
            let alertClass = '';
            if (state.activeFault === 'battery' && key === 'batteryVolt') alertClass = 'alert-critical';
            else if (state.activeFault === 'coolant' && (key === 'coolantTemp' || key === 'engineTemp')) alertClass = 'alert-critical';
            else if (state.activeFault === 'alternator' && key === 'batteryVolt') alertClass = 'alert-warning';
            else if (state.activeFault === 'misfire' && (key === 'rpm' || key === 'oilPressure')) alertClass = 'alert-critical';
            else if (state.activeFault === 'vacuum_leak' && (key === 'maf' || key === 'throttlePos')) alertClass = 'alert-warning';
            
            const valStr = typeof val === 'number' ? (key === 'batteryVolt' ? val.toFixed(1) : Math.round(val)) : val;
            
            const cardHtml = `
                <div class="card sensor-card ${alertClass}" id="card-sensor-${key}">
                    <div class="card-glow"></div>
                    <div class="sensor-header">
                        <span class="sensor-lbl">${meta.name}</span>
                        <span class="sensor-icon"><i data-lucide="${meta.icon}"></i></span>
                    </div>
                    <div class="sensor-value-row">
                        <span class="sensor-val">${valStr}</span>
                        <span class="sensor-unit">${meta.unit}</span>
                    </div>
                </div>
            `;
            elements.sensorCardsContainer.insertAdjacentHTML('beforeend', cardHtml);
        });
        lucide.createIcons();
    }

    // -------------------------------------------------------------
    // 4. SENSOR JITTER / DYNAMIC SIMULATION LOOP
    // -------------------------------------------------------------
    function updateSensorsSimulation() {
        if (!state.activeFault) {
            // Normal operation jittering
            Object.keys(state.sensors).forEach(key => {
                if (key === 'oilPressure') {
                    state.sensors[key] = 'Normal';
                    return;
                }
                const range = sensorRanges[key];
                const delta = (Math.random() - 0.5) * (range.max - range.min) * 0.15;
                state.sensors[key] = Math.min(range.max, Math.max(range.min, state.sensors[key] + delta));
            });
        } else {
            // Under fault simulation
            Object.keys(state.sensors).forEach(key => {
                if (key === 'oilPressure') return; // Handled below
                const range = sensorRanges[key];
                
                // Keep healthy sensors running normally
                const delta = (Math.random() - 0.5) * (range.max - range.min) * 0.1;
                state.sensors[key] = Math.min(range.max, Math.max(range.min, state.sensors[key] + delta));
            });

            // Apply fault-specific sensor drifts
            if (state.activeFault === 'battery') {
                state.sensors.batteryVolt = 11.2 + (Math.random() - 0.5) * 0.1;
            } else if (state.activeFault === 'coolant') {
                state.sensors.coolantTemp = Math.min(115, state.sensors.coolantTemp + 0.8 + Math.random() * 0.2);
                state.sensors.engineTemp = Math.min(118, state.sensors.engineTemp + 0.7 + Math.random() * 0.2);
            } else if (state.activeFault === 'alternator') {
                // Large fluctuations
                state.sensors.batteryVolt = 13.5 + (Math.random() - 0.5) * 2.8;
            } else if (state.activeFault === 'misfire') {
                state.sensors.rpm = 2100 + (Math.random() - 0.5) * 550; // Engine shake
                state.sensors.oilPressure = 'Low Pressure';
                state.sensors.engineLoad = 48 + (Math.random() - 0.5) * 6;
            } else if (state.activeFault === 'vacuum_leak') {
                state.sensors.maf = 4.2 + (Math.random() - 0.5) * 0.3; // Low air flow
                state.sensors.throttlePos = 38 + (Math.random() - 0.5) * 4; // Surge compensation
                state.sensors.rpm = 2500 + (Math.random() - 0.5) * 120; // High idle
            }
        }
        
        renderSensors();
        updateHealthScoreDisplay();
    }

    setInterval(updateSensorsSimulation, 1500);

    // -------------------------------------------------------------
    // 5. HEALTH SCORE CIRCULAR GAUGE RENDERER
    // -------------------------------------------------------------
    function updateHealthScoreDisplay() {
        elements.healthScoreVal.innerText = state.healthScore;
        
        // Calculate circle dashoffset
        // 2 * PI * r (52) = 326.72
        const r = 52;
        const circ = 2 * Math.PI * r;
        const offset = circ - (state.healthScore / 100) * circ;
        elements.healthRing.style.strokeDashoffset = offset;

        // Colors based on threshold
        let colorClass = 'text-emerald';
        let statusTitle = 'Vehicle Operating Normally';
        let statusSub = 'All Edge AI diagnostic layers report clean operational state.';
        
        if (state.healthScore < 70) {
            colorClass = 'text-red';
            elements.healthRing.style.stroke = 'var(--color-red)';
            statusTitle = 'Critical Action Required';
            statusSub = 'Severe anomaly detected in powertrain systems. Inspection advised immediately.';
        } else if (state.healthScore < 90) {
            colorClass = 'text-orange';
            elements.healthRing.style.stroke = 'var(--color-orange)';
            statusTitle = 'Wear Anomaly Warning';
            statusSub = 'Non-critical degradation in progress. Schedule service to prevent future failure.';
        } else {
            elements.healthRing.style.stroke = 'var(--color-emerald)';
        }

        elements.healthStatusTitle.className = colorClass;
        elements.healthStatusTitle.innerText = statusTitle;
        elements.healthStatusSub.innerText = statusSub;
    }

    // -------------------------------------------------------------
    // 6. AI INSIGHTS ENGINE
    // -------------------------------------------------------------
    const insightsDatabase = {
        normal: [
            {
                title: 'Alternator voltage fluctuating slightly',
                desc: 'Detected minor ripple currents in 12V bus. Confidence rating stands high.',
                conf: 92,
                rec: 'Inspect charging system during next service.',
                severity: 'normal',
                time: '3-4 months'
            },
            {
                title: 'Engine vibration increased by 8%',
                desc: 'Correlation filters suggest early onset of engine mount degradation.',
                conf: 88,
                rec: 'Inspect mounts during standard periodic checkup.',
                severity: 'normal',
                time: '6-8 months'
            },
            {
                title: 'Battery health excellent',
                desc: '12V lead-acid battery holds charge and charging current benchmarks perfectly.',
                conf: 99,
                rec: 'No action required.',
                severity: 'success',
                time: '18 months'
            }
        ],
        battery: [
            {
                title: 'Battery cell degradation critical',
                desc: 'Steady terminal voltage dropped to 11.2V. Vehicle starting capability at high risk.',
                conf: 97,
                rec: 'Replace vehicle 12V battery immediately.',
                severity: 'critical',
                time: '3-4 days'
            },
            {
                title: 'Start-Stop function suspended',
                desc: 'ML safety loop disabled automated combustion shutdowns to conserve cranking current.',
                conf: 99,
                rec: 'Recharge or replace vehicle battery.',
                severity: 'warning',
                time: 'Immediate'
            }
        ],
        coolant: [
            {
                title: 'Coolant temperature exceeds critical threshold',
                desc: 'Temperature hit 114°C. Liquid expansion pressure may breach radiator hoses.',
                conf: 99,
                rec: 'Pull over, shut off engine, let cool, check fluid levels.',
                severity: 'critical',
                time: 'Immediate'
            },
            {
                title: 'Extreme head gasket failure risk',
                desc: 'Simulated high combustion temperatures may warp the aluminum head plate.',
                conf: 94,
                rec: 'Do not restart engine until coolant is refilled.',
                severity: 'critical',
                time: 'Immediate'
            }
        ],
        engine_mount: [
            {
                title: 'Severe engine mount wear',
                desc: 'Acceleration vibrations exceed standard thresholds by 320% on the longitudinal axis.',
                conf: 94,
                rec: 'Replace rubber motor mount dampers.',
                severity: 'critical',
                time: '7 Days'
            },
            {
                title: 'Exhaust manifold flex joint strain',
                desc: 'Excessive engine play causes bending strain on exhaust couplers.',
                conf: 85,
                rec: 'Examine flex pipe integrity during service.',
                severity: 'warning',
                time: '30 Days'
            }
        ],
        alternator: [
            {
                title: 'Alternator voltage fluctuating wildly',
                desc: 'Telemetry reports erratic voltage swing from 12.1V to 14.8V. Faulty diode suspect.',
                conf: 96,
                rec: 'Check alternator belt tension and rectifier circuit.',
                severity: 'critical',
                time: '14 Days'
            },
            {
                title: 'Dynamic sensor noise spikes',
                desc: 'Voltage ripples create micro-noise in sensor signals. Filters compensating.',
                conf: 90,
                rec: 'Correct charging voltage system.',
                severity: 'warning',
                time: '30 Days'
            }
        ],
        misfire: [
            {
                title: 'Cylinder 3 combustion misfire detected',
                desc: 'Rotational crankshaft micro-delay confirms continuous combustion failure on cylinder 3.',
                conf: 98,
                rec: 'Replace spark plug and cylinder 3 ignition coil pack.',
                severity: 'critical',
                time: '24 Hours'
            },
            {
                title: 'Catalytic converter overload risk',
                desc: 'Unburnt fuel dumped in exhaust gas will overheat catalyst ceramic substrate.',
                conf: 92,
                rec: 'Limit driving throttle to avoid exhaust damage.',
                severity: 'critical',
                time: 'Immediate'
            }
        ],
        vacuum_leak: [
            {
                title: 'Manifold vacuum breach (P0171)',
                desc: 'Mass air flow sensor data deviates significantly from throttle plate position models.',
                conf: 95,
                rec: 'Check vacuum lines, PCV valve, and intake intake pipe boots.',
                severity: 'critical',
                time: '3 Days'
            },
            {
                title: 'Powertrain efficiency loss',
                desc: 'Adaptive fuel trim compensation maxed out (+25%). Engine running lean.',
                conf: 91,
                rec: 'Replace vacuum line or clear MAF sensor element.',
                severity: 'warning',
                time: '30 Days'
            }
        ]
    };

    function renderAIInsights() {
        elements.aiInsightsContainer.innerHTML = '';
        const key = state.activeFault || 'normal';
        const list = insightsDatabase[key];
        
        list.forEach(ins => {
            let sevClass = 'alert-normal';
            if (ins.severity === 'warning') sevClass = 'alert-warning';
            if (ins.severity === 'critical') sevClass = 'alert-critical';
            
            const card = `
                <div class="card insight-card ${sevClass}">
                    <div class="card-glow"></div>
                    <div class="insight-header">
                        <div class="insight-title-wrap">
                            <h4>${ins.title}</h4>
                            <p>Estimated degradation timeframe: <strong>${ins.time}</strong></p>
                        </div>
                        <span class="confidence-badge">Confidence ${ins.conf}%</span>
                    </div>
                    <div class="insight-body">
                        <p>${ins.desc}</p>
                        <div class="insight-rec">
                            <span class="insight-rec-label">RECOMMENDATION</span>
                            <span class="insight-rec-val">${ins.rec}</span>
                        </div>
                    </div>
                </div>
            `;
            elements.aiInsightsContainer.insertAdjacentHTML('beforeend', card);
        });
    }

    // -------------------------------------------------------------
    // 7. PREDICTIVE MAINTENANCE TIMELINE
    // -------------------------------------------------------------
    const timelinesDatabase = {
        normal: [
            { time: 'Today', title: 'Minor vibration detected', desc: 'Slight engine mount ripple caught by local accelerometer filter.', status: 'success' },
            { time: '7 Days', title: 'Possible engine mount degradation', desc: 'Predictive models show 14% chance of mount bush wear acceleration.', status: 'normal' },
            { time: '30 Days', title: 'Recommended inspection', desc: 'Visual physical confirmation at Tata service center.', status: 'normal' },
            { time: 'Future', title: 'Failure Prevented', desc: 'Timely replacement saves downstream engine manifold components.', status: 'success' }
        ],
        battery: [
            { time: 'Today', title: 'Critical battery voltage drop', desc: 'Cell output voltage sank to 11.2V.', status: 'critical' },
            { time: '3 Days', title: 'Vehicle fails to start', desc: 'Starter motor solenoid cannot fire with low crank power.', status: 'warning' },
            { time: '7 Days', title: 'Alternator diode wear out', desc: 'Generator runs at continuous peak load, cooking regulator chips.', status: 'warning' },
            { time: 'Future', title: 'Complete Electrical Lockout', desc: 'Keyless entry and vehicle control computer shut down.', status: 'critical' }
        ],
        coolant: [
            { time: 'Today', title: 'Coolant temperature spike', desc: 'Coolant fluid exceeds 114°C core temperature.', status: 'critical' },
            { time: '2 Hours', title: 'Head gasket failure', desc: 'Combustion pressure leaks into coolant passages, creating steam.', status: 'critical' },
            { time: '1 Day', title: 'Radiator reservoir explosion', desc: 'Overpressure cracks plastic radiator header tank.', status: 'critical' },
            { time: 'Future', title: 'Engine block replacement', desc: 'Aluminum warping requires replacement of engine core.', status: 'critical' }
        ],
        engine_mount: [
            { time: 'Today', title: 'Excessive engine displacement', desc: 'Engine shifting under throttle transitions.', status: 'critical' },
            { time: '7 Days', title: 'Bushing structure shear', desc: 'Dampers fail completely, transfering shock directly to frame.', status: 'warning' },
            { time: '30 Days', title: 'Harness wire snapping', desc: 'Stretched powertrain harnesses snap pins, shutting down ignition.', status: 'critical' },
            { time: 'Future', title: 'Chassis mounts cracked', desc: 'Steel bracket rivets shear from structural engine support rails.', status: 'critical' }
        ],
        alternator: [
            { time: 'Today', title: 'Alternator current ripple', desc: 'Telemetry tracks erratic charge cycles.', status: 'critical' },
            { time: '5 Days', title: 'Deep battery wear', desc: 'High charge cycles overheat lead plates inside cell chamber.', status: 'warning' },
            { time: '15 Days', title: 'Internal cell short circuit', desc: 'Battery plate shedding causes short, killing electrical load.', status: 'warning' },
            { time: 'Future', title: 'Stranded vehicle roadside', desc: 'Ignition and dashboard blackout while driving.', status: 'critical' }
        ],
        misfire: [
            { time: 'Today', title: 'Cylinder 3 cylinder misfire', desc: 'Incomplete fuel burn on stroke cycles.', status: 'critical' },
            { time: '2 Days', title: 'Catalyst melting', desc: 'Raw fuel burns inside catalytic converter matrix, raising temp to 1100°C.', status: 'critical' },
            { time: '10 Days', title: 'Exhaust blockage', desc: 'Melting core blocks engine breathing, choking exhaust gases.', status: 'warning' },
            { time: 'Future', title: 'Complete powertrain disable', desc: 'High exhaust backpressure stalls engine permanently.', status: 'critical' }
        ],
        vacuum_leak: [
            { time: 'Today', title: 'Intake unmetered air draw', desc: 'Fuel trim climbs to +25%.', status: 'critical' },
            { time: '7 Days', title: 'Combustion spark knock', desc: 'Lean fuel mix causes hot pre-ignition detonation cycles.', status: 'warning' },
            { time: '14 Days', title: 'Cylinder head valve erosion', desc: 'Pre-ignition heat burns through exhaust valve seals.', status: 'warning' },
            { time: 'Future', title: 'Valves rebuild service', desc: 'Engine loses compression, needing cylinder head rebuild.', status: 'critical' }
        ]
    };

    function renderTimeline() {
        elements.maintenanceTimeline.innerHTML = '';
        const key = state.activeFault || 'normal';
        const list = timelinesDatabase[key];
        
        list.forEach(item => {
            const node = `
                <div class="timeline-item ${item.status}">
                    <div class="timeline-dot"></div>
                    <div class="timeline-time">${item.time}</div>
                    <div class="timeline-title">${item.title}</div>
                    <div class="timeline-desc">${item.desc}</div>
                </div>
            `;
            elements.maintenanceTimeline.insertAdjacentHTML('beforeend', node);
        });
    }

    // -------------------------------------------------------------
    // 8. DTC DIAGNOSTIC TROUBLE CODES SECTION
    // -------------------------------------------------------------
    const dtcDatabase = {
        battery: {
            code: 'P0562',
            desc: 'System Voltage Low',
            severity: 'High',
            explanation: 'The Engine Control Module (ECM) detects terminal voltage dropping below 11.6V for longer than 8 seconds, indicating charging loss or bad cells.',
            causes: ['Failing alternator rectifier', 'Battery cell sulfate build-up', 'Corroded battery post connectors', 'Parasitic battery drain'],
            cost: '₹7,500 - ₹9,200',
            canDrive: 'NO',
            confidence: 97
        },
        coolant: {
            code: 'P0217',
            desc: 'Engine Overtemp Condition',
            severity: 'High',
            explanation: 'The Coolant Temperature Sensor readings exceed 112°C. Running in this condition immediately warps cylinder blocks and blows head gaskets.',
            causes: ['Stuck radiator thermostat', 'Coolant fluid leakage', 'Broken radiator cooling fan motor', 'Water pump failure'],
            cost: '₹12,000 - ₹34,000',
            canDrive: 'NO',
            confidence: 99
        },
        engine_mount: {
            code: 'P0326',
            desc: 'Knock Sensor Performance',
            severity: 'Medium',
            explanation: 'The knock sensor reads vibration patterns outside normal spectrum profiles. Causal filters show engine physical tilt vibration mimicking fuel knock.',
            causes: ['Degraded engine motor mounts', 'Exhaust downpipe contact with frame', 'Failing knock sensor', 'Pre-ignition pinging'],
            cost: '₹4,500 - ₹8,000',
            canDrive: 'YES',
            confidence: 94
        },
        alternator: {
            code: 'P0563',
            desc: 'System Voltage High',
            severity: 'Medium',
            explanation: 'The charging system voltage rises above 15.2V. High voltage risks cooking delicate electronic vehicle control modules.',
            causes: ['Failing alternator voltage regulator', 'Faulty battery sensor module', 'Loose electrical ground wires'],
            cost: '₹6,000 - ₹11,500',
            canDrive: 'YES',
            confidence: 96
        },
        misfire: {
            code: 'P0303',
            desc: 'Cylinder 3 Misfire Detected',
            severity: 'High',
            explanation: 'The Crankshaft Position Sensor tracks tiny engine deceleration steps on Cylinder 3 stroke, meaning combustion failed to happen.',
            causes: ['Failed Cylinder 3 ignition coil', 'Fouled spark plug electrode', 'Clogged fuel injector fuel port', 'Low cylinder compression'],
            cost: '₹2,500 - ₹6,500',
            canDrive: 'NO',
            confidence: 98
        },
        vacuum_leak: {
            code: 'P0171',
            desc: 'System Too Lean (Bank 1)',
            severity: 'Medium',
            explanation: 'The Oxygen Sensor reads excess air relative to injected fuel. The fuel correction trims reached their positive compensation limit.',
            causes: ['Cracked intake rubber hose boot', 'Stuck PCV valve', 'Dirty Mass Air Flow (MAF) hot wire', 'Weak fuel pump delivery'],
            cost: '₹3,200 - ₹5,500',
            canDrive: 'YES',
            confidence: 95
        }
    };

    function renderDTC() {
        elements.dtcListContainer.innerHTML = '';
        
        if (!state.activeFault) {
            elements.activeDtcCount.innerText = '0 active faults';
            elements.dtcListContainer.innerHTML = `
                <div class="dtc-empty-state">
                    <i data-lucide="check-circle-2"></i>
                    <h3>All Systems Clear</h3>
                    <p>No Diagnostic Trouble Codes (DTC) stored in Nexon's memory banks.</p>
                </div>
            `;
            lucide.createIcons();
            return;
        }

        elements.activeDtcCount.innerText = '1 active fault';
        const codeDetails = dtcDatabase[state.activeFault];
        
        const dtcHtml = `
            <div class="dtc-card">
                <div class="dtc-main-info">
                    <span class="dtc-code-badge">${codeDetails.code}</span>
                    <div class="dtc-details-summary">
                        <span class="dtc-desc">${codeDetails.desc}</span>
                        <div class="dtc-meta-line">
                            <span>Severity: <strong class="severity-pill severity-${codeDetails.severity.toLowerCase()}">${codeDetails.severity}</strong></span>
                            <span>•</span>
                            <span>Confidence: <strong>${codeDetails.confidence}%</strong></span>
                        </div>
                    </div>
                </div>
                <button class="btn btn-secondary btn-sm" id="explain-dtc-btn">Explain Trouble Code</button>
            </div>
        `;
        
        elements.dtcListContainer.insertAdjacentHTML('beforeend', dtcHtml);
        
        // Modal Trigger
        document.getElementById('explain-dtc-btn').addEventListener('click', () => {
            openDtcModal(codeDetails);
        });
    }

    // -------------------------------------------------------------
    // 9. DTC MODAL CONTROLLER
    // -------------------------------------------------------------
    function openDtcModal(details) {
        elements.modalDtcTitle.innerText = `${details.code} - ${details.desc}`;
        elements.modalDtcSeverity.className = `modal-severity-badge severity-${details.severity.toLowerCase()}`;
        elements.modalDtcSeverity.innerText = details.severity;
        elements.modalDtcDesc.innerText = details.explanation;
        elements.modalDtcCost.innerText = details.cost;
        elements.modalDtcDriving.innerText = details.canDrive;
        elements.modalDtcDriving.className = `meta-val ${details.canDrive === 'YES' ? 'text-emerald' : 'text-red'}`;
        elements.modalDtcConfidence.innerText = `${details.confidence}%`;
        
        // Render causes
        elements.modalDtcCauses.innerHTML = '';
        details.causes.forEach(cause => {
            elements.modalDtcCauses.insertAdjacentHTML('beforeend', `<li>${cause}</li>`);
        });

        elements.dtcModal.classList.add('active');
    }

    function closeDtcModal() {
        elements.dtcModal.classList.remove('active');
    }

    elements.modalDtcClose.addEventListener('click', closeDtcModal);
    elements.modalCloseActionBtn.addEventListener('click', closeDtcModal);
    elements.modalBookActionBtn.addEventListener('click', () => {
        closeDtcModal();
        switchTab('service');
    });
    
    // Close modal clicking outside card
    elements.dtcModal.addEventListener('click', (e) => {
        if (e.target === elements.dtcModal) closeDtcModal();
    });

    // -------------------------------------------------------------
    // 10. NOTIFICATION TRAY & TOAST ALERTS
    // -------------------------------------------------------------
    function renderNotifications() {
        elements.notifList.innerHTML = '';
        
        if (state.notifications.length === 0) {
            elements.notifBadge.style.display = 'none';
            elements.notifList.innerHTML = `<div class="notif-empty">No active notifications</div>`;
            return;
        }

        elements.notifBadge.style.display = 'flex';
        elements.notifBadge.innerText = state.notifications.length;

        state.notifications.forEach(notif => {
            let icon = 'info';
            if (notif.priority === 'critical') icon = 'alert-octagon';
            if (notif.priority === 'warning') icon = 'alert-triangle';
            if (notif.priority === 'normal') icon = 'check-circle';
            
            const item = `
                <div class="notif-item ${notif.priority}">
                    <div class="notif-icon-col text-${notif.priority === 'normal' ? 'emerald' : (notif.priority === 'warning' ? 'orange' : 'red')}">
                        <i data-lucide="${icon}"></i>
                    </div>
                    <div class="notif-txt-col">
                        <h4>${notif.title}</h4>
                        <p>${notif.body}</p>
                    </div>
                </div>
            `;
            elements.notifList.insertAdjacentHTML('beforeend', item);
        });
        lucide.createIcons();
    }

    function addNotification(priority, title, body) {
        state.notifications.unshift({
            id: Date.now(),
            priority,
            title,
            body,
            time: 'Just now'
        });
        renderNotifications();
    }

    // Toggle dropdown tray
    elements.notifBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        elements.notifTray.classList.toggle('active');
    });

    document.addEventListener('click', () => {
        elements.notifTray.classList.remove('active');
    });

    elements.notifTray.addEventListener('click', (e) => {
        e.stopPropagation();
    });

    elements.clearAllAlerts.addEventListener('click', () => {
        state.notifications = [];
        renderNotifications();
    });

    function showBookingToast() {
        elements.bookingToast.classList.add('active');
        setTimeout(() => {
            elements.bookingToast.classList.remove('active');
        }, 4000);
    }

    // -------------------------------------------------------------
    // 11. EDGE AI PIPELINE ANIMATION STEPPER
    // -------------------------------------------------------------
    let pipelineStep = 0;
    
    function animatePipeline() {
        // Clear active states
        elements.pipelineNodes.forEach(node => node.classList.remove('active', 'error'));
        
        // Active node index based on stepper
        const activeNode = elements.pipelineNodes[pipelineStep];
        if (activeNode) {
            activeNode.classList.add('active');
            
            // Customize last node if anomaly is active
            if (pipelineStep === 5) {
                const stateText = activeNode.querySelector('.node-state');
                const labelText = activeNode.querySelector('.node-label');
                if (state.activeFault) {
                    activeNode.classList.remove('active');
                    activeNode.classList.add('error');
                    labelText.innerText = 'Anomaly Flagged';
                    stateText.innerText = 'Interrupt Broadcast';
                } else {
                    labelText.innerText = 'Event Created';
                    stateText.innerText = 'Normal State Locked';
                }
            }
        }

        pipelineStep = (pipelineStep + 1) % elements.pipelineNodes.length;
    }

    setInterval(animatePipeline, 1000);

    // -------------------------------------------------------------
    // 12. AGENTIC AI REASONING GRAPH SEQUENCING
    // -------------------------------------------------------------
    let agenticStep = 0;
    function animateAgenticGraph() {
        if (state.currentTab !== 'agentic-ai') return;
        
        elements.agenticNodes.forEach(node => node.classList.remove('active', 'highlight-recommend', 'highlight-alert'));
        
        // Progress step
        const node = elements.agenticNodes[agenticStep];
        if (node) {
            if (state.activeFault) {
                if (agenticStep === 5) {
                    node.classList.add('highlight-recommend');
                } else if (agenticStep === 6) {
                    node.classList.add('highlight-alert');
                } else {
                    node.classList.add('active');
                }
            } else {
                node.classList.add('active');
            }
        }
        
        agenticStep = (agenticStep + 1) % elements.agenticNodes.length;
    }

    setInterval(animateAgenticGraph, 1400);

    // -------------------------------------------------------------
    // 13. COMPONENT INTERACTIVE INTERACTION STATE UPDATES (FAULT SIMULATOR)
    // -------------------------------------------------------------
    function injectFault(faultName) {
        state.activeFault = faultName;
        
        // Fault descriptions
        const faultSpecs = {
            battery: {
                score: 52,
                title: 'Battery Cell Low Voltage Alert',
                desc: 'Vehicle 12V supply dropped to 11.2V. Diagnostic code P0562 filed.'
            },
            coolant: {
                score: 48,
                title: 'Engine Coolant Overtemperature Spike',
                desc: 'Radiator core temperatures hit 114°C. Diagnostic code P0217 filed.'
            },
            engine_mount: {
                score: 78,
                title: 'Powertrain Mount Bushing Wear',
                desc: 'Increased acceleration frame resonance. Diagnostic code P0326 filed.'
            },
            alternator: {
                score: 65,
                title: 'Alternator Charging Waveform Ripple',
                desc: 'Erratic generator voltages detected. Diagnostic code P0563 filed.'
            },
            misfire: {
                score: 42,
                title: 'Cylinder 3 Misfire powertrain alert',
                desc: 'Physical engine cylinder fail-to-combust. Diagnostic code P0303 filed.'
            },
            vacuum_leak: {
                score: 60,
                title: 'Intake manifold vacuum breach',
                desc: 'System Too Lean. Excess air volume bypasses throttle. Diagnostic code P0171 filed.'
            }
        };

        const spec = faultSpecs[faultName];
        state.healthScore = spec.score;

        // Adjust latency representation under compute load
        elements.edgeLatency.innerText = '18ms';
        elements.edgeLatency.className = 'pill-val text-orange';

        // Add to notification list
        addNotification('critical', spec.title, spec.desc);

        // Update other pages states
        updateServicePageStatus(true, faultName);
        
        // Highlight active sim buttons
        elements.simButtons.forEach(btn => {
            if (btn.getAttribute('data-fault') === faultName) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        // Trigger updates across screens
        renderSensors();
        updateHealthScoreDisplay();
        renderAIInsights();
        renderTimeline();
        renderDTC();

        // Update assistant voice speech
        postBotSpeech(`Warning! I've detected a fault condition. Active Diagnostic Trouble Code is ${dtcDatabase[faultName].code}. The vehicle health score dropped to ${state.healthScore}/100. Inspect insights dashboard.`);
    }

    function resetVehicleState() {
        state.activeFault = null;
        state.healthScore = 96;
        
        // Restore standard values
        state.sensors = {
            rpm: 2200,
            speed: 48,
            engineTemp: 91,
            coolantTemp: 88,
            batteryVolt: 13.9,
            fuelLevel: 63,
            throttlePos: 27,
            oilPressure: 'Normal',
            maf: 8.3,
            engineLoad: 36
        };

        elements.edgeLatency.innerText = '12ms';
        elements.edgeLatency.className = 'pill-val text-cyan';

        elements.simButtons.forEach(btn => btn.classList.remove('active'));

        addNotification('normal', 'Vehicle diagnostics reset', ' Powertrain simulation returned to normal healthy bounds.');

        updateServicePageStatus(false);
        renderSensors();
        updateHealthScoreDisplay();
        renderAIInsights();
        renderTimeline();
        renderDTC();

        postBotSpeech("Nexon EV systems restored to healthy benchmarks. Diagnostics score is 96/100. Safe journey!");
    }

    function updateServicePageStatus(isFaultActive, faultType = null) {
        if (!isFaultActive) {
            elements.chkBattery.className = 'checklist-item ok';
            elements.chkBattery.querySelector('i').setAttribute('data-lucide', 'check-circle-2');
            elements.chkCoolant.className = 'checklist-item ok';
            elements.chkCoolant.querySelector('i').setAttribute('data-lucide', 'check-circle-2');
            elements.chkVacuum.className = 'checklist-item ok';
            elements.chkVacuum.querySelector('i').setAttribute('data-lucide', 'check-circle-2');
            
            elements.serviceCountdownText.innerText = '1200 km remaining';
            elements.serviceCountdownText.className = 'service-title-large';
            elements.servicePrice.innerText = '₹4,500';
        } else {
            // Update checklist based on fault
            if (faultType === 'battery') {
                elements.chkBattery.className = 'checklist-item fail';
                elements.chkBattery.querySelector('i').setAttribute('data-lucide', 'alert-circle');
            } else if (faultType === 'coolant') {
                elements.chkCoolant.className = 'checklist-item fail';
                elements.chkCoolant.querySelector('i').setAttribute('data-lucide', 'alert-circle');
            } else if (faultType === 'vacuum_leak') {
                elements.chkVacuum.className = 'checklist-item fail';
                elements.chkVacuum.querySelector('i').setAttribute('data-lucide', 'alert-circle');
            }

            elements.serviceCountdownText.innerText = 'Inspection Urgent';
            elements.serviceCountdownText.className = 'service-title-large text-red';
            elements.servicePrice.innerText = '₹2,800 (Diagnostic Base)';
        }
        lucide.createIcons();
    }

    // Attach simulator button handlers
    elements.simButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const fault = btn.getAttribute('data-fault');
            injectFault(fault);
        });
    });

    elements.simResetBtn.addEventListener('click', resetVehicleState);

    // Collapsible simulator drawer behavior
    elements.simulatorToggleBtn.addEventListener('click', () => {
        elements.simulatorPanel.classList.toggle('collapsed');
    });

    // -------------------------------------------------------------
    // 14. TRIPS PAGE CHARTS BUILDER (CHART.JS INTEGRATION)
    // -------------------------------------------------------------
    const tripDataPeriod = {
        daily: {
            labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            efficiency: [17.8, 18.5, 17.2, 19.1, 18.5, 16.9, 17.5],
            avgSpeed: [36, 38, 35, 41, 38, 44, 40],
            rpm: [2100, 2200, 2150, 2300, 2200, 2400, 2250],
            temp: [88, 89, 88, 90, 89, 91, 90],
            volt: [13.9, 13.9, 13.8, 13.9, 13.9, 14.0, 13.9],
            regen: [2.1, 2.4, 2.0, 2.7, 2.4, 2.9, 2.6]
        },
        weekly: {
            labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
            efficiency: [18.2, 17.9, 18.6, 17.5],
            avgSpeed: [37, 39, 36, 42],
            rpm: [2220, 2240, 2190, 2310],
            temp: [89, 89, 90, 88],
            volt: [13.9, 13.8, 13.9, 13.9],
            regen: [14.5, 16.2, 13.8, 18.1]
        },
        monthly: {
            labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
            efficiency: [18.5, 18.1, 17.9, 18.3, 17.6, 17.8],
            avgSpeed: [35, 38, 40, 37, 42, 39],
            rpm: [2180, 2210, 2280, 2190, 2340, 2230],
            temp: [88, 89, 89, 90, 88, 89],
            volt: [13.9, 13.9, 13.9, 13.9, 13.8, 13.9],
            regen: [62.4, 66.8, 71.2, 60.1, 74.8, 69.3]
        }
    };

    function initCharts() {
        const ctx1 = document.getElementById('efficiencyChart').getContext('2d');
        const ctx2 = document.getElementById('speedRpmChart').getContext('2d');
        const ctx3 = document.getElementById('tempVoltChart').getContext('2d');
        const ctx4 = document.getElementById('regenChart').getContext('2d');

        const dataset = tripDataPeriod.daily;

        // Custom chart gradients
        const blueGradient = ctx1.createLinearGradient(0, 0, 0, 200);
        blueGradient.addColorStop(0, 'rgba(59, 130, 246, 0.4)');
        blueGradient.addColorStop(1, 'rgba(59, 130, 246, 0.0)');

        const cyanGradient = ctx2.createLinearGradient(0, 0, 0, 200);
        cyanGradient.addColorStop(0, 'rgba(34, 211, 238, 0.4)');
        cyanGradient.addColorStop(1, 'rgba(34, 211, 238, 0.0)');

        // Chart 1: Efficiency
        state.charts.efficiency = new Chart(ctx1, {
            type: 'line',
            data: {
                labels: dataset.labels,
                datasets: [{
                    label: 'Energy (kWh/100km)',
                    data: dataset.efficiency,
                    borderColor: '#3b82f6',
                    borderWidth: 3,
                    backgroundColor: blueGradient,
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#22d3ee',
                    pointRadius: 4
                }]
            },
            options: getChartOptions('kWh/100km')
        });

        // Chart 2: Speed vs RPM
        state.charts.speedRpm = new Chart(ctx2, {
            type: 'line',
            data: {
                labels: dataset.labels,
                datasets: [
                    {
                        label: 'Speed (km/h)',
                        data: dataset.avgSpeed,
                        borderColor: '#22d3ee',
                        borderWidth: 2,
                        tension: 0.4,
                        yAxisID: 'ySpeed'
                    },
                    {
                        label: 'RPM',
                        data: dataset.rpm,
                        borderColor: '#f59e0b',
                        borderWidth: 2,
                        borderDash: [5, 5],
                        tension: 0.4,
                        yAxisID: 'yRpm'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { labels: { color: '#9ca3af', font: { family: 'Outfit' } } }
                },
                scales: {
                    x: { grid: { color: 'rgba(255,255,255,0.03)' }, ticks: { color: '#9ca3af' } },
                    ySpeed: {
                        type: 'linear',
                        position: 'left',
                        grid: { color: 'rgba(255,255,255,0.03)' },
                        ticks: { color: '#22d3ee' }
                    },
                    yRpm: {
                        type: 'linear',
                        position: 'right',
                        grid: { drawOnChartArea: false },
                        ticks: { color: '#f59e0b' }
                    }
                }
            }
        });

        // Chart 3: Temperature & Voltage
        state.charts.tempVolt = new Chart(ctx3, {
            type: 'bar',
            data: {
                labels: dataset.labels,
                datasets: [
                    {
                        type: 'bar',
                        label: 'Coolant Temp (°C)',
                        data: dataset.temp,
                        backgroundColor: 'rgba(245, 158, 11, 0.25)',
                        borderColor: '#f59e0b',
                        borderWidth: 1.5,
                        borderRadius: 6,
                        yAxisID: 'yTemp'
                    },
                    {
                        type: 'line',
                        label: 'Battery Volts (V)',
                        data: dataset.volt,
                        borderColor: '#ef4444',
                        borderWidth: 2.5,
                        tension: 0.3,
                        yAxisID: 'yVolt'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { labels: { color: '#9ca3af', font: { family: 'Outfit' } } }
                },
                scales: {
                    x: { grid: { color: 'rgba(255,255,255,0.03)' }, ticks: { color: '#9ca3af' } },
                    yTemp: {
                        type: 'linear',
                        position: 'left',
                        grid: { color: 'rgba(255,255,255,0.03)' },
                        ticks: { color: '#f59e0b' }
                    },
                    yVolt: {
                        type: 'linear',
                        position: 'right',
                        grid: { drawOnChartArea: false },
                        ticks: { color: '#ef4444' }
                    }
                }
            }
        });

        // Chart 4: Regen Energy
        state.charts.regen = new Chart(ctx4, {
            type: 'bar',
            data: {
                labels: dataset.labels,
                datasets: [{
                    label: 'Regenerative Recovery (kWh)',
                    data: dataset.regen,
                    backgroundColor: 'rgba(16, 185, 129, 0.25)',
                    borderColor: '#10b981',
                    borderWidth: 1.5,
                    borderRadius: 6
                }]
            },
            options: getChartOptions('kWh')
        });
    }

    function getChartOptions(yLabel) {
        return {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: '#9ca3af', font: { family: 'Outfit' } } }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.03)' },
                    ticks: { color: '#9ca3af', font: { family: 'Inter' } }
                },
                y: {
                    grid: { color: 'rgba(255, 255, 255, 0.03)' },
                    ticks: { color: '#9ca3af', font: { family: 'Inter' } }
                }
            }
        };
    }

    function updateCharts(period) {
        const dataset = tripDataPeriod[period];
        
        // Update Chart 1
        state.charts.efficiency.data.labels = dataset.labels;
        state.charts.efficiency.data.datasets[0].data = dataset.efficiency;
        state.charts.efficiency.update();

        // Update Chart 2
        state.charts.speedRpm.data.labels = dataset.labels;
        state.charts.speedRpm.data.datasets[0].data = dataset.avgSpeed;
        state.charts.speedRpm.data.datasets[1].data = dataset.rpm;
        state.charts.speedRpm.update();

        // Update Chart 3
        state.charts.tempVolt.data.labels = dataset.labels;
        state.charts.tempVolt.data.datasets[0].data = dataset.temp;
        state.charts.tempVolt.data.datasets[1].data = dataset.volt;
        state.charts.tempVolt.update();

        // Update Chart 4
        state.charts.regen.data.labels = dataset.labels;
        state.charts.regen.data.datasets[0].data = dataset.regen;
        state.charts.regen.update();
    }

    // Attach chart period filter buttons
    const filterPills = document.querySelectorAll('.filter-pill');
    filterPills.forEach(pill => {
        pill.addEventListener('click', () => {
            filterPills.forEach(p => p.classList.remove('active'));
            pill.classList.add('active');
            const period = pill.getAttribute('data-period');
            updateCharts(period);
        });
    });

    // -------------------------------------------------------------
    // 15. VOICE ASSISTANT CHAT LOGIC (CONVERSATIONAL ENGINE)
    // -------------------------------------------------------------
    elements.voiceTrigger.addEventListener('click', () => {
        elements.voiceChatPanel.classList.toggle('active');
    });

    elements.voiceCloseBtn.addEventListener('click', () => {
        elements.voiceChatPanel.classList.remove('active');
    });

    function postBotSpeech(text) {
        // Typing indicator layout
        const botBubble = document.createElement('div');
        botBubble.className = 'chat-msg bot';
        botBubble.innerHTML = `<span class="typing-indicator"><span></span><span></span><span></span></span>`;
        elements.voiceChatBody.appendChild(botBubble);
        elements.voiceChatBody.scrollTop = elements.voiceChatBody.scrollHeight;

        setTimeout(() => {
            botBubble.innerHTML = `<p>${text}</p>`;
            elements.voiceChatBody.scrollTop = elements.voiceChatBody.scrollHeight;
        }, 1200);
    }

    function postUserSpeech(text) {
        const userBubble = document.createElement('div');
        userBubble.className = 'chat-msg user';
        userBubble.innerHTML = `<p>${text}</p>`;
        elements.voiceChatBody.appendChild(userBubble);
        elements.voiceChatBody.scrollTop = elements.voiceChatBody.scrollHeight;
    }

    function processVoiceRequest(query) {
        postUserSpeech(query);

        // Generate response matching simulated vehicle status
        setTimeout(() => {
            let response = "";
            const lowerQuery = query.toLowerCase();

            if (lowerQuery.includes('battery') || lowerQuery.includes('volt')) {
                if (state.activeFault === 'battery') {
                    response = "Warning! Nexon's 12V lead battery drops critical low voltage. Present reading shows 11.2V. Recommended immediate swap to prevent roadside failure.";
                } else if (state.activeFault === 'alternator') {
                    response = "Caution. The engine alternator generator reports irregular charging waveforms. Voltage ripples swing between 12.1V and 14.8V.";
                } else {
                    response = "Your Nexon's 12V battery health is excellent. Present reading stands at 13.9V, which is well within normal bounds.";
                }
            } else if (lowerQuery.includes('engine light') || lowerQuery.includes('dtc') || lowerQuery.includes('fault') || lowerQuery.includes('why is my engine')) {
                if (state.activeFault) {
                    const codeDetails = dtcDatabase[state.activeFault];
                    response = `Your engine malfunction indicator light is active due to fault code <strong>${codeDetails.code}</strong>: ${codeDetails.desc}. Causes usually include: ${codeDetails.causes.slice(0, 2).join(', ')}. Estimated repair range: ${codeDetails.cost}. Safe to drive? ${codeDetails.canDrive}.`;
                } else {
                    response = "All engine indicators are clear. The OBD-II link reports a healthy status. Health score: 96/100.";
                }
            } else if (lowerQuery.includes('safe') || lowerQuery.includes('continue driving')) {
                if (state.activeFault) {
                    const details = dtcDatabase[state.activeFault];
                    if (details.canDrive === 'NO') {
                        response = `No! Driving with code ${details.code} (${details.desc}) is highly unsafe and can lead to immediate engine damage. Please pull over safely.`;
                    } else {
                        response = `Yes, but with caution. Fault code ${details.code} is active. You can drive to an authorized service workshop, but avoid heavy acceleration.`;
                    }
                } else {
                    response = "Absolutely! DriveSense AI reports that the Nexon EV powertrain is fully safe to drive. Score: 96/100.";
                }
            } else if (lowerQuery.includes('coolant') || lowerQuery.includes('temperature')) {
                if (state.activeFault === 'coolant') {
                    response = "Critical overtemperature event! Radiator coolant exceeds safe parameters (114°C). Please stop the vehicle immediately.";
                } else {
                    response = "Coolant sensor readings are completely normal at 88°C, and engine core stays around 91°C.";
                }
            } else {
                response = "I can read diagnostic data streams. Ask me about: 'Is the vehicle safe to drive?', 'Why is my engine light on?', or 'Battery Health?'.";
            }

            postBotSpeech(response);
        }, 300);
    }

    // Input handlers
    elements.voiceSendBtn.addEventListener('click', () => {
        const text = elements.voiceChatInput.value.trim();
        if (text) {
            processVoiceRequest(text);
            elements.voiceChatInput.value = '';
        }
    });

    elements.voiceChatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            const text = elements.voiceChatInput.value.trim();
            if (text) {
                processVoiceRequest(text);
                elements.voiceChatInput.value = '';
            }
        }
    });

    // Quick chips selector click handlers
    elements.voiceQuickChips.addEventListener('click', (e) => {
        const chip = e.target.closest('.quick-chip-btn');
        if (chip) {
            const query = chip.getAttribute('data-query');
            processVoiceRequest(query);
        }
    });

    // -------------------------------------------------------------
    // 16. TAB NAVIGATION EVENTS HANDLER
    // -------------------------------------------------------------
    function switchTab(targetId) {
        state.currentTab = targetId;
        
        // Navigation visual toggle
        elements.navItems.forEach(item => {
            if (item.getAttribute('data-target') === targetId) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });

        // Hide/Show page divs
        elements.pageViews.forEach(view => {
            if (view.id === `page-${targetId}`) {
                view.classList.add('active');
            } else {
                view.classList.remove('active');
            }
        });

        // Page title renaming
        const titleMap = {
            'dashboard': 'Dashboard',
            'agentic-ai': 'AI Reasoning Engine',
            'trips': 'Trips Activity Analytics',
            'service': 'Authorized Maintenance Service',
            'settings': 'System Settings'
        };
        elements.pageTitle.innerText = titleMap[targetId];

        // Trigger heavy render only when tab matches
        if (targetId === 'trips') {
            // Give browser time to display display:block before rendering charts
            setTimeout(() => {
                if (!state.charts.efficiency) {
                    initCharts();
                } else {
                    updateCharts('daily');
                }
            }, 50);
        }
    }

    elements.navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const target = item.getAttribute('data-target');
            switchTab(target);
        });
    });

    // -------------------------------------------------------------
    // 17. SERVICE BOOKING INTERACTION
    // -------------------------------------------------------------
    elements.bookServiceBtn.addEventListener('click', () => {
        showBookingToast();
    });

    elements.serviceCenterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const center = btn.getAttribute('data-center');
            elements.bookServiceBtn.innerHTML = `<i data-lucide="calendar"></i> Book inspection at ${center}`;
            lucide.createIcons();
            
            // Scroll up to main booking
            elements.serviceCountdownText.scrollIntoView({ behavior: 'smooth' });
        });
    });

    // Settings listeners to toggle dashboard latency representation
    elements.settingOffline.addEventListener('change', () => {
        const isOffline = elements.settingOffline.checked;
        const offlinePill = document.querySelector('.edge-stat-pill.success');
        
        if (isOffline) {
            offlinePill.querySelector('.pill-val').innerText = 'Enabled';
            offlinePill.className = 'edge-stat-pill success';
            elements.edgeLatency.innerText = state.activeFault ? '18ms' : '12ms';
        } else {
            offlinePill.querySelector('.pill-val').innerText = 'Disabled';
            offlinePill.className = 'edge-stat-pill';
            // Cloud routing raises latency representation
            elements.edgeLatency.innerText = state.activeFault ? '84ms' : '65ms';
        }
    });

    // -------------------------------------------------------------
    // 18. FLOATING BACKGROUND DUST PARTICLES
    // -------------------------------------------------------------
    function initParticles() {
        const canvas = elements.bgCanvas;
        const ctx = canvas.getContext('2d');
        let particles = [];

        function resizeCanvas() {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        }

        window.addEventListener('resize', resizeCanvas);
        resizeCanvas();

        class Particle {
            constructor() {
                this.x = Math.random() * canvas.width;
                this.y = Math.random() * canvas.height;
                this.size = Math.random() * 1.5 + 0.5;
                this.speedX = (Math.random() - 0.5) * 0.2;
                this.speedY = (Math.random() - 0.5) * 0.2;
                this.alpha = Math.random() * 0.5 + 0.15;
            }

            update() {
                this.x += this.speedX;
                this.y += this.speedY;

                // Wrap-around edges
                if (this.x < 0) this.x = canvas.width;
                if (this.x > canvas.width) this.x = 0;
                if (this.y < 0) this.y = canvas.height;
                if (this.y > canvas.height) this.y = 0;
            }

            draw() {
                ctx.save();
                ctx.globalAlpha = this.alpha;
                ctx.fillStyle = '#22d3ee';
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }

        // Spawn 40 particles
        for (let i = 0; i < 40; i++) {
            particles.push(new Particle());
        }

        function animate() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            particles.forEach(p => {
                p.update();
                p.draw();
            });
            requestAnimationFrame(animate);
        }

        animate();
    }

    // -------------------------------------------------------------
    // 19. APP INITIAL LOAD EXECUTIONS
    // -------------------------------------------------------------
    initParticles();
    renderSensors();
    updateHealthScoreDisplay();
    renderAIInsights();
    renderTimeline();
    renderDTC();
    renderNotifications();
});
