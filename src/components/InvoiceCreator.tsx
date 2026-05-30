/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Customer, Invoice, InvoiceItem, ShopSettings, GstType, InvoiceStatus } from "../types.js";
import { Plus, Trash, Save, X, Calculator, ShieldCheck, ShoppingCart, UserPlus, FileText } from "lucide-react";

interface InvoiceCreatorProps {
  customers: Customer[];
  settings: ShopSettings;
  onClose: () => void;
  onSave: (invoice: Partial<Invoice>) => void;
  onQuickAddCustomer: () => void; // allow quick redirection to register customer if list empty
}

export default function InvoiceCreator({ customers, settings, onClose, onSave, onQuickAddCustomer }: InvoiceCreatorProps) {
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">("percentage");
  const [discountValue, setDiscountValue] = useState<number>(0);
  
  // Invoice items state
  const [items, setItems] = useState<InvoiceItem[]>([
    {
      id: "item-init-1",
      name: "",
      hsnCode: "",
      quantity: 1,
      price: 0,
      gstRate: 18,
      discount: 0,
      totalBeforeGst: 0,
      gstAmount: 0,
      totalAmount: 0
    }
  ]);

  const [error, setError] = useState("");

  // Default due date to +30 days on load
  useEffect(() => {
    const today = new Date();
    today.setDate(today.getDate() + 30);
    setDueDate(today.toISOString().split("T")[0]);
    
    // Auto-generate invoice number format depending on total count
    const randId = Math.floor(100 + Math.random() * 900);
    const prefix = settings.invoicePrefix || "INV";
    setInvoiceNumber(`${prefix}/${new Date().getFullYear()}-${randId}`);
  }, [settings]);

  // Handle selected customer change or lookup
  const selectedCustomer = customers.find(c => c.id === customerId);

  // Auto-detect GST type based on customer's state vs shop state
  const getGstType = (): GstType => {
    if (!settings.gstin) return "NONE";
    if (!selectedCustomer) return "NONE";
    if (!selectedCustomer.state) return "CGST_SGST"; // Assume local if not filled
    
    return selectedCustomer.state.toLowerCase().trim() === settings.stateName.toLowerCase().trim()
      ? "CGST_SGST"
      : "IGST";
  };

  const gstType = getGstType();

  // Helper calculation logic for items
  const recalculateItem = (item: InvoiceItem): InvoiceItem => {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.price) || 0;
    const disc = Number(item.discount) || 0;
    const rate = Number(item.gstRate) || 0;

    // 1. Calculate price before GST but after item-level discount (%)
    const totalLinesRaw = qty * price;
    const lineDiscount = totalLinesRaw * (disc / 100);
    const totalBeforeGst = Number((totalLinesRaw - lineDiscount).toFixed(2));

    // 2. Calculate GST amount on item taxable value
    let gstAmount = 0;
    if (gstType !== "NONE") {
      gstAmount = Number((totalBeforeGst * (rate / 100)).toFixed(2));
    }

    // 3. Final item amount (taxable + GST)
    const totalAmount = Number((totalBeforeGst + gstAmount).toFixed(2));

    return {
      ...item,
      totalBeforeGst,
      gstAmount,
      totalAmount
    };
  };

  const handleItemChange = (index: number, key: keyof InvoiceItem, value: any) => {
    const updatedItems = [...items];
    updatedItems[index] = {
      ...updatedItems[index],
      [key]: value
    };
    // Recalculate this line item
    updatedItems[index] = recalculateItem(updatedItems[index]);
    setItems(updatedItems);
  };

  const handleAddItem = () => {
    setItems([
      ...items,
      {
        id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        name: "",
        hsnCode: "",
        quantity: 1,
        price: 0,
        gstRate: 18,
        discount: 0,
        totalBeforeGst: 0,
        gstAmount: 0,
        totalAmount: 0
      }
    ]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length === 1) return; // Must have at least 1 item
    const updatedItems = items.filter((_, i) => i !== index);
    setItems(updatedItems);
  };

  // Computations for invoice aggregate
  const calculateAggregate = () => {
    // 1. Raw Subtotal - Sum of line item subtotals before invoice discount
    const rawSubtotal = items.reduce((sum, item) => sum + (item.quantity * item.price), 0);

    // 2. Taxable Value summing line-item taxable values (totalBeforeGst)
    const totalTaxableLines = items.reduce((sum, item) => sum + item.totalBeforeGst, 0);

    // 3. Calculate Invoice-level discount
    let invoiceDiscountAmount = 0;
    if (discountType === "percentage") {
      invoiceDiscountAmount = Number((totalTaxableLines * (discountValue / 100)).toFixed(2));
    } else {
      invoiceDiscountAmount = Number((discountValue || 0).toFixed(2));
    }

    // Taxable Total after overall invoice discount
    const finalTaxableTotal = Math.max(0, totalTaxableLines - invoiceDiscountAmount);

    // 4. Calculate GST on the newly discounted global proportions
    // For simplicity and exact accuracy down to item classifications, we apply the discount proportionally
    // to line items, or compute GST directly from line items. To preserve GST rates from items:
    const discountRatio = totalTaxableLines > 0 ? finalTaxableTotal / totalTaxableLines : 0;
    
    let totalGst = 0;
    items.forEach(item => {
      const itemTaxableShare = item.totalBeforeGst * discountRatio;
      if (gstType !== "NONE") {
        totalGst += itemTaxableShare * (item.gstRate / 100);
      }
    });
    totalGst = Number(totalGst.toFixed(2));

    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;

    if (gstType === "CGST_SGST") {
      cgstAmount = Number((totalGst / 2).toFixed(2));
      sgstAmount = Number((totalGst - cgstAmount).toFixed(2)); // Rounding protection
    } else if (gstType === "IGST") {
      igstAmount = totalGst;
    }

    const finalGrandTotal = Number((finalTaxableTotal + totalGst).toFixed(2));

    return {
      subtotal: rawSubtotal,
      discountAmount: invoiceDiscountAmount,
      totalGst,
      cgstAmount,
      sgstAmount,
      igstAmount,
      total: finalGrandTotal
    };
  };

  const aggregates = calculateAggregate();

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!customerId) {
      setError("Please select a registered customer.");
      return;
    }
    if (!invoiceNumber.trim()) {
      setError("Invoice Number is mandatory.");
      return;
    }
    if (!dueDate) {
      setError("Please pick a Due date.");
      return;
    }

    // Check if item list is empty or names are blank
    const blankItems = items.filter(item => !item.name.trim() || item.price <= 0 || item.quantity <= 0);
    if (blankItems.length > 0) {
      setError("Please ensure all items have a Name, Positive Price, and Quantity.");
      return;
    }

    const clientDetails = selectedCustomer ? {
      name: selectedCustomer.name,
      phone: selectedCustomer.phone,
      email: selectedCustomer.email,
      address: selectedCustomer.address,
      gstin: selectedCustomer.gstin,
      state: selectedCustomer.state
    } : undefined;

    // Prepare complete Invoice package
    const compiledInvoice: Partial<Invoice> = {
      invoiceNumber: invoiceNumber.trim(),
      date,
      dueDate,
      customerId,
      customerDetails: clientDetails,
      items: items.map(it => ({ ...it, id: it.id.startsWith("item-init") ? `item-${Date.now()}-${Math.random().toString(36).substr(2, 4)}` : it.id })),
      subtotal: Number(aggregates.subtotal.toFixed(2)),
      discountType,
      discountValue: Number(discountValue),
      discountAmount: Number(aggregates.discountAmount.toFixed(2)),
      gstType,
      cgstAmount: aggregates.cgstAmount,
      sgstAmount: aggregates.sgstAmount,
      igstAmount: aggregates.igstAmount,
      totalGst: aggregates.totalGst,
      total: aggregates.total,
      status: "unpaid",
      amountPaid: 0,
      notes: notes.trim()
    };

    onSave(compiledInvoice);
  };

  return (
    <div className="fixed inset-0 bg-gray-500/30 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header bar */}
        <div className="bg-gray-50 border-b border-gray-100 px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-600" />
            <span>Produce Tax Invoice / Bill</span>
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-605 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Big form editor */}
        <form onSubmit={handleFormSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {error && (
              <div className="bg-rose-50 text-rose-700 p-4 rounded-xl border border-rose-100 text-xs font-semibold">
                {error}
              </div>
            )}

          {/* Metadata Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-slate-50/50 p-4 rounded-xl border border-dashed border-gray-200">
            {/* Invoice Number */}
            <div>
              <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                Bill / Invoice No
              </label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="ADX/2026-001"
                className="w-full px-3 py-2 border border-gray-200 bg-white rounded-lg text-xs font-mono outline-none focus:border-indigo-500"
                required
              />
            </div>

            {/* Customer select */}
            <div className="md:col-span-2">
              <div className="flex justify-between items-center mb-1.5">
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">
                  Select Customer Name <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={onQuickAddCustomer}
                  className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5"
                >
                  <UserPlus className="w-3 h-3" /> Quick Register
                </button>
              </div>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-200 bg-white rounded-lg text-xs outline-none focus:border-indigo-500"
                required
              >
                <option value="">-- Choose Customer --</option>
                {customers.map(cust => (
                  <option key={cust.id} value={cust.id}>
                    {cust.name} {cust.state ? `(${cust.state})` : ""} - {cust.phone || "No phone"}
                  </option>
                ))}
              </select>
            </div>

            {/* Dates */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  Invoice Date
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-2 py-2 border border-gray-200 bg-white rounded-lg text-[11px] outline-none focus:border-indigo-500"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  Due Date
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-2 py-2 border border-gray-200 bg-white rounded-lg text-[11px] outline-none focus:border-indigo-500"
                  required
                />
              </div>
            </div>
          </div>

          {/* Customer Dynamic GST Warning Alert */}
          {selectedCustomer && (
            <div className="flex items-center justify-between text-xs font-semibold px-4 py-2.5 rounded-lg bg-indigo-50/50 text-indigo-950 border border-indigo-100">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                <span>GST Tax Configuration Detected:</span>
              </div>
              <div className="font-mono text-[10px]">
                {gstType === "CGST_SGST" ? (
                  <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    CGST & SGST (Internal State Sales in {settings.stateName})
                  </span>
                ) : gstType === "IGST" ? (
                  <span className="bg-sky-50 text-sky-800 border border-sky-200 px-2.5 py-0.5 rounded-full">
                    IGST (Interstate Sales from {settings.stateName} to {selectedCustomer.state})
                  </span>
                ) : (
                  <span className="bg-slate-50 text-slate-800 border border-slate-200 px-2.5 py-0.5 rounded-full">
                    Tax Exempt (No GSTIN registered for Apex)
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Line Items Table container */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                <ShoppingCart className="w-4 h-4 text-slate-700" />
                <span>Invoice Line Items</span>
              </h3>
              <button
                type="button"
                onClick={handleAddItem}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs px-3 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Bill Line
              </button>
            </div>

            {/* Manual Line rows */}
            <div className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-100 text-gray-600 text-[10px] font-bold uppercase tracking-wider border-b border-gray-200">
                    <th className="py-2.5 px-3 w-[40%]">Item Description</th>
                    <th className="py-2.5 px-2 text-center w-[12%]">HSN</th>
                    <th className="py-2.5 px-2 text-center w-[8%]">Qty</th>
                    <th className="py-2.5 px-2 text-right w-[15%]">Price (ea)</th>
                    <th className="py-2.5 px-2 text-center w-[8%]">GST Rate</th>
                    <th className="py-2.5 px-2 text-center w-[8%]">Line Disc%</th>
                    <th className="py-2.5 px-3 text-right w-[15%]">Line Net (₹)</th>
                    <th className="py-2.5 px-3 text-center w-[4%]"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {items.map((item, index) => (
                    <tr key={item.id} className="hover:bg-gray-50/20">
                      {/* Name input */}
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => handleItemChange(index, "name", e.target.value)}
                          placeholder="Product / Service label"
                          className="w-full px-2 py-1.5 border border-gray-100 bg-gray-50/20 rounded focus:bg-white focus:border-indigo-500 outline-none font-medium"
                          required
                        />
                      </td>

                      {/* HSN Code */}
                      <td className="py-2 px-1">
                        <input
                          type="text"
                          value={item.hsnCode || ""}
                          onChange={(e) => handleItemChange(index, "hsnCode", e.target.value)}
                          placeholder="e.g. 8471"
                          maxLength={8}
                          className="w-full px-1 py-1.5 border border-gray-150 rounded text-center font-mono placeholder:font-sans"
                        />
                      </td>

                      {/* Qty */}
                      <td className="py-2 px-1">
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(index, "quantity", Number(e.target.value))}
                          className="w-full px-1 py-1.5 border border-gray-150 rounded text-center font-mono focus:border-indigo-500"
                          required
                        />
                      </td>

                      {/* Price per unit (Excluding GST) */}
                      <td className="py-2 px-1">
                        <input
                          type="number"
                          min="1.00"
                          step="0.01"
                          value={item.price || ""}
                          onChange={(e) => handleItemChange(index, "price", Number(e.target.value))}
                          placeholder="0.00"
                          className="w-full px-1.5 py-1.5 border border-gray-150 text-right font-mono focus:border-indigo-500"
                          required
                        />
                      </td>

                      {/* GST splits (%) */}
                      <td className="py-2 px-1">
                        <select
                          value={item.gstRate}
                          onChange={(e) => handleItemChange(index, "gstRate", Number(e.target.value))}
                          className="w-full px-1 py-1.5 border border-gray-150 rounded text-center font-mono"
                          disabled={gstType === "NONE"}
                        >
                          <option value="0">0%</option>
                          <option value="5">5%</option>
                          <option value="12">12%</option>
                          <option value="18">18%</option>
                          <option value="28">28%</option>
                        </select>
                      </td>

                      {/* Item level discount % */}
                      <td className="py-2 px-1">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={item.discount}
                          onChange={(e) => handleItemChange(index, "discount", Number(e.target.value))}
                          className="w-full px-1 py-1.5 border border-gray-150 rounded text-center font-mono text-rose-600"
                        />
                      </td>

                      {/* Net Sum */}
                      <td className="py-2 px-3 text-right font-mono font-semibold text-slate-800">
                        {item.totalAmount.toFixed(2)}
                      </td>

                      {/* Trash action */}
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(index)}
                          disabled={items.length === 1}
                          className="p-1 text-gray-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 disabled:hover:bg-transparent rounded cursor-pointer"
                        >
                          <Trash className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Subtotal computation / Overall Discounts & Terms */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4 border-t border-gray-100">
            {/* Left Col: Extra notes & term settings */}
            <div className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  Private Remarks / Invoice Terms
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. standard product guarantees, banking/routing instructions, dynamic notes"
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-200 bg-gray-50/30 rounded-xl text-xs outline-none focus:bg-white focus:border-indigo-500 resize-none transition-all"
                />
              </div>

              {/* Shop info lock summary */}
              <div className="p-3 bg-gray-50/70 border border-gray-150 rounded-xl text-xs text-gray-400 line-clamp-2">
                <span className="font-bold text-gray-600">Biller settings:</span> {settings.shopName}, {settings.stateName} | Address: {settings.shopAddress}. Custom prefixes and terms can be altered in the Settings panel.
              </div>
            </div>

            {/* Right Col: Invoice level discount inputs and sums */}
            <div className="bg-gray-50/50 rounded-2xl p-5 border border-gray-100 space-y-3">
              {/* Discount Selector */}
              <div className="flex items-center gap-3 justify-between pb-3 border-b border-gray-200 text-xs">
                <span className="font-bold text-gray-600">Apply Bill Discount</span>
                <div className="flex items-center gap-1.5">
                  <div className="flex rounded-lg overflow-hidden border border-gray-200">
                    <button
                      type="button"
                      onClick={() => {
                        setDiscountType("percentage");
                        setDiscountValue(0);
                      }}
                      className={`px-2.5 py-1 text-[10px] font-bold cursor-pointer capitalize ${discountType === "percentage" ? "bg-indigo-600 text-white" : "bg-white text-gray-500 hover:text-gray-900"}`}
                    >
                      % Rate
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDiscountType("fixed");
                        setDiscountValue(0);
                      }}
                      className={`px-2.5 py-1 text-[10px] font-bold cursor-pointer capitalize ${discountType === "fixed" ? "bg-indigo-600 text-white" : "bg-white text-gray-500 hover:text-gray-900"}`}
                    >
                      Flat ₹
                    </button>
                  </div>

                  <input
                    type="number"
                    min="0"
                    value={discountValue || ""}
                    onChange={(e) => setDiscountValue(Number(e.target.value))}
                    className="w-16 px-1.5 py-1 border border-gray-200 text-center font-mono rounded bg-white"
                    placeholder="Value"
                  />
                </div>
              </div>

              {/* Aggregates block summary list */}
              <div className="space-y-2 text-xs font-medium text-gray-600 pt-1.5">
                <div className="flex justify-between">
                  <span>Gross Item Total (excl GST):</span>
                  <span className="font-mono">₹{aggregates.subtotal.toFixed(2)}</span>
                </div>

                {aggregates.discountAmount > 0 && (
                  <div className="flex justify-between text-rose-600 font-semibold bg-rose-50/50 p-1.5 rounded">
                    <span>Discount Deduction:</span>
                    <span className="font-mono">- ₹{aggregates.discountAmount.toFixed(2)}</span>
                  </div>
                )}

                {/* Specific GST breakdowns if applied */}
                {aggregates.totalGst > 0 && (
                  <>
                    {gstType === "CGST_SGST" ? (
                      <div className="space-y-1 bg-slate-100/30 p-2 rounded">
                        <div className="flex justify-between text-[11px] text-gray-500">
                          <span>Central CGST Tax:</span>
                          <span className="font-mono">₹{aggregates.cgstAmount.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-[11px] text-gray-500">
                          <span>State SGST Tax:</span>
                          <span className="font-mono">₹{aggregates.sgstAmount.toFixed(2)}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-between text-sky-800 font-medium bg-sky-50/40 p-1.5 rounded">
                        <span>Integrated IGST Tax:</span>
                        <span className="font-mono">₹{aggregates.igstAmount.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-gray-700 font-bold">
                      <span>GST Component Aggregate:</span>
                      <span className="font-mono">₹{aggregates.totalGst.toFixed(2)}</span>
                    </div>
                  </>
                )}

                {/* Final sum line */}
                <div className="flex justify-between items-center text-sm font-bold text-gray-950 bg-gray-200/50 p-3 rounded-xl border border-gray-300/40">
                  <span>Grand Total Payable:</span>
                  <span className="font-mono text-base">₹{aggregates.total.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                </div>
              </div>
            </div>
          </div>
          </div>

          {/* Form Actions - Fixed at the bottom of the modal */}
          <div className="bg-gray-50 border-t border-gray-100 px-6 py-4 flex justify-end gap-2.5 transition-all">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-gray-500 hover:text-gray-700 hover:bg-gray-100 bg-gray-50 rounded-xl cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer flex items-center gap-1.5 transition-all active:scale-95 shadow-sm shadow-indigo-600/10"
            >
              <Save className="w-4 h-4" />
              <span>Record & Save Invoice</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}
