/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Customer, Invoice, Payment, ShopSettings, InvoiceStatus } from "./types.js";
import {
  LayoutDashboard,
  FileText,
  Users,
  CreditCard,
  Settings,
  Plus,
  Search,
  CheckCircle,
  Clock,
  ShieldAlert,
  IndianRupee,
  TrendingUp,
  AlertCircle,
  ChevronRight,
  Filter,
  Trash,
  UserPlus,
  Percent,
  Calendar
} from "lucide-react";

// Modals
import InvoiceDetail from "./components/InvoiceDetail.js";
import CustomerModal from "./components/CustomerModal.js";
import PaymentModal from "./components/PaymentModal.js";
import InvoiceCreator from "./components/InvoiceCreator.js";
import ShopSettingsModal from "./components/ShopSettingsModal.js";

// Animation context
import { motion, AnimatePresence } from "motion/react";

export default function App() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [settings, setSettings] = useState<ShopSettings | null>(null);
  
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"dashboard" | "invoices" | "customers" | "payments">("dashboard");

  // Search & Filter state
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<string>("all");
  const [customerSearch, setCustomerSearch] = useState("");
  const [paymentSearch, setPaymentSearch] = useState("");

  // Modal Open states
  const [showInvoiceCreator, setShowInvoiceCreator] = useState(false);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  // Detail / Drilldown States
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [activePaymentInvoice, setActivePaymentInvoice] = useState<Invoice | undefined>(undefined);
  const [editingCustomer, setEditingCustomer] = useState<Customer | undefined>(undefined);

  // Sync state with server on mount
  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/all");
      const data = await res.json();
      setInvoices(data.invoices || []);
      setCustomers(data.customers || []);
      setPayments(data.payments || []);
      setSettings(data.settings || null);
    } catch (error) {
      console.error("Error communicating with Express backend", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Helper formatting for rupees
  const formatINR = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(val);
  };

  // POST new customer
  const handleSaveCustomer = async (custData: Partial<Customer>) => {
    try {
      const isEdit = !!custData.id;
      const url = isEdit ? `/api/customers/${custData.id}` : "/api/customers";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(custData),
      });

      if (!res.ok) throw new Error("Failed to save customer");
      
      // Update state and close modal
      await fetchData();
      setShowCustomerModal(false);
      setEditingCustomer(undefined);
    } catch (err) {
      console.error(err);
      alert("Error adding customer, please retry.");
    }
  };

  const handleDeleteCustomer = async (id: string) => {
    if (!confirm("Are you sure you want to delete this customer? Outstanding references to items won't be broken, but they'll remain unlinked.")) return;
    try {
      const res = await fetch(`/api/customers/${id}`, { method: "DELETE" });
      if (res.ok) {
        setCustomers(customers.filter(c => c.id !== id));
      }
    } catch (err) {
      console.error(err);
    }
  };

  // POST new Invoice
  const handleSaveInvoice = async (invData: Partial<Invoice>) => {
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(invData),
      });

      if (!res.ok) throw new Error("Failed to register invoice");
      
      await fetchData();
      setShowInvoiceCreator(false);
    } catch (err) {
      console.error(err);
      alert("Error creating invoice. Verify all item pricing fields.");
    }
  };

  const handleDeleteInvoice = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Delete this invoice forever? Associated payment records will also be deleted!")) return;
    try {
      const res = await fetch(`/api/invoices/${id}`, { method: "DELETE" });
      if (res.ok) {
        // Update local state directly to be fast
        setInvoices(invoices.filter(i => i.id !== id));
        setPayments(payments.filter(p => p.invoiceId !== id));
        if (selectedInvoice?.id === id) {
          setSelectedInvoice(null);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Record a payment against an invoice
  const handleSavePayment = async (payData: Partial<Payment>) => {
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payData),
      });

      if (!res.ok) throw new Error("Payment record failed");
      
      const resJson = await res.json();
      
      // Hot reload selected invoice if active view is open
      if (selectedInvoice && selectedInvoice.id === payData.invoiceId) {
        setSelectedInvoice(resJson.updatedInvoice);
      }

      await fetchData();
      setShowPaymentModal(false);
      setActivePaymentInvoice(undefined);
    } catch (err) {
      console.error(err);
      alert("Could not register payment. Check remaining balances.");
    }
  };

  // Update Settings
  const handleSaveSettings = async (settingsData: ShopSettings) => {
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsData),
      });

      if (res.ok) {
        const data = await res.json();
        setSettings(data);
        setShowSettingsModal(false);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // METRIC CALCULATOR MODULES
  const calculateMetrics = () => {
    const totalBillingAmount = invoices.reduce((sum, inv) => sum + inv.total, 0);
    const totalPaymentsReceived = invoices.reduce((sum, inv) => sum + inv.amountPaid, 0);
    const totalOutstandingBalance = Math.max(0, totalBillingAmount - totalPaymentsReceived);
    
    // Gst Specific split aggregate
    let totalCgst = 0;
    let totalSgst = 0;
    let totalIgst = 0;
    let totalGstAggregate = 0;

    invoices.forEach(inv => {
      totalGstAggregate += inv.totalGst;
      if (inv.gstType === "CGST_SGST") {
        totalCgst += inv.cgstAmount;
        totalSgst += inv.sgstAmount;
      } else if (inv.gstType === "IGST") {
        totalIgst += inv.igstAmount;
      }
    });

    const paidInvoicesCount = invoices.filter(inv => inv.status === "paid").length;
    const unpaidInvoicesCount = invoices.filter(inv => inv.status === "unpaid").length;
    const overdueInvoicesCount = invoices.filter(inv => inv.status === "overdue").length;
    const partialInvoicesCount = invoices.filter(inv => inv.status === "partially_paid").length;

    return {
      totalBillingAmount,
      totalPaymentsReceived,
      totalOutstandingBalance,
      totalCgst,
      totalSgst,
      totalIgst,
      totalGstAggregate,
      paidInvoicesCount,
      unpaidInvoicesCount,
      overdueInvoicesCount,
      partialInvoicesCount
    };
  };

  const metrics = calculateMetrics();

  // FILTER LOGICS
  const filteredInvoices = invoices.filter((inv) => {
    const customerName = inv.customerDetails?.name || "Walk-in";
    const matchesSearch =
      inv.invoiceNumber.toLowerCase().includes(invoiceSearch.toLowerCase()) ||
      customerName.toLowerCase().includes(invoiceSearch.toLowerCase());
    
    if (invoiceStatusFilter === "all") return matchesSearch;
    return matchesSearch && inv.status === invoiceStatusFilter;
  });

  const filteredCustomers = customers.filter((cust) => {
    return (
      cust.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
      cust.phone.includes(customerSearch) ||
      (cust.email && cust.email.toLowerCase().includes(customerSearch.toLowerCase()))
    );
  });

  const filteredPayments = payments.filter((pay) => {
    return (
      pay.invoiceNumber.toLowerCase().includes(paymentSearch.toLowerCase()) ||
      pay.customerName.toLowerCase().includes(paymentSearch.toLowerCase()) ||
      (pay.referenceNo && pay.referenceNo.toLowerCase().includes(paymentSearch.toLowerCase()))
    );
  });

  if (isLoading || !settings) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50 gap-4">
        <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm font-semibold text-gray-500 font-sans">Connecting to invoice database...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row font-sans selection:bg-indigo-100 selection:text-indigo-900">
      
      {/* Dynamic Desktop Sidebar Panel */}
      <aside className="w-full md:w-64 bg-slate-900 text-white flex flex-col shrink-0 border-r border-slate-800 print:hidden">
        {/* Brand */}
        <div className="px-6 py-6 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-white text-base">
              ₹
            </div>
            <div>
              <h1 className="font-bold text-sm leading-tight tracking-tight text-white">{settings.shopName}</h1>
              <p className="text-[10px] text-gray-400 font-semibold tracking-wider uppercase mt-0.5">{settings.stateName}</p>
            </div>
          </div>
        </div>

        {/* Navigation Menus */}
        <nav className="flex-1 px-4 py-6 space-y-1">
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-colors cursor-pointer ${
              activeTab === "dashboard"
                ? "bg-indigo-600 text-white"
                : "text-gray-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Dashboard Hub</span>
          </button>

          <button
            onClick={() => setActiveTab("invoices")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-colors cursor-pointer ${
              activeTab === "invoices"
                ? "bg-indigo-600 text-white"
                : "text-gray-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Tax Invoices</span>
            {invoices.filter(i => i.status !== "paid").length > 0 && (
              <span className="ml-auto bg-amber-500 text-white rounded-full text-[10px] px-2 py-0.5">
                {invoices.filter(i => i.status !== "paid").length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("customers")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-colors cursor-pointer ${
              activeTab === "customers"
                ? "bg-indigo-600 text-white"
                : "text-gray-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Customer Profiles</span>
          </button>

          <button
            onClick={() => setActiveTab("payments")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-colors cursor-pointer ${
              activeTab === "payments"
                ? "bg-indigo-600 text-white"
                : "text-gray-400 hover:text-white hover:bg-slate-800"
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>Payment Registry Log</span>
          </button>
        </nav>

        {/* Biller Settings Shortcut Footer */}
        <div className="px-4 py-4 border-t border-slate-800">
          <button
            onClick={() => setShowSettingsModal(true)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold tracking-wide text-gray-400 hover:text-white hover:bg-slate-800 cursor-pointer transition-colors"
          >
            <Settings className="w-4 h-4" />
            <span>System Settings</span>
          </button>
        </div>
      </aside>

      {/* Main Container Wrapper */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        
        {/* Top Floating Appbar - Print Hidden */}
        <header className="bg-white border-b border-gray-100 h-16 px-6 sm:px-10 flex items-center justify-between shrink-0 print:hidden">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-extrabold capitalize text-slate-800 tracking-wider">
              {activeTab === "dashboard" ? "System Core Overview" : `${activeTab} Management`}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {activeTab === "invoices" && (
              <button
                onClick={() => setShowInvoiceCreator(true)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-4 py-2 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Create Invoice</span>
              </button>
            )}

            {activeTab === "customers" && (
              <button
                onClick={() => {
                  setEditingCustomer(undefined);
                  setShowCustomerModal(true);
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-4 py-2 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Add Customer</span>
              </button>
            )}

            {activeTab === "payments" && (
              <button
                onClick={() => {
                  setActivePaymentInvoice(undefined);
                  setShowPaymentModal(true);
                }}
                disabled={invoices.filter(inv => inv.status !== "paid").length === 0}
                className="bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 disabled:cursor-not-allowed font-bold text-xs px-4 py-2 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Receive Cash Payment</span>
              </button>
            )}

            <div className="h-6 w-px bg-gray-200"></div>

            <div className="text-right">
              <p className="text-xs font-bold text-gray-900">{settings.shopName}</p>
              <p className="text-[10px] text-gray-400 font-mono">Biller State: {settings.stateName}</p>
            </div>
          </div>
        </header>

        {/* Inner Content Area */}
        <div className="flex-1 p-6 sm:p-10 max-w-7xl w-full mx-auto">
          
          <AnimatePresence mode="wait">
            
            {/* 1. DASHBOARD HUB TAB */}
            {activeTab === "dashboard" && (
              <motion.div
                key="dashboard"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.18 }}
                className="space-y-8"
              >
                
                {/* Visual Title / Welcome Block */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">Financial Balance Dashboard</h3>
                    <p className="text-sm text-gray-400 mt-1">Real-time calculations of sales, taxes, payments, and customer accounts.</p>
                  </div>
                  
                  <div className="bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-2.5 text-xs text-indigo-950 flex items-center gap-2">
                    <Percent className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Active Home GST Jurisdiction: <span className="font-bold">{settings.stateName}</span> ({settings.gstin ? "Authorized State Code" : "Not configured"})</span>
                  </div>
                </div>

                {/* Dashboard Core Analytical Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {/* Card 1: Gross Sales */}
                  <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Gross Sales Value</p>
                      <h4 className="text-xl font-black text-slate-950 font-mono leading-none pt-1">
                        {formatINR(metrics.totalBillingAmount)}
                      </h4>
                      <p className="text-[10px] text-emerald-600 font-semibold flex items-center gap-0.5 pt-1.5">
                        <TrendingUp className="w-3.5 h-3.5" />
                        <span>All {invoices.length} general receipts</span>
                      </p>
                    </div>
                    <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 text-xl font-bold font-mono">
                      ₹
                    </div>
                  </div>

                  {/* Card 2: Received Payments */}
                  <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Recovered Volume</p>
                      <h4 className="text-xl font-black text-emerald-600 font-mono leading-none pt-1">
                        {formatINR(metrics.totalPaymentsReceived)}
                      </h4>
                      <div className="text-[10px] text-gray-450 font-bold pt-1.5">
                        <span className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-100">
                          {metrics.paidInvoicesCount} Clear Invoices
                        </span>
                      </div>
                    </div>
                    <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
                      <CheckCircle className="w-6 h-6" />
                    </div>
                  </div>

                  {/* Card 3: Outstanding Collections */}
                  <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Total Outstanding</p>
                      <h4 className="text-xl font-black text-rose-600 font-mono leading-none pt-1">
                        {formatINR(metrics.totalOutstandingBalance)}
                      </h4>
                      <div className="text-[10px] text-gray-450 font-semibold pt-1.5">
                        {metrics.unpaidInvoicesCount + metrics.overdueInvoicesCount + metrics.partialInvoicesCount > 0 ? (
                          <span className="bg-rose-50 text-rose-800 px-2 py-0.5 rounded-full border border-rose-100">
                            {metrics.unpaidInvoicesCount + metrics.overdueInvoicesCount + metrics.partialInvoicesCount} pending bills
                          </span>
                        ) : (
                          <span className="text-emerald-600 font-semibold">Perfect Balance Clear</span>
                        )}
                      </div>
                    </div>
                    <div className="w-12 h-12 bg-rose-50 rounded-xl flex items-center justify-center text-rose-600">
                      <Clock className="w-6 h-6" />
                    </div>
                  </div>

                  {/* Card 4: Aggregate GST collection */}
                  <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Aggregate GST Tax</p>
                      <h4 className="text-xl font-black text-slate-800 font-mono leading-none pt-1">
                        {formatINR(metrics.totalGstAggregate)}
                      </h4>
                      <p className="text-[10px] text-gray-500 font-mono pt-1.5 flex flex-wrap gap-2">
                        {metrics.totalCgst > 0 && <span>CGST: ₹{metrics.totalCgst.toFixed(0)}</span>}
                        {metrics.totalIgst > 0 && <span>IGST: ₹{metrics.totalIgst.toFixed(0)}</span>}
                      </p>
                    </div>
                    <div className="w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center text-slate-500 font-black text-xs font-mono">
                      TAX
                    </div>
                  </div>
                </div>

                {/* Grid Split Content: GST Breakdown + Quick Actions / Unpaid Tracker */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  
                  {/* Left Column (2/3 size): GST Tax accounting block */}
                  <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-gray-100 shadow-sm space-y-6">
                    <div className="flex items-center justify-between border-b border-gray-50 pb-4">
                      <div>
                        <h4 className="text-base font-bold text-slate-900">GST Breakdown & place of supply Audit</h4>
                        <p className="text-xs text-gray-400">Summary of intra-state central / state GST taxation and dynamic outer limits.</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
                      <div className="p-4 rounded-xl border border-gray-100 bg-gray-50/50">
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Intra-state SGST (State)</p>
                        <p className="text-lg font-black text-indigo-950 font-mono mt-1">{formatINR(metrics.totalSgst)}</p>
                      </div>
                      <div className="p-4 rounded-xl border border-gray-100 bg-gray-50/50">
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Intra-state CGST (Central)</p>
                        <p className="text-lg font-black text-indigo-950 font-mono mt-1">{formatINR(metrics.totalCgst)}</p>
                      </div>
                      <div className="p-4 rounded-xl border border-gray-100 bg-gray-50/50">
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Inter-state IGST (Integrated)</p>
                        <p className="text-lg font-black text-amber-950 font-mono mt-1">{formatINR(metrics.totalIgst)}</p>
                      </div>
                    </div>

                    {/* Quick invoice builder workflow trigger box */}
                    <div className="bg-gradient-to-r from-indigo-500 to-indigo-600 text-white rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <h5 className="font-bold text-sm tracking-wide">Generate tax invoices seamlessly</h5>
                        <p className="text-xs text-indigo-100">Automatically calculate Indian GST, apply HSN, structure item discount values and print PDFs instantly.</p>
                      </div>
                      <button
                        onClick={() => setShowInvoiceCreator(true)}
                        className="bg-white hover:bg-slate-100 text-indigo-600 focus:ring-4 focus:ring-white/20 font-bold text-xs px-4 py-2.5 rounded-xl self-stretch md:self-auto cursor-pointer transition-colors shrink-0"
                      >
                        Launch Invoice Creator
                      </button>
                    </div>
                  </div>

                  {/* Right Column (1/3 size): Unpaid and Overdue invoices drill down */}
                  <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm flex flex-col">
                    <div className="border-b border-gray-55 pb-4 mb-4">
                      <h4 className="text-base font-bold text-slate-900">Immediate Outstanding Balances</h4>
                      <p className="text-xs text-gray-400">Sorted list of active invoices demanding quick attention.</p>
                    </div>

                    <div className="flex-1 overflow-y-auto space-y-3 pr-1 max-h-[290px]">
                      {invoices.filter(i => i.status !== "paid").length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-center p-6 bg-slate-50 rounded-xl border border-dashed border-gray-200">
                          <CheckCircle className="w-8 h-8 text-emerald-500 mb-2" />
                          <p className="text-xs font-semibold text-gray-400 mt-1">Excellent!</p>
                          <p className="text-[10px] text-gray-400">All customer invoices are settled.</p>
                        </div>
                      ) : (
                        invoices.filter(i => i.status !== "paid").map(inv => {
                          const customerLabel = inv.customerDetails?.name || "Walk-In Customer";
                          const remainingAmount = inv.total - inv.amountPaid;
                          return (
                            <div
                              key={inv.id}
                              onClick={() => setSelectedInvoice(inv)}
                              className="p-3 border border-gray-100 hover:border-gray-200 hover:bg-gray-50/50 rounded-xl cursor-pointer transition-all flex items-center justify-between"
                            >
                              <div className="space-y-0.5">
                                <p className="font-semibold text-xs text-gray-900 font-mono">{inv.invoiceNumber}</p>
                                <p className="text-[10px] text-gray-400 truncate max-w-[130px]">{customerLabel}</p>
                                <p className="text-[9px] text-gray-500 font-mono">Due: {inv.dueDate}</p>
                              </div>

                              <div className="text-right space-y-1">
                                <p className="text-xs font-bold text-rose-600 font-mono">{formatINR(remainingAmount)}</p>
                                <span className={`inline-block text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase ${inv.status === "overdue" ? "bg-rose-50 text-rose-700 animate-pulse" : "bg-yellow-50 text-yellow-750"}`}>
                                  {inv.status}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                </div>

              </motion.div>
            )}

            {/* 2. INVOICES MANAGEMENT TAB */}
            {activeTab === "invoices" && (
              <motion.div
                key="invoices"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.18 }}
                className="space-y-6"
              >
                
                {/* Search & Actions Header Row */}
                <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4 bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
                  {/* Search bar */}
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search bill number or customer name..."
                      value={invoiceSearch}
                      onChange={(e) => setInvoiceSearch(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 focus:bg-white focus:border-indigo-500 rounded-xl text-xs outline-none transition-all"
                    />
                  </div>

                  {/* Filter tags dropdown / buttons */}
                  <div className="flex items-center gap-2 overflow-x-auto">
                    <span className="text-[10px] font-bold tracking-wider text-gray-400 uppercase flex items-center gap-1 shrink-0">
                      <Filter className="w-3.5 h-3.5" /> Status:
                    </span>
                    <div className="flex bg-gray-100 p-1 rounded-xl">
                      {["all", "paid", "partially_paid", "unpaid", "overdue"].map((status) => (
                        <button
                          key={status}
                          onClick={() => setInvoiceStatusFilter(status)}
                          className={`px-2.5 py-1 text-[10px] font-semibold rounded-lg capitalize cursor-pointer transition-all ${
                            invoiceStatusFilter === status
                              ? "bg-white text-gray-900 shadow-sm"
                              : "text-gray-500 hover:text-gray-900"
                          }`}
                        >
                          {status.replace("_", " ")}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Invoices List Table */}
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden text-slate-800">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-gray-100/80 text-gray-600 text-[10px] font-bold uppercase tracking-wider border-b border-gray-200">
                          <th className="py-3.5 px-4 w-[16%]">Bill Number</th>
                          <th className="py-3.5 px-3 w-[26%]">Customer Name</th>
                          <th className="py-3.5 px-2 text-center w-[12%]">Invoice Date</th>
                          <th className="py-3.5 px-2 text-center w-[12%]">Due Date</th>
                          <th className="py-3.5 px-2 text-right w-[14%]">Amount Due (INR)</th>
                          <th className="py-3.5 px-2 text-center w-[12%]">Payment State</th>
                          <th className="py-3.5 px-4 text-center w-[8%]"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 text-xs">
                        {filteredInvoices.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-12 text-center text-gray-400 italic">
                              No invoices found matching status or search query.
                            </td>
                          </tr>
                        ) : (
                          filteredInvoices.map((inv) => {
                            const customerLabel = inv.customerDetails?.name || "General Walk-in";
                            const outstanding = inv.total - inv.amountPaid;
                            return (
                              <tr
                                key={inv.id}
                                onClick={() => setSelectedInvoice(inv)}
                                className="group hover:bg-slate-50/50 cursor-pointer transition-colors"
                              >
                                <td className="py-3 px-4 font-bold font-mono text-indigo-600 group-hover:text-indigo-800">
                                  {inv.invoiceNumber}
                                </td>
                                <td className="py-3 px-3 font-medium text-slate-900">
                                  <div>
                                    <p className="text-gray-950 font-semibold">{customerLabel}</p>
                                    {inv.customerDetails?.gstin && (
                                      <p className="text-[9px] text-gray-400 font-mono">GST: {inv.customerDetails.gstin}</p>
                                    )}
                                  </div>
                                </td>
                                <td className="py-3 px-2 text-center font-mono text-gray-650">
                                  {inv.date}
                                </td>
                                <td className="py-3 px-2 text-center font-mono text-gray-650">
                                  {inv.dueDate}
                                </td>
                                <td className="py-3 px-2 text-right font-mono font-bold text-gray-900">
                                  <div>
                                    <p>{formatINR(inv.total)}</p>
                                    {outstanding > 0 && (
                                      <p className="text-[10px] text-rose-600 font-normal">Pending: ₹{outstanding.toFixed(1)}</p>
                                    )}
                                  </div>
                                </td>
                                <td className="py-3 px-2 text-center">
                                  {inv.status === "paid" ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      <CheckCircle className="w-3 h-3" /> Paid
                                    </span>
                                  ) : inv.status === "partially_paid" ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                                      <Clock className="w-3 h-3" /> Partial
                                    </span>
                                  ) : inv.status === "overdue" ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 animate-pulse">
                                      <ShieldAlert className="w-3 h-3" /> Overdue
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-205">
                                      <Clock className="w-3 h-3" /> Unpaid
                                    </span>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-center">
                                  <button
                                    onClick={(e) => handleDeleteInvoice(inv.id, e)}
                                    className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer transition-colors"
                                    title="Delete record"
                                  >
                                    <Trash className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

              </motion.div>
            )}

            {/* 3. CUSTOMER MANAGEMENT VIEW */}
            {activeTab === "customers" && (
              <motion.div
                key="customers"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.18 }}
                className="space-y-6"
              >
                
                {/* Search panel */}
                <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center bg-white p-4 rounded-2xl border border-gray-100 shadow-sm gap-4">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search customer names, phones, or emails..."
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 focus:bg-white focus:border-indigo-500 rounded-xl text-xs outline-none transition-all"
                    />
                  </div>
                </div>

                {/* Customer cards grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredCustomers.length === 0 ? (
                    <div className="col-span-full py-12 text-center text-gray-400 italic bg-white rounded-2xl border border-dashed border-gray-200">
                      No customer files found matching details or search string.
                    </div>
                  ) : (
                    filteredCustomers.map((cust) => {
                      // Sum of outstanding invoices for this client
                      const customerInvoices = invoices.filter(i => i.customerId === cust.id);
                      const outstandingSum = customerInvoices.reduce((sum, i) => sum + (i.total - i.amountPaid), 0);
                      const paidSum = customerInvoices.reduce((sum, i) => sum + i.amountPaid, 0);

                      return (
                        <div
                          key={cust.id}
                          className="bg-white rounded-2xl p-5 border border-gray-150 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow relative group"
                        >
                          <div className="space-y-3">
                            {/* Header details */}
                            <div className="flex justify-between items-start">
                              <div>
                                <h4 className="font-extrabold text-slate-900 group-hover:text-indigo-600 transition-colors">{cust.name}</h4>
                                <p className="text-[10px] text-gray-400 font-semibold tracking-wider uppercase mt-0.5">{cust.state || "No State registered"}</p>
                              </div>
                              <span className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center font-bold text-gray-600 text-xs">
                                {cust.name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase()}
                              </span>
                            </div>

                            {/* Contact indices */}
                            <div className="text-[11px] text-gray-500 space-y-1">
                              {cust.phone && <p>Tel: <span className="text-gray-800 font-medium">{cust.phone}</span></p>}
                              {cust.email && <p>Email: <span className="text-gray-800 font-medium truncate inline-block max-w-[170px] align-bottom">{cust.email}</span></p>}
                              {cust.gstin && <p className="font-mono text-[10px] text-indigo-700 font-bold">GST: <span className="bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">{cust.gstin}</span></p>}
                            </div>
                          </div>

                          {/* Account sums summaries */}
                          <div className="mt-5 pt-3.5 border-t border-gray-100 flex justify-between items-center bg-gray-50/50 p-2.5 rounded-xl">
                            <div>
                              <p className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">Outstanding Net Due</p>
                              <p className={`font-mono text-sm font-bold ${outstandingSum > 0 ? "text-rose-600" : "text-emerald-700"}`}>
                                {formatINR(outstandingSum)}
                              </p>
                            </div>

                            <div className="flex gap-1.5">
                              <button
                                onClick={() => {
                                  setEditingCustomer(cust);
                                  setShowCustomerModal(true);
                                }}
                                className="bg-white border border-gray-200 text-gray-600 hover:text-indigo-600 text-xs px-2.5 py-1.5 rounded-lg font-bold cursor-pointer transition-colors"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => handleDeleteCustomer(cust.id)}
                                className="bg-rose-50 border border-rose-100 text-rose-600 hover:bg-rose-200 text-xs px-2.5 py-1.5 rounded-lg font-bold cursor-pointer transition-colors"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

              </motion.div>
            )}

            {/* 4. PAYMENTS REGISTRY LOGGER VIEW */}
            {activeTab === "payments" && (
              <motion.div
                key="payments"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.18 }}
                className="space-y-6"
              >
                
                {/* Search and metadata logs */}
                <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center bg-white p-4 rounded-2xl border border-gray-100 shadow-sm gap-4">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search by invoice, customer name, reference number..."
                      value={paymentSearch}
                      onChange={(e) => setPaymentSearch(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 focus:bg-white focus:border-indigo-500 rounded-xl text-xs outline-none transition-all"
                    />
                  </div>
                </div>

                {/* Table list of transactions */}
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden text-slate-800">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-gray-100/80 text-gray-600 text-[10px] font-bold uppercase tracking-wider border-b border-gray-200">
                          <th className="py-3.5 px-4 w-[18%]">Transaction Date</th>
                          <th className="py-3.5 px-3 w-[20%]">Invoice Number</th>
                          <th className="py-3.5 px-3 w-[24%]">Customer Account</th>
                          <th className="py-3.5 px-2 text-center w-[14%]">Payment Channel</th>
                          <th className="py-3.5 px-2 text-center w-[12%]">Reference No</th>
                          <th className="py-3.5 px-4 text-right w-[12%]">Sum Paid (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 text-xs">
                        {filteredPayments.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-12 text-center text-gray-400 italic">
                              No recorded cash payment registries found.
                            </td>
                          </tr>
                        ) : (
                          filteredPayments.map((pay) => (
                            <tr key={pay.id} className="hover:bg-gray-50/30">
                              <td className="py-3.5 px-4 text-gray-600 font-mono">
                                {pay.date}
                              </td>
                              <td className="py-3.5 px-3 font-bold text-indigo-600 font-mono">
                                {pay.invoiceNumber}
                              </td>
                              <td className="py-3.5 px-3 font-semibold text-gray-900">
                                {pay.customerName}
                              </td>
                              <td className="py-3.5 px-2 text-center">
                                <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 bg-gray-100 text-gray-700 rounded rounded-md">
                                  {pay.paymentMethod.replace("_", " ")}
                                </span>
                              </td>
                              <td className="py-3.5 px-2 text-center font-mono text-xs text-gray-400">
                                {pay.referenceNo || "-"}
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-600">
                                {pay.amount.toFixed(2)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

              </motion.div>
            )}

          </AnimatePresence>

        </div>
      </main>

      {/* MODALS INJECTIONS CONTROL PORTAL */}
      
      {/* 1. Invoice Detail Viewer Overlay */}
      {selectedInvoice && (
        <InvoiceDetail
          invoice={selectedInvoice}
          settings={settings}
          onClose={() => setSelectedInvoice(null)}
          onRecordPayment={
            selectedInvoice.status !== "paid"
              ? () => {
                  setActivePaymentInvoice(selectedInvoice);
                  setShowPaymentModal(true);
                }
              : undefined
          }
        />
      )}

      {/* 2. Customer register overlay */}
      {showCustomerModal && (
        <CustomerModal
          customer={editingCustomer}
          onClose={() => {
            setShowCustomerModal(false);
            setEditingCustomer(undefined);
          }}
          onSave={handleSaveCustomer}
        />
      )}

      {/* 3. Record payment overlay */}
      {showPaymentModal && (
        <PaymentModal
          invoice={activePaymentInvoice}
          invoices={invoices}
          onClose={() => {
            setShowPaymentModal(false);
            setActivePaymentInvoice(undefined);
          }}
          onSave={handleSavePayment}
        />
      )}

      {/* 4. Tax invoice creation loop Overlay */}
      {showInvoiceCreator && (
        <InvoiceCreator
          customers={customers}
          settings={settings}
          onClose={() => setShowInvoiceCreator(false)}
          onSave={handleSaveInvoice}
          onQuickAddCustomer={() => {
            setShowCustomerModal(true);
          }}
        />
      )}

      {/* 5. Shop parameters Custom Configuration */}
      {showSettingsModal && (
        <ShopSettingsModal
          settings={settings}
          onClose={() => setShowSettingsModal(false)}
          onSave={handleSaveSettings}
        />
      )}

    </div>
  );
}
