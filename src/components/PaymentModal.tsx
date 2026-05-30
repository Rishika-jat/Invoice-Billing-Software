/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Invoice, Payment } from "../types.js";
import { X, Save, IndianRupee, CreditCard, Landmark, CheckCircle, Calendar, FileText } from "lucide-react";

interface PaymentModalProps {
  invoice?: Invoice; // If pre-selected (usual flow)
  invoices?: Invoice[]; // All unpaid invoices to select from (if accessed from Payment page directly)
  onClose: () => void;
  onSave: (payment: Partial<Payment>) => void;
}

export default function PaymentModal({ invoice, invoices = [], onClose, onSave }: PaymentModalProps) {
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | undefined>(invoice);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payDate, setPayDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [method, setMethod] = useState<Payment["paymentMethod"]>("upi");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const activeInvoiceList = invoices.filter(inv => inv.status !== "paid");

  useEffect(() => {
    if (invoice) {
      setSelectedInvoice(invoice);
    } else if (activeInvoiceList.length > 0) {
      setSelectedInvoice(activeInvoiceList[0]);
    }
  }, [invoice, invoices]);

  useEffect(() => {
    if (selectedInvoice) {
      const balance = Number((selectedInvoice.total - selectedInvoice.amountPaid).toFixed(2));
      setPayAmount(Math.max(0, balance));
    }
  }, [selectedInvoice]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) {
      setError("Please select an invoice to apply payment");
      return;
    }
    if (payAmount <= 0) {
      setError("Amount must be greater than zero");
      return;
    }

    const maxBalance = Number((selectedInvoice.total - selectedInvoice.amountPaid).toFixed(2));
    if (payAmount > maxBalance + 0.05) {
      setError(`Payment exceeds the outstanding balance of ₹${maxBalance}`);
      return;
    }

    onSave({
      invoiceId: selectedInvoice.id,
      amount: Number(payAmount),
      date: payDate,
      paymentMethod: method,
      referenceNo: reference.trim() || undefined,
      notes: notes.trim() || undefined
    });
  };

  const outstandingBalance = selectedInvoice
    ? Number((selectedInvoice.total - selectedInvoice.amountPaid).toFixed(2))
    : 0;

  return (
    <div className="fixed inset-0 bg-gray-500/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="bg-gray-50 border-b border-gray-100 px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-emerald-600" />
            <span>Record Payment Transaction</span>
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="bg-rose-50 text-rose-700 p-3 rounded-lg border border-rose-100 text-xs font-semibold">
              {error}
            </div>
          )}

          {/* Invoice Selection */}
          {!invoice && activeInvoiceList.length > 0 ? (
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
                Select Outstanding Invoice
              </label>
              <div className="relative">
                <FileText className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                <select
                  value={selectedInvoice?.id || ""}
                  onChange={(e) => {
                    const match = activeInvoiceList.find(i => i.id === e.target.value);
                    setSelectedInvoice(match);
                  }}
                  className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 focus:border-indigo-500 focus:bg-white rounded-xl text-sm outline-none transition-all"
                >
                  {activeInvoiceList.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoiceNumber} - {inv.customerDetails?.name || "General"} (Due: ₹{(inv.total - inv.amountPaid).toFixed(2)})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : invoice ? (
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100 mb-2">
              <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Applying Payment to</p>
              <div className="flex justify-between items-center mt-1">
                <p className="text-sm font-bold text-gray-950">{invoice.invoiceNumber}</p>
                <p className="text-xs text-gray-500 font-mono">Total: ₹{invoice.total.toFixed(2)}</p>
              </div>
              <p className="text-xs text-gray-600 mt-1">Customer: <span className="font-semibold text-gray-800">{invoice.customerDetails?.name || "Walk-in"}</span></p>
            </div>
          ) : (
            <div className="p-3 text-center text-sm font-semibold text-rose-600 bg-rose-50/50 rounded-lg">
              No outstanding or unpaid invoices found.
            </div>
          )}

          {selectedInvoice && (
            <>
              {/* Payment Amount */}
              <div>
                <label className="flex justify-between text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
                  <span>Payment Amount (₹)</span>
                  <span className="text-indigo-600 font-mono text-xs font-bold">Outstanding: ₹{outstandingBalance.toFixed(2)}</span>
                </label>
                <div className="relative">
                  <div className="absolute left-3 top-3.5 text-xs font-bold text-gray-400">₹</div>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    max={outstandingBalance}
                    value={payAmount || ""}
                    onChange={(e) => setPayAmount(Number(e.target.value))}
                    className="w-full pl-8 pr-4 py-2.5 bg-gray-50 border border-gray-200 focus:border-indigo-500 focus:bg-white rounded-xl text-sm font-mono outline-none transition-all font-bold text-slate-900"
                    placeholder="Enter amount to receive..."
                    required
                  />
                </div>
              </div>

              {/* Payment Date & Mode */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
                    Payment Date
                  </label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                    <input
                      type="date"
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 focus:border-indigo-500 focus:bg-white rounded-xl text-xs outline-none transition-all"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
                    Payment Channel
                  </label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as any)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 focus:border-indigo-500 focus:bg-white rounded-xl text-xs outline-none transition-all font-semibold text-gray-800"
                  >
                    <option value="upi">UPI / Scanner QR</option>
                    <option value="cash">Cash in Hand</option>
                    <option value="bank_transfer">Bank Transfer (NEFT/IMPS)</option>
                    <option value="card">Debit / Credit Card</option>
                    <option value="cheque">Cheque</option>
                  </select>
                </div>
              </div>

              {/* Reference Number */}
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
                  Reference No. (UPI ID / NEFT / Cheque#)
                </label>
                <div className="relative">
                  <CreditCard className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="e.g. TXN9912093412"
                    className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 focus:border-indigo-500 focus:bg-white rounded-xl text-sm font-mono placeholder:font-sans outline-none transition-all"
                  />
                </div>
              </div>

              {/* Transaction Notes */}
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
                  Transaction Notes
                </label>
                <div className="relative">
                  <Landmark className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Final settlement / part payment"
                    className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 focus:border-indigo-500 focus:bg-white rounded-xl text-sm outline-none transition-all"
                  />
                </div>
              </div>
            </>
          )}

          {/* Actions */}
          <div className="pt-4 border-t border-gray-100 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-gray-500 hover:text-gray-700 bg-gray-50 hover:bg-gray-100 rounded-xl cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!selectedInvoice}
              className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl cursor-pointer transition-colors flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>Record Payment</span>
            </button>
          </div>
        </form>
        
      </div>
    </div>
  );
}
