/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { fileURLToPath } from "url";
import { AppData, Invoice, Customer, Payment, ShopSettings } from "./src/types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_FILE = path.join(process.cwd(), "db.json");

// Define high-quality default sample data for retail billing
const DEFAULT_SETTINGS: ShopSettings = {
  shopName: "Apex Digital Solutions",
  shopAddress: "Suite 402, Tech Hub, Sector V, Salt Lake",
  shopPhone: "+91 98765 43210",
  shopEmail: "billing@apexdigital.com",
  gstin: "19AAACA1234N1Z2",
  stateName: "West Bengal",
  termsAndConditions: "1. All goods sold are non-refundable.\n2. Interest @ 18% p.a. will be charged if payment is not made within due date.\n3. Warranty claims are subject to manufacturer terms.",
  invoicePrefix: "ADX"
};

const DEFAULT_CUSTOMERS: Customer[] = [
  {
    id: "cust-1",
    name: "Subhash Bose Electronics",
    email: "subhash.bose@gmail.com",
    phone: "98300 23456",
    address: "12 Chowringhee Road, Kolkata",
    gstin: "19BBBCD2233M1ZD",
    state: "West Bengal",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: "cust-2",
    name: "Narmada Retail Mart",
    email: "procurement@narmada.in",
    phone: "88990 12345",
    address: "H.No 45/B, Scheme No. 54, Indore",
    gstin: "23CCCDC3344K1ZE",
    state: "Madhya Pradesh",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: "cust-3",
    name: "Suresh Kumar",
    email: "suresh.kumar@yahoo.com",
    phone: "91122 33445",
    address: "M-14, Kasturba Gandhi Marg, New Delhi",
    state: "Delhi",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

const DEFAULT_INVOICES: Invoice[] = [
  {
    id: "inv-1",
    invoiceNumber: "ADX/2026-001",
    date: "2026-05-15",
    dueDate: "2026-06-15",
    customerId: "cust-1",
    customerDetails: {
      name: "Subhash Bose Electronics",
      phone: "98300 23456",
      email: "subhash.bose@gmail.com",
      address: "12 Chowringhee Road, Kolkata",
      gstin: "19BBBCD2233M1ZD",
      state: "West Bengal"
    },
    items: [
      {
        id: "item-1",
        name: "Dell UltraSharp 27\" Hub Monitor",
        hsnCode: "84713010",
        quantity: 2,
        price: 24500,
        gstRate: 18,
        discount: 5, // 5% discount
        totalBeforeGst: 46550, // (2 * 24500) * 0.95
        gstAmount: 8379, // 18% of 46550
        totalAmount: 54929
      },
      {
        id: "item-2",
        name: "Logitech MX Master 3S Wireless Mouse",
        hsnCode: "84716060",
        quantity: 3,
        price: 8500,
        gstRate: 18,
        discount: 0,
        totalBeforeGst: 25500,
        gstAmount: 4590,
        totalAmount: 30090
      }
    ],
    subtotal: 74500, // (2*24500) + (3*8500) = 49000 + 25500
    discountType: "percentage",
    discountValue: 0,
    discountAmount: 0,
    gstType: "CGST_SGST", // Same state (West Bengal)
    cgstAmount: 6484.5, // 12969 / 2
    sgstAmount: 6484.5, // 12969 / 2
    igstAmount: 0,
    totalGst: 12969,
    total: 85019, // (46550 + 25500) + 12969
    status: "paid",
    amountPaid: 85019,
    notes: "Thank you for shopping with us! Standard 3 year warranty on Monitor, 1 year on Mouse.",
    createdAt: "2026-05-15T10:00:00Z",
    updatedAt: "2026-05-15T11:30:00Z"
  },
  {
    id: "inv-2",
    invoiceNumber: "ADX/2026-002",
    date: "2026-05-20",
    dueDate: "2026-06-20",
    customerId: "cust-2",
    customerDetails: {
      name: "Narmada Retail Mart",
      phone: "88990 12345",
      email: "procurement@narmada.in",
      address: "H.No 45/B, Scheme No. 54, Indore",
      gstin: "23CCCDC3344K1ZE",
      state: "Madhya Pradesh"
    },
    items: [
      {
        id: "item-3",
        name: "Lenovo ThinkPad E14 Laptop",
        hsnCode: "84713020",
        quantity: 1,
        price: 52000,
        gstRate: 18,
        discount: 0,
        totalBeforeGst: 52000,
        gstAmount: 9360,
        totalAmount: 61360
      },
      {
        id: "item-4",
        name: "TP-Link AX1800 Wi-Fi 6 Router",
        hsnCode: "85176290",
        quantity: 2,
        price: 4200,
        gstRate: 12,
        discount: 10, // 10% discount
        totalBeforeGst: 7560, // 8400 * 0.9 = 7560
        gstAmount: 907.2, // 12% of 7560
        totalAmount: 8467.2
      }
    ],
    subtotal: 60400, // 52000 + 8400
    discountType: "percentage",
    discountValue: 0,
    discountAmount: 0,
    gstType: "IGST", // Out of state (MP to WB)
    cgstAmount: 0,
    sgstAmount: 0,
    igstAmount: 10267.2,
    totalGst: 10267.2,
    total: 69827.2, // (52000 + 7560) + 10267.2
    status: "partially_paid",
    amountPaid: 35000,
    notes: "Payment of INR 35,000 received via UPI on May 21st.",
    createdAt: "2026-05-20T14:30:00Z",
    updatedAt: "2026-05-21T09:15:00Z"
  },
  {
    id: "inv-3",
    invoiceNumber: "ADX/2026-003",
    date: "2026-05-28",
    dueDate: "2026-06-10",
    customerId: "cust-3",
    customerDetails: {
      name: "Suresh Kumar",
      phone: "91122 33445",
      address: "M-14, Kasturba Gandhi Marg, New Delhi",
      state: "Delhi"
    },
    items: [
      {
        id: "item-5",
        name: "Sony WH-1000XM5 ANC Headphones",
        hsnCode: "85183000",
        quantity: 1,
        price: 26999,
        gstRate: 18,
        discount: 0,
        totalBeforeGst: 26999,
        gstAmount: 4859.82,
        totalAmount: 31858.82
      }
    ],
    subtotal: 26999,
    discountType: "fixed",
    discountValue: 1000,
    discountAmount: 1000, // flat 1000 INR discount
    gstType: "IGST", // Out of state (Delhi)
    cgstAmount: 0,
    sgstAmount: 0,
    igstAmount: 4679.82, // 18% of (26999 - 1000 = 25999) = 4679.82
    totalGst: 4679.82,
    total: 30678.82, // 25999 + 4679.82
    status: "unpaid",
    amountPaid: 0,
    notes: "",
    createdAt: "2026-05-28T08:00:00Z",
    updatedAt: "2026-05-28T08:00:00Z"
  }
];

const DEFAULT_PAYMENTS: Payment[] = [
  {
    id: "pay-1",
    invoiceId: "inv-1",
    invoiceNumber: "ADX/2026-001",
    customerId: "cust-1",
    customerName: "Subhash Bose Electronics",
    amount: 85019,
    date: "2026-05-15",
    paymentMethod: "bank_transfer",
    referenceNo: "NEFT4127814917",
    notes: "Total invoice cleared."
  },
  {
    id: "pay-2",
    invoiceId: "inv-2",
    invoiceNumber: "ADX/2026-002",
    customerId: "cust-2",
    customerName: "Narmada Retail Mart",
    amount: 35000,
    date: "2026-05-21",
    paymentMethod: "upi",
    referenceNo: "UPI99321288921",
    notes: "Advance installment"
  }
];

const DEFAULT_DB: AppData = {
  invoices: DEFAULT_INVOICES,
  customers: DEFAULT_CUSTOMERS,
  payments: DEFAULT_PAYMENTS,
  settings: DEFAULT_SETTINGS
};

// Database helper functions
function loadDB(): AppData {
  try {
    if (fs.existsSync(DB_FILE)) {
      const dataStr = fs.readFileSync(DB_FILE, "utf-8");
      const db = JSON.parse(dataStr);
      // Basic structures check
      if (db.invoices && db.customers && db.payments && db.settings) {
        return db;
      }
    }
  } catch (error) {
    console.error("Failed to load local DB, fallback to default", error);
  }
  
  // Save default DB on first startup
  saveDB(DEFAULT_DB);
  return DEFAULT_DB;
}

function saveDB(data: AppData) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf-8");
  } catch (error) {
    console.error("Failed to write local DB", error);
  }
}

// Ensure database file is generated
let database = loadDB();

const app = express();
app.use(express.json());

// API Endpoints

// 1. Fetch entire state
app.get("/api/all", (req, res) => {
  res.json(database);
});

// 2. Customers
app.get("/api/customers", (req, res) => {
  res.json(database.customers);
});

app.post("/api/customers", (req, res) => {
  const customer: Customer = req.body;
  if (!customer.name) {
    return res.status(400).json({ error: "Customer Name is required" });
  }
  const newCust: Customer = {
    ...customer,
    id: customer.id || `cust-${Date.now()}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  database.customers.unshift(newCust); // Add to beginning of list
  saveDB(database);
  res.status(201).json(newCust);
});

app.put("/api/customers/:id", (req, res) => {
  const { id } = req.params;
  const updatedCustData = req.body;
  const idx = database.customers.findIndex(c => c.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: "Customer not found" });
  }

  const updatedCust: Customer = {
    ...database.customers[idx],
    ...updatedCustData,
    id, // preserve ID
    updatedAt: new Date().toISOString()
  };

  database.customers[idx] = updatedCust;

  // Also update customerDetails inside active invoices that aren't paid
  database.invoices = database.invoices.map(inv => {
    if (inv.customerId === id) {
      return {
        ...inv,
        customerDetails: {
          name: updatedCust.name,
          phone: updatedCust.phone,
          email: updatedCust.email,
          address: updatedCust.address,
          gstin: updatedCust.gstin,
          state: updatedCust.state
        }
      };
    }
    return inv;
  });

  saveDB(database);
  res.json(updatedCust);
});

app.delete("/api/customers/:id", (req, res) => {
  const { id } = req.params;
  database.customers = database.customers.filter(c => c.id !== id);
  saveDB(database);
  res.json({ success: true, id });
});


// 3. Invoices
app.get("/api/invoices", (req, res) => {
  res.json(database.invoices);
});

app.post("/api/invoices", (req, res) => {
  const invoice: Invoice = req.body;
  if (!invoice.customerId || !invoice.items || invoice.items.length === 0) {
    return res.status(400).json({ error: "Customer and at least one item are required" });
  }

  // Pre-generate ID and invoice numbers if empty
  const id = invoice.id || `inv-${Date.now()}`;
  
  const prefix = database.settings.invoicePrefix || "INV";
  const sequentialNum = String(database.invoices.length + 1).padStart(3, "0");
  const yearSuffix = new Date().getFullYear();
  const invoiceNumber = invoice.invoiceNumber || `${prefix}/${yearSuffix}-${sequentialNum}`;

  const finalInvoice: Invoice = {
    ...invoice,
    id,
    invoiceNumber,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  database.invoices.unshift(finalInvoice);
  saveDB(database);
  res.status(201).json(finalInvoice);
});

app.put("/api/invoices/:id", (req, res) => {
  const { id } = req.params;
  const updatedInvoiceData = req.body;
  const idx = database.invoices.findIndex(inv => inv.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: "Invoice not found" });
  }

  // Calculate if payment boundaries changed
  const updatedInvoice: Invoice = {
    ...database.invoices[idx],
    ...updatedInvoiceData,
    id, // preserve ID
    updatedAt: new Date().toISOString()
  };

  database.invoices[idx] = updatedInvoice;
  saveDB(database);
  res.json(updatedInvoice);
});

app.delete("/api/invoices/:id", (req, res) => {
  const { id } = req.params;
  database.invoices = database.invoices.filter(inv => inv.id !== id);
  // Also clean up associated payment entries
  database.payments = database.payments.filter(pay => pay.invoiceId !== id);
  saveDB(database);
  res.json({ success: true, id });
});


// 4. Payments
app.get("/api/payments", (req, res) => {
  res.json(database.payments);
});

// Record a Payment
app.post("/api/payments", (req, res) => {
  const payment: Payment = req.body;
  if (!payment.invoiceId || !payment.amount || payment.amount <= 0) {
    return res.status(400).json({ error: "Invoice ID and Positive Amount required" });
  }

  const invoiceIdx = database.invoices.findIndex(inv => inv.id === payment.invoiceId);
  if (invoiceIdx === -1) {
    return res.status(404).json({ error: "Invoice not found" });
  }

  const invoice = database.invoices[invoiceIdx];
  const customer = database.customers.find(c => c.id === invoice.customerId);

  const newPayment: Payment = {
    ...payment,
    id: payment.id || `pay-${Date.now()}`,
    invoiceNumber: invoice.invoiceNumber,
    customerId: invoice.customerId,
    customerName: customer ? customer.name : (invoice.customerDetails?.name || "Walk-in Customer"),
    date: payment.date || new Date().toISOString().split("T")[0]
  };

  // Update payment amount inside the Invoice
  const newAmountPaid = Number((invoice.amountPaid + payment.amount).toFixed(2));
  invoice.amountPaid = newAmountPaid;

  // Determine status automatically
  if (invoice.amountPaid >= invoice.total - 0.05) { // Floating point correction
    invoice.status = "paid";
  } else if (invoice.amountPaid > 0) {
    invoice.status = "partially_paid";
  } else {
    // Check if due date has passed for overdue state
    const due = new Date(invoice.dueDate).getTime();
    const now = Date.now();
    invoice.status = now > due ? "overdue" : "unpaid";
  }
  invoice.updatedAt = new Date().toISOString();

  database.payments.unshift(newPayment);
  saveDB(database);
  res.status(201).json({ payment: newPayment, updatedInvoice: invoice });
});


// 5. Settings update
app.get("/api/settings", (req, res) => {
  res.json(database.settings);
});

app.post("/api/settings", (req, res) => {
  const newSettings: ShopSettings = req.body;
  if (!newSettings.shopName) {
    return res.status(400).json({ error: "Shop Name is required" });
  }
  database.settings = {
    ...database.settings,
    ...newSettings
  };
  saveDB(database);
  res.json(database.settings);
});


// Configure development vs production routing
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // For Express v4, * is correct
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const PORT = 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server starting on port ${PORT}`);
  });
}

startServer();
