"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AVAILABLE_TMS_MODULES } from "@/lib/tms-modules";
import "./landing.css";

const TOTAL_MODULES = AVAILABLE_TMS_MODULES.length;

const SIDEBAR_VIEWS = [
  {
    id: "dashboard",
    label: "Dashboard",
    url: "app.tmscloud.in/admin",
    kpis: [
      { label: "LRs Today", value: "148" },
      { label: "Live Trucks", value: "34" },
      { label: "e-POD", value: "96.4%" },
    ],
    rows: [
      { id: "JPR/LR/0412", route: "Jaipur → Mumbai", plate: "RJ14-GC-5521", amt: "₹48,500", status: "IN TRANSIT", pillClass: "pt" },
      { id: "JPR/LR/0411", route: "Jaipur → Delhi", plate: "RJ14-GB-2208", amt: "₹18,200", status: "DELIVERED", pillClass: "pd" },
      { id: "JPR/LR/0410", route: "Jaipur → Ahmedabad", plate: "RJ19-GA-7314", amt: "₹31,750", status: "LOADING", pillClass: "pl" },
    ],
  },
  {
    id: "lrs",
    label: "Bookings & LR",
    url: "app.tmscloud.in/admin/lrs",
    kpis: [
      { label: "4-Copy PDF", value: "Ready" },
      { label: "WhatsApp", value: "1-Click" },
      { label: "TBB / To-Pay", value: "₹9.8L" },
    ],
    rows: [
      { id: "DEL/LR/0889", route: "Delhi → Surat", plate: "HR26-DA-8398", amt: "₹36,200", status: "4-COPY PDF", pillClass: "pd" },
      { id: "MUM/LR/0217", route: "Bhiwandi → Pune", plate: "MH04-DK-1920", amt: "₹18,900", status: "SENT WA", pillClass: "pt" },
      { id: "JPR/BK/0104", route: "Jaipur → Indore", plate: "RJ14-TR-4402", amt: "₹29,400", status: "BOOKED", pillClass: "pl" },
    ],
  },
  {
    id: "kyc",
    label: "Live KYC",
    url: "app.tmscloud.in/admin/fleet",
    kpis: [
      { label: "GSTIN", value: "Mod-36" },
      { label: "Sarathi DL", value: "HMV OK" },
      { label: "VAHAN RC", value: "Active" },
    ],
    rows: [
      { id: "08AABCU9603R1ZM", route: "GSTIN • Rajasthan", plate: "AABCU9603R", amt: "Active", status: "VERIFIED", pillClass: "pd" },
      { id: "KA0120190000841", route: "Sarathi DL • HGMV", plate: "RTO KA-01", amt: "2029", status: "VALID DL", pillClass: "pt" },
      { id: "HDFC0001234", route: "Penny Drop Bank", plate: "A/C ••6789", amt: "Matched", status: "VERIFIED", pillClass: "pd" },
    ],
  },
  {
    id: "billing",
    label: "GST Billing",
    url: "app.tmscloud.in/admin/accounts",
    kpis: [
      { label: "Billed MTD", value: "₹48.6L" },
      { label: "194C TDS", value: "Tracked" },
      { label: "GSTR-1", value: "Ready" },
    ],
    rows: [
      { id: "INV/26-27/0194", route: "Bharat Steel Pipes", plate: "RCM 5%", amt: "₹1,42,000", status: "PAID", pillClass: "pd" },
      { id: "INV/26-27/0195", route: "Metro Infra Ltd", plate: "FWD 12%", amt: "₹88,400", status: "PARTIAL", pillClass: "pl" },
      { id: "INV/26-27/0196", route: "Apex Cement Corp", plate: "TBB 30D", amt: "₹2,15,000", status: "SENT WA", pillClass: "pt" },
    ],
  },
];

const MODULE_GROUPS = {
  "Operations & Bilty": [
    "Bookings|LR entry in seconds",
    "4-Copy QR LR/Bilty|PDF with QR",
    "E-Way Bill & Part-B|Expiry countdown + alerts",
    "Detention & Halting|Auto-bill to Invoice/LHA",
    "Global Tracking ID|Unique TMS 10-digit ID",
    "WhatsApp Share|Live tracking link",
    "Trip Manifests|Load and dispatch",
    "PTL Godown Stock|Branch bay & aging",
    "Physical POD Courier|AWB & client ack",
    "Branch Transfers|Hub to hub",
    "Consignor & Consignee|Full Quick-Add master",
    "Rate Cards|Per party, per route",
    "e-POD Upload|Proof of delivery",
    "Public Bilty Tracking|/track by ID or LR",
    `Role & Page Control|${TOTAL_MODULES} modules + Solo Owner`,
  ],
  "Fleet & Workshop": [
    "Vehicle Master|Trucks and documents",
    "Vehicle Loans & EMIs|Schedule + Email alerts",
    "Labour & Hamal|No-login haziri & payouts",
    "Driver Running Khata|Advance & cash ledger",
    "Traffic E-Challans|Pending fine tracker",
    "Fuel KM/L|Mileage per truck",
    "Tire Axle 360°|Position-wise life",
    "Preventive Maintenance|Service reminders",
    "Spare Parts|Low-stock alerts",
    "Workshop Jobs|Repairs and cost",
    "Driver Bhatta Payroll|Trip-based pay",
    "Direct Trip Expenses|Toll, fuel, repair",
    "Vehicle 360° P&L|Profit per truck",
    "Market Vehicle Hire|Broker loads & LHA",
  ],
  "GST Billing & Tax": [
    "GST E-Invoice (IRN/QR)|NIC IRN + QR on Tax Bill",
    "Credit & Debit Notes|GSTR-1 CDNR & Ledger sync",
    "Branch Daily Cashbook|Galla cash-in-hand register",
    "Company Net P&L|Overall profit & EMIs",
    "Party Credit Control|Auto limit & aging block",
    "Tally & Marg XML|1-click voucher export",
    "Forward 12% Invoices|GST freight bills",
    "RCM 5% Invoices|Reverse charge",
    "GSTR-1 Export|Filing ready",
    "Money Receipts|Payment records",
    "Section 194C TDS|Deduction tracking",
    "30/60/90 Aging|Overdue alerts",
    "Party Ledgers|Statements",
    "Office Expenses|Separate from trips",
  ],
  "Live Govt KYC": [
    "GSTIN Verify|Mod-36 + legal name",
    "PAN Verify|Name match",
    "Driving License|Sarathi HMV & expiry",
    "Vehicle & RC|VAHAN details",
    "Fitness & Insurance|Validity check",
    "PUC & Permit|Expiry alerts",
    "Bank Penny Drop|₹1 account check",
    "KYC Vault|Documents per party",
    "Expiry Alerts|Before it lapses",
  ],
};

export default function PublicLandingPage() {
  const router = useRouter();
  const [lrQuery, setLrQuery] = useState("");
  const [activeConsoleTab, setActiveConsoleTab] = useState("dashboard");
  const [activeModuleTab, setActiveModuleTab] = useState("Operations & Bilty");
  const [permToggles, setPermToggles] = useState({
    "Office Expenses": true,
    "Direct Trip Expenses": false,
    Invoices: true,
    Ledgers: false,
  });

  const currentView = SIDEBAR_VIEWS.find((v) => v.id === activeConsoleTab) || SIDEBAR_VIEWS[0];
  const moduleKeys = Object.keys(MODULE_GROUPS);

  const handleTrackSubmit = (e) => {
    e.preventDefault();
    const q = lrQuery.trim();
    router.push(q ? `/track?lr=${encodeURIComponent(q)}` : "/track");
  };

  return (
    <div className="tms-landing">
      <nav className="tms-nav">
        <div className="w">
          <Link className="logo" href="#top">
            <img
              src="/logo.png"
              alt="TMS Cloud"
              style={{ width: 38, height: 38, borderRadius: 10, objectFit: "cover" }}
            />
            <span>
              TMS Cloud<small>Transport SaaS OS</small>
            </span>
          </Link>
          <div className="links">
            <a href="#why">Why Us</a>
            <a href="#modules">{TOTAL_MODULES} Modules</a>
            <a href="#portals">5 Portals</a>
            <a href="#pricing">Pricing</a>
            <Link href="/track">Track Bilty</Link>
          </div>
          <Link className="btn bg" href="/login">
            Sign In
          </Link>
          <Link className="btn bp" href="/register">
            Start 14-Day Free Trial
          </Link>
        </div>
      </nav>

      <header className="hero" id="top">
        <div className="w hg">
          <div>
            <span className="badge">
              {TOTAL_MODULES} Granular Modules • 5 Dedicated Portals • Live VAHAN, DL, GST &amp; Bank KYC
            </span>
            <h1>India’s Modern Multi-Branch Road Transport &amp; Fleet Cloud</h1>
            <p className="sub">
              Manage Bookings, 4-Copy QR LR/Bilty PDF + Unique Tracking ID, Trip Manifests,
              Loans &amp; EMI Alerts, Company &amp; Fleet 360° P&amp;L, GST/GSTR-1 Billing, and
              real-time Govt KYC from one cloud workspace.
            </p>
            <form className="track" onSubmit={handleTrackSubmit}>
              <input
                value={lrQuery}
                onChange={(e) => setLrQuery(e.target.value)}
                placeholder="Enter Tracking ID (TMS...) or LR #"
                aria-label="Tracking ID or LR number"
              />
              <button type="submit" className="btn bp">
                Track Bilty
              </button>
            </form>
            <Link className="btn bp cta" href="/register">
              Launch Free 14-Day Trial
            </Link>
          </div>

          <div className="stage">
            <div className="frame">
              <div className="bar">
                <i></i>
                <i></i>
                <i></i>
                <span>{currentView.url}</span>
              </div>
              <div className="app">
                <div className="side">
                  {SIDEBAR_VIEWS.map((view) => (
                    <button
                      key={view.id}
                      type="button"
                      className={activeConsoleTab === view.id ? "on" : ""}
                      onClick={() => setActiveConsoleTab(view.id)}
                    >
                      {view.label}
                    </button>
                  ))}
                  <button type="button" onClick={() => setActiveConsoleTab("billing")}>
                    Fleet P&amp;L
                  </button>
                  <button type="button" onClick={() => setActiveConsoleTab("lrs")}>
                    Manifests
                  </button>
                </div>
                <div className="main">
                  <div className="kpis">
                    {currentView.kpis.map((k) => (
                      <div className="kpi" key={k.label}>
                        <small>{k.label}</small>
                        <strong>{k.value}</strong>
                      </div>
                    ))}
                  </div>
                  <svg className="map" viewBox="0 0 520 250" aria-label="Live truck routes">
                    <defs>
                      <pattern id="g" width="26" height="26" patternUnits="userSpaceOnUse">
                        <path d="M26 0H0V26" fill="none" stroke="#fff" strokeOpacity=".05" />
                      </pattern>
                    </defs>
                    <rect width="520" height="250" fill="url(#g)" />
                    <g fill="none" strokeWidth="2.5" strokeLinecap="round">
                      <path id="p1" d="M250 55C170 90 230 160 150 215" stroke="#2563eb" strokeDasharray="2 7" />
                      <path id="p2" d="M250 55C330 80 360 120 420 150" stroke="#06b6d4" strokeDasharray="2 7" />
                      <path id="p3" d="M250 55C240 100 190 120 105 130" stroke="#10b981" strokeDasharray="2 7" />
                    </g>
                    <g fill="#fff" fontSize="11" fontWeight="700">
                      <g fill="#2563eb">
                        <circle cx="250" cy="55" r="14" opacity=".25">
                          <animate attributeName="r" values="8;18;8" dur="2.4s" repeatCount="indefinite" />
                        </circle>
                      </g>
                      <circle cx="250" cy="55" r="6" />
                      <text x="262" y="50">Jaipur</text>
                      <circle cx="150" cy="215" r="5" />
                      <text x="162" y="225">Mumbai</text>
                      <circle cx="420" cy="150" r="5" />
                      <text x="380" y="175">Kolkata</text>
                      <circle cx="105" cy="130" r="5" />
                      <text x="60" y="118">Ahmedabad</text>
                    </g>
                    <g fontSize="15">
                      <text>
                        <animateMotion dur="7s" repeatCount="indefinite">
                          <mpath href="#p1" />
                        </animateMotion>
                        🚚
                      </text>
                      <text>
                        <animateMotion dur="9s" repeatCount="indefinite">
                          <mpath href="#p2" />
                        </animateMotion>
                        🚚
                      </text>
                      <text>
                        <animateMotion dur="6s" repeatCount="indefinite" keyPoints="1;0" keyTimes="0;1" calcMode="linear">
                          <mpath href="#p3" />
                        </animateMotion>
                        🚛
                      </text>
                    </g>
                  </svg>
                  <div className="rows">
                    {currentView.rows.map((r) => (
                      <div className="row" key={r.id}>
                        <b>{r.id}</b>
                        <span>{r.route}</span>
                        <span className="plate">{r.plate}</span>
                        <b>{r.amt}</b>
                        <span className={`pill ${r.pillClass}`}>{r.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="fl wa">
              <b>TMS Cloud</b>
              <br />
              Your goods are on the way 🚚
              <br />
              <u>/track?lr=JPR/LR/0412</u>
            </div>
            <div className="fl kyc">✓ RC, Fitness &amp; Insurance verified</div>
            <div className="fl slip" style={{ "--r": "-3deg" }}>
              <div className="qr"></div>
              <b>LR No. JPR/LR/0412</b>
              <br />
              Jaipur → Mumbai
              <br />
              Freight ₹48,500 • To-Pay
              <br />
              <small>Consignor copy • 1 of 4</small>
            </div>
          </div>
        </div>
      </header>

      <div className="tick" aria-hidden="true">
        <div className="tick-track">
          {[0, 1, 2, 3].map((copy) => (
            <div key={copy} className="tick-group">
              <span>Jaipur → Mumbai</span>
              <span>Delhi → Kolkata</span>
              <span>Ahmedabad → Pune</span>
              <span>Indore → Hyderabad</span>
              <span>Surat → Bengaluru</span>
              <span>Ludhiana → Jaipur</span>
            </div>
          ))}
        </div>
      </div>

      <section id="why">
        <div className="w">
          <h2>Why Transporters Replace Excel &amp; Tally</h2>
          <p className="lead">The LR, the truck, the tax and the proof of delivery in one system.</p>
          <div className="bento">
            <div className="card s4">
              <h3>30-Second 4-Copy LR/Bilty PDF &amp; 1-Click WhatsApp Share</h3>
              <p>Print once, send once. Your party gets the PDF and a live tracking link.</p>
              <div className="copies">
                <span>Consignor</span>
                <span>Consignee</span>
                <span>Driver</span>
                <span>Office</span>
              </div>
              <div className="pv">
                <div className="lr">
                  <div className="qr"></div>
                  <b>LR No. JPR/LR/0412</b>
                  <br />
                  Jaipur → Mumbai
                  <br />
                  <span className="plate">RJ14-GC-5521</span>
                  <br />
                  Freight ₹48,500 • To-Pay
                </div>
                <div className="chat">
                  LR JPR/LR/0412 booked ✓
                  <br />
                  Track live:
                  <br />
                  <u>/track?lr=JPR/LR/0412</u>
                </div>
              </div>
            </div>

            <div className="card s2 dk">
              <h3>5-in-1 Live Govt KYC Shield (Eko API Powered)</h3>
              <ul className="ck">
                <li>
                  <span>
                    <b>GSTIN</b>Mod-36 check + live legal name
                  </span>
                </li>
                <li>
                  <span>
                    <b>PAN Verification</b>Name match
                  </span>
                </li>
                <li>
                  <span>
                    <b>Driving License</b>Sarathi HMV &amp; expiry
                  </span>
                </li>
                <li>
                  <span>
                    <b>Vehicle &amp; RC</b>VAHAN fitness, insurance, PUC, permit
                  </span>
                </li>
                <li>
                  <span>
                    <b>Bank Account</b>₹1 penny drop
                  </span>
                </li>
              </ul>
            </div>

            <div className="card s2">
              <h3>{TOTAL_MODULES} Granular Per-Page Staff Permissions</h3>
              <p>Toggle every sidebar page, for every staff member.</p>
              <div className="tg">
                {Object.entries(permToggles).map(([label, enabled]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() =>
                      setPermToggles((prev) => ({ ...prev, [label]: !prev[label] }))
                    }
                  >
                    {label}
                    <i className={enabled ? "" : "off"} />
                  </button>
                ))}
              </div>
            </div>

            <div className="card s2">
              <h3>Zero TBB / To-Pay Revenue Leakage</h3>
              <p>RCM 5% &amp; Forward 12% GST invoices, money receipts, Section 194C TDS.</p>
              <div className="age">
                <div>
                  0–30
                  <span>
                    <i style={{ width: "70%" }} />
                  </span>
                  ₹4.2L
                </div>
                <div>
                  31–60
                  <span>
                    <i style={{ width: "42%" }} />
                  </span>
                  ₹2.1L
                </div>
                <div className="r">
                  61–90
                  <span>
                    <i style={{ width: "20%" }} />
                  </span>
                  ₹0.8L
                </div>
              </div>
              <div className="tags">
                <span>RCM 5%</span>
                <span>Forward 12%</span>
                <span>194C TDS</span>
              </div>
            </div>

            <div className="card s2">
              <h3>True Vehicle 360° P&amp;L &amp; Workshop</h3>
              <p>
                Fuel KM/L, tire axle 360°, preventive maintenance, spare parts, driver bhatta
                payroll.
              </p>
              <div className="bars">
                <i style={{ height: "50%" }} />
                <i style={{ height: "72%" }} />
                <i style={{ height: "60%" }} />
                <i className="n" style={{ height: "28%" }} />
                <i style={{ height: "88%" }} />
                <i style={{ height: "76%" }} />
              </div>
              <div className="pl2">
                <span className="plate">RJ14-GC-5521</span>
                <em>+₹62,400 this month</em>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="alt" id="modules">
        <div className="w">
          <h2>{TOTAL_MODULES} Modules, Grouped the Way Your Office Works</h2>
          <div className="tabs" role="tablist">
            {moduleKeys.map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={activeModuleTab === k}
                onClick={() => setActiveModuleTab(k)}
              >
                {k} ({MODULE_GROUPS[k].length})
              </button>
            ))}
          </div>
          <div className="mods" role="tabpanel">
            {MODULE_GROUPS[activeModuleTab].map((s) => {
              const [title, desc] = s.split("|");
              return (
                <div key={title}>
                  <span>
                    {title}
                    <small>{desc}</small>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="portals">
        <div className="w">
          <h2>5 Dedicated Portals, One Login Per Role</h2>
          <p className="lead">Everyone sees only what they need.</p>
          <div className="ports">
            <Link className="card" href="/admin">
              <span className="sign">/admin</span>
              <h3>Transporter HQ</h3>
              <p>Branches, bookings, fleet and staff control.</p>
            </Link>
            <Link className="card" href="/accountant">
              <span className="sign">/accountant</span>
              <h3>CA &amp; Billing Desk</h3>
              <p>GST invoices, GSTR-1, TDS and ledgers.</p>
            </Link>
            <Link className="card" href="/driver">
              <span className="sign">/driver</span>
              <h3>Driver Highway App</h3>
              <p>Trips, expenses, bhatta and e-POD upload.</p>
            </Link>
            <Link className="card" href="/portal">
              <span className="sign">/portal</span>
              <h3>Corporate Shipper Portal</h3>
              <p>Shipments, invoices and POD for customers.</p>
            </Link>
            <Link className="card" href="/vendor">
              <span className="sign">/vendor</span>
              <h3>Market Broker Portal</h3>
              <p>Hired-truck loads, advances and settlements.</p>
            </Link>
          </div>
        </div>
      </section>

      <section className="alt" id="pricing">
        <div className="w">
          <h2>Simple 3, 6 &amp; 12-Month Plans — Custom Features Per Client</h2>
          <p className="lead">
            No rigid feature tiers. Pick your duration and get the exact modules &amp; permissions
            your transport business needs.
          </p>
          <div className="price">
            <div className="card">
              <h3>14-Day Free Trial</h3>
              <div className="amt">
                ₹0<small>No credit card required</small>
              </div>
              <ul>
                <li>14 Days Validity</li>
                <li>All {TOTAL_MODULES} Modules (Custom Assigned)</li>
                <li>Custom Staff Roles / Solo Owner Mode</li>
                <li>Up to 20 Branches &amp; 100 Users</li>
                <li>All 5 Portals + Tally/Marg XML + Live KYC</li>
              </ul>
              <Link className="btn bo" href="/register?plan=TRIAL">
                Start Free Trial
              </Link>
            </div>
            <div className="card">
              <h3>3 Months Plan</h3>
              <div className="amt">
                ₹8,999<small>/ 3 months + 18% GST</small>
              </div>
              <ul>
                <li>90 Days Validity</li>
                <li>All {TOTAL_MODULES} Modules (Custom Assigned)</li>
                <li>Custom Staff Roles / Solo Owner Mode</li>
                <li>Up to 20 Branches &amp; 100 Users</li>
                <li>All 5 Portals + Tally/Marg XML + Live KYC</li>
              </ul>
              <Link className="btn bo" href="/register?plan=3_MONTHS">
                Choose 3 Months
              </Link>
            </div>
            <div className="card hot">
              <span className="pop">Most Popular</span>
              <h3>6 Months Plan</h3>
              <div className="amt">
                ₹15,999<small style={{ color: "#94a3b8" }}>/ 6 months + 18% GST</small>
              </div>
              <ul>
                <li>180 Days Validity</li>
                <li>All {TOTAL_MODULES} Modules (Custom Assigned)</li>
                <li>Custom Staff Roles / Solo Owner Mode</li>
                <li>Up to 20 Branches &amp; 100 Users</li>
                <li>All 5 Portals + Tally/Marg XML + Live KYC</li>
              </ul>
              <Link className="btn bp" href="/register?plan=6_MONTHS">
                Choose 6 Months
              </Link>
            </div>
            <div className="card">
              <h3>12 Months (1 Year)</h3>
              <div className="amt">
                ₹28,999<small>/ 1 year + 18% GST</small>
              </div>
              <ul>
                <li>365 Days Validity</li>
                <li>All {TOTAL_MODULES} Modules (Custom Assigned)</li>
                <li>Custom Staff Roles / Solo Owner Mode</li>
                <li>Up to 20 Branches &amp; 100 Users</li>
                <li>All 5 Portals + Tally/Marg XML + Live KYC</li>
              </ul>
              <Link className="btn bo" href="/register?plan=12_MONTHS">
                Choose 12 Months
              </Link>
            </div>
          </div>
          <p className="note">
            Instant Razorpay Checkout activation + Automated 18% GST Tax Invoice PDF (SAC 998314).
          </p>
        </div>
      </section>

      <section id="faq">
        <div className="w">
          <h2>Questions Transporters Ask</h2>
          <div style={{ marginTop: "30px" }}>
            <details>
              <summary>Can I try every module before paying?</summary>
              <p>
                Yes. The 14-day trial unlocks all {TOTAL_MODULES} modules with sample demo data in
                one click — including Vehicle Loans &amp; EMIs, Company Net P&amp;L, Godown Stock,
                and Driver Khata.
              </p>
            </details>
            <details>
              <summary>How does the WhatsApp LR share work?</summary>
              <p>
                Generate the 4-copy QR LR PDF, tap share, and your party gets the PDF plus a live
                /track link.
              </p>
            </details>
            <details>
              <summary>Is KYC verification live?</summary>
              <p>
                Yes. GSTIN, PAN, driving license, vehicle RC and bank accounts are checked against
                live sources.
              </p>
            </details>
            <details>
              <summary>How is GST handled on freight?</summary>
              <p>
                Forward 12% and RCM 5% invoices, money receipts, 194C TDS and GSTR-1 are built in.
              </p>
            </details>
            <details>
              <summary>How do I activate a paid plan?</summary>
              <p>
                Pay with Razorpay Checkout. The plan activates instantly and a GST tax invoice PDF
                is generated.
              </p>
            </details>
          </div>
        </div>
      </section>

      <section className="final">
        <div className="w">
          <h2>Run Your Transport Business on One Cloud</h2>
          <p>Start free for 14 days.</p>
          <div className="r">
            <Link className="btn bp" href="/register">
              Start 14-Day Free Trial
            </Link>
            <Link className="btn bg" href="/login">
              Sign In
            </Link>
          </div>
        </div>
      </section>

      <footer>
        <div className="w">
          <Link className="logo" href="#top">
            <i>TC</i>TMS Cloud
          </Link>
          <Link href="/track">Track Bilty</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/refund-policy">Refund Policy</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/login">Login</Link>
          <Link href="/super-admin/login">Super Admin</Link>
          <div className="copy">© 2026 TMS Cloud — Transport Operating System. Made in India.</div>
        </div>
      </footer>
    </div>
  );
}
