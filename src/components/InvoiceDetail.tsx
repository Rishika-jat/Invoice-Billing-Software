/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Invoice, ShopSettings } from "../types.js";
import { Download, Printer, X, ShieldAlert, CheckCircle, Clock } from "lucide-react";
import { jsPDF } from "jspdf";

interface InvoiceDetailProps {
  invoice: Invoice;
  settings: ShopSettings;
  onClose: () => void;
  onRecordPayment?: () => void;
}

export default function InvoiceDetail({ invoice, settings, onClose, onRecordPayment }: InvoiceDetailProps) {
  const isPaid = invoice.status === "paid";
  const isPartiallyPaid = invoice.status === "partially_paid";
  const isOverdue = invoice.status === "overdue";

  // Check if Intra-state (same state) -> CGST/SGST else IGST
  const isSameState =
    invoice.customerDetails?.state?.toLowerCase().trim() ===
    settings.stateName.toLowerCase().trim();

  // Helper to format currency
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(val);
  };

  const handlePrint = () => {
    // Save current title, replace, print, and restore
    const oldTitle = document.title;
    document.title = `Tax_Invoice_${invoice.invoiceNumber.replace("/", "_")}`;
    window.print();
    document.title = oldTitle;
  };

  const handleDownloadPDF = () => {
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4"
    });

    // Helper for structured text drawing
    let y = 15;
    const leftMargin = 15;
    const rightMargin = 195;
    const midX = 105;

    // Header Frame and Box
    doc.setFillColor(245, 247, 250);
    doc.rect(leftMargin, y, 180, 22, "F");
    
    // Header text
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(31, 41, 55); // Dark gray
    doc.text(settings.shopName, leftMargin + 5, y + 9);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(75, 85, 99); // lighter gray
    doc.text(`${settings.shopAddress} | Tel: ${settings.shopPhone}`, leftMargin + 5, y + 15);
    doc.text(`Email: ${settings.shopEmail} ${settings.gstin ? `| GSTIN: ${settings.gstin}` : ""}`, leftMargin + 5, y + 20);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(17, 24, 39);
    doc.text("TAX INVOICE", rightMargin - 45, y + 14);

    y += 30;

    // Invoice Meta Information Block
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("Invoice Details:", leftMargin, y);
    doc.text("Billed To:", midX, y);

    y += 5;

    // Left Column Meta
    doc.setFont("helvetica", "normal");
    doc.setTextColor(55, 65, 81);
    doc.text(`Invoice No: ${invoice.invoiceNumber}`, leftMargin, y);
    doc.text(`Date: ${invoice.date}`, leftMargin, y + 6);
    doc.text(`Due Date: ${invoice.dueDate}`, leftMargin, y + 12);
    doc.text(`Status: ${invoice.status.toUpperCase()}`, leftMargin, y + 18);

    // Right Column Meta (Customer)
    const cust = invoice.customerDetails;
    if (cust) {
      doc.setFont("helvetica", "bold");
      doc.text(cust.name, midX, y);
      doc.setFont("helvetica", "normal");
      doc.text(cust.address || "No address provided", midX, y + 6);
      doc.text(`Tel: ${cust.phone || "N/A"}`, midX, y + 12);
      if (cust.gstin) {
        doc.text(`GSTIN: ${cust.gstin}`, midX, y + 18);
      }
      doc.text(`State: ${cust.state || "N/A"}`, midX, y + 24);
    } else {
      doc.text("General Walk-in Customer", midX, y);
    }

    y += 32;

    // Draw Line
    doc.setDrawColor(209, 213, 219);
    doc.line(leftMargin, y, rightMargin, y);

    y += 6;

    // Table Header
    doc.setFillColor(31, 41, 55);
    doc.rect(leftMargin, y, 180, 8, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    
    doc.text("Item / Description", leftMargin + 2, y + 5.5);
    doc.text("HSN", leftMargin + 65, y + 5.5);
    doc.text("Qty", leftMargin + 85, y + 5.5);
    doc.text("Price (ea)", leftMargin + 100, y + 5.5);
    doc.text("Disc%", leftMargin + 122, y + 5.5);
    doc.text("GST%", leftMargin + 140, y + 5.5);
    doc.text("Total (INR)", rightMargin - 2, y + 5.5, { align: "right" });

    y += 8;

    // Table Content
    doc.setTextColor(55, 65, 81);
    doc.setFont("helvetica", "normal");

    invoice.items.forEach((item, idx) => {
      // Row alternating color background
      if (idx % 2 === 1) {
        doc.setFillColor(249, 250, 251);
        doc.rect(leftMargin, y, 180, 8, "F");
      }
      
      doc.text(item.name.substring(0, 36), leftMargin + 2, y + 5.5);
      doc.text(item.hsnCode || "-", leftMargin + 65, y + 5.5);
      doc.text(item.quantity.toString(), leftMargin + 85, y + 5.5);
      doc.text(item.price.toFixed(2), leftMargin + 100, y + 5.5);
      doc.text(`${item.discount}%`, leftMargin + 122, y + 5.5);
      doc.text(`${item.gstRate}%`, leftMargin + 140, y + 5.5);
      doc.text(item.totalAmount.toFixed(2), rightMargin - 2, y + 5.5, { align: "right" });

      y += 8;
    });

    // Subtotal / Totals Block
    y += 4;
    doc.line(leftMargin, y, rightMargin, y);
    y += 5;

    const summaryLeft = rightMargin - 75;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);

    doc.text("Subtotal:", summaryLeft, y);
    doc.text(invoice.subtotal.toFixed(2), rightMargin - 2, y, { align: "right" });
    
    if (invoice.discountAmount > 0) {
      y += 5;
      doc.text(`Discount (${invoice.discountType === "percentage" ? `${invoice.discountValue}%` : "Fixed"}):`, summaryLeft, y);
      doc.text(`- ${invoice.discountAmount.toFixed(2)}`, rightMargin - 2, y, { align: "right" });
    }

    if (invoice.totalGst > 0) {
      if (invoice.gstType === "CGST_SGST") {
        y += 5;
        doc.text("CGST (Central Tax):", summaryLeft, y);
        doc.text(invoice.cgstAmount.toFixed(2), rightMargin - 2, y, { align: "right" });
        y += 5;
        doc.text("SGST (State Tax):", summaryLeft, y);
        doc.text(invoice.sgstAmount.toFixed(2), rightMargin - 2, y, { align: "right" });
      } else {
        y += 5;
        doc.text("IGST (Integrated Tax):", summaryLeft, y);
        doc.text(invoice.igstAmount.toFixed(2), rightMargin - 2, y, { align: "right" });
      }
    }

    y += 7;
    doc.setFillColor(243, 244, 246);
    doc.rect(summaryLeft - 5, y - 4, 80, 8, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("Grand Total:", summaryLeft, y + 1.5);
    doc.text(formatCurrency(invoice.total), rightMargin - 2, y + 1.5, { align: "right" });

    y += 10;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Amount Paid:", summaryLeft, y);
    doc.text(invoice.amountPaid.toFixed(2), rightMargin - 2, y, { align: "right" });

    y += 5;
    const balance = invoice.total - invoice.amountPaid;
    doc.setFont("helvetica", "bold");
    doc.text("Balance Due:", summaryLeft, y);
    doc.text(formatCurrency(Math.max(0, balance)), rightMargin - 2, y, { align: "right" });

    // Terms / Notes / Signature layout
    y = Math.max(y + 15, 220); // Push to bottom margin if space permits, else new page warning
    
    doc.setDrawColor(229, 231, 235);
    doc.line(leftMargin, y, rightMargin, y);
    
    y += 6;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("Terms & Conditions:", leftMargin, y);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(107, 114, 128);
    
    const splitTerms = doc.splitTextToSize(settings.termsAndConditions || "", 110);
    doc.text(splitTerms, leftMargin, y + 4);

    // Signature Area
    const sigX = rightMargin - 50;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(55, 65, 81);
    doc.text(`For ${settings.shopName}`, sigX, y);
    
    doc.setFont("helvetica", "normal");
    doc.text("Authorized Signatory", sigX, y + 20);
    doc.line(sigX, y + 17, sigX + 45, y + 17);

    // Footer lines
    doc.setFontSize(7);
    doc.setTextColor(156, 163, 175);
    doc.text("This is an electronically generated document. No signature is required.", midX, 287, { align: "center" });

    doc.save(`Invoice_${invoice.invoiceNumber.replace("/", "_")}.pdf`);
  };

  const balanceDue = invoice.total - invoice.amountPaid;

  return (
    <div className="fixed inset-0 bg-gray-500/30 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div id="invoice-detail-card" className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header - Action Bar */}
        <div className="bg-gray-50 border-b border-gray-100 px-6 py-4 flex items-center justify-between print:hidden">
          <div className="flex items-center gap-3">
            <span className="font-mono text-sm font-semibold text-gray-500 bg-gray-200/60 px-2.5 py-1 rounded-md">
              {invoice.invoiceNumber}
            </span>
            {isPaid ? (
              <span className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
                <CheckCircle className="w-3.5 h-3.5" /> Paid
              </span>
            ) : isPartiallyPaid ? (
              <span className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
                <Clock className="w-3.5 h-3.5" /> Partially Paid
              </span>
            ) : isOverdue ? (
              <span className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-100 animate-pulse">
                <ShieldAlert className="w-3.5 h-3.5" /> Overdue
              </span>
            ) : (
              <span className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-yellow-50 text-yellow-700 border border-yellow-105">
                <Clock className="w-3.5 h-3.5" /> Unpaid
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isPaid && onRecordPayment && (
              <button
                onClick={onRecordPayment}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs px-3.5 py-2 rounded-lg cursor-pointer transition-colors"
              >
                Record Payment
              </button>
            )}
            <button
              onClick={handlePrint}
              className="p-2 text-gray-600 hover:text-gray-900 bg-white border border-gray-200 hover:bg-gray-50 rounded-lg cursor-pointer transition-colors flex items-center gap-1 text-xs"
              title="Print Invoice"
            >
              <Printer className="w-4 h-4" />
              <span>Print</span>
            </button>
            <button
              onClick={handleDownloadPDF}
              className="p-2 text-white bg-gray-900 hover:bg-gray-800 rounded-lg cursor-pointer transition-colors flex items-center gap-1 text-xs"
              title="Download PDF"
            >
              <Download className="w-4 h-4" />
              <span>Download PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors ml-2"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Area - Tax Invoice Design */}
        <div className="flex-1 overflow-y-auto p-8 sm:p-12 print:p-0 print:overflow-visible">
          <div className="max-w-3xl mx-auto border border-gray-100 shadow-sm rounded-lg p-6 sm:p-10 bg-white print:border-none print:shadow-none print:p-0">
            
            {/* Invoice Top Row */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-gray-100 pb-8 gap-6 md:gap-4">
              <div>
                <h1 className="text-3xl font-bold tracking-tight text-gray-950 font-sans">{settings.shopName}</h1>
                <p className="text-sm text-gray-500 mt-1.5 whitespace-pre-line">{settings.shopAddress}</p>
                <div className="text-xs text-gray-500 mt-2 space-y-0.5">
                  <p>Phone: {settings.shopPhone}</p>
                  <p>Email: {settings.shopEmail}</p>
                  {settings.gstin && (
                    <p className="font-semibold text-gray-700">GSTIN: {settings.gstin}</p>
                  )}
                  <p>State: {settings.stateName}</p>
                </div>
              </div>
              <div className="md:text-right">
                <h2 className="text-xl font-bold text-gray-900 tracking-wider">TAX INVOICE</h2>
                <div className="mt-4 text-sm text-gray-600 space-y-1 font-mono">
                  <p><span className="text-gray-400">Invoice No:</span> <span className="font-semibold text-gray-900">{invoice.invoiceNumber}</span></p>
                  <p><span className="text-gray-400">Date:</span> <span className="text-gray-900">{invoice.date}</span></p>
                  <p><span className="text-gray-400">Due Date:</span> <span className="text-gray-900">{invoice.dueDate}</span></p>
                </div>
              </div>
            </div>

            {/* Billing details block */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 my-8 text-sm">
              <div className="bg-gray-50/50 p-4 rounded-xl border border-gray-100">
                <h3 className="font-semibold text-gray-500 uppercase tracking-wider text-xs mb-3">Invoice Information</h3>
                <div className="space-y-1.5 font-mono text-xs">
                  <p className="text-gray-600">Place of Supply: <span className="font-semibold text-gray-900">{invoice.customerDetails?.state || settings.stateName}</span></p>
                  <p className="text-gray-600">Tax Mechanism: <span className="font-semibold text-gray-900">{invoice.totalGst > 0 ? (isSameState ? "CGST + SGST (Intra-State)" : "IGST (Inter-State)") : "Exempt / None"}</span></p>
                  <p className="text-gray-600">Payment Status: <span className={`font-semibold capitalize ${isPaid ? "text-emerald-700" : isPartiallyPaid ? "text-blue-700" : "text-amber-700"}`}>{invoice.status.replace("_", " ")}</span></p>
                </div>
              </div>

              <div className="bg-gray-50/50 p-4 rounded-xl border border-gray-100">
                <h3 className="font-semibold text-gray-500 uppercase tracking-wider text-xs mb-3">Billed To</h3>
                {invoice.customerDetails ? (
                  <div className="space-y-1">
                    <p className="font-bold text-gray-950 text-base">{invoice.customerDetails.name}</p>
                    <p className="text-gray-600 text-xs">{invoice.customerDetails.address}</p>
                    <p className="text-gray-600 text-xs">Phone: {invoice.customerDetails.phone}</p>
                    <p className="text-gray-600 text-xs">Email: {invoice.customerDetails.email}</p>
                    {invoice.customerDetails.gstin && (
                      <p className="text-xs font-semibold text-gray-700 mt-1 font-mono">GSTIN: {invoice.customerDetails.gstin}</p>
                    )}
                  </div>
                ) : (
                  <p className="text-gray-500 italic">General Walk-in Customer</p>
                )}
              </div>
            </div>

            {/* Bill Items Table */}
            <div className="border border-gray-150 rounded-xl overflow-hidden mt-8">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-900 text-white text-xs font-semibold">
                      <th className="py-3 px-4 w-[40%]">Item & Description</th>
                      <th className="py-3 px-2 text-center">HSN</th>
                      <th className="py-3 px-2 text-center">Qty</th>
                      <th className="py-3 px-2 text-right">Price (₹)</th>
                      <th className="py-3 px-2 text-center">Disc.</th>
                      <th className="py-3 px-2 text-center">GST</th>
                      <th className="py-3 px-4 text-right">Total (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-sm">
                    {invoice.items.map((item, index) => (
                      <tr key={item.id || index} className="hover:bg-gray-50/40">
                        <td className="py-3.5 px-4 font-medium text-gray-900">
                          {item.name}
                        </td>
                        <td className="py-3.5 px-2 text-center font-mono text-xs text-gray-500">
                          {item.hsnCode || "-"}
                        </td>
                        <td className="py-3.5 px-2 text-center font-mono text-gray-700">
                          {item.quantity}
                        </td>
                        <td className="py-3.5 px-2 text-right font-mono text-gray-700">
                          {item.price.toFixed(2)}
                        </td>
                        <td className="py-3.5 px-2 text-center font-mono text-gray-700">
                          {item.discount > 0 ? `${item.discount}%` : "-"}
                        </td>
                        <td className="py-3.5 px-2 text-center font-mono text-xs text-gray-700">
                          {item.gstRate > 0 ? `${item.gstRate}%` : "0%"}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-medium text-gray-900">
                          {item.totalAmount.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Totals Section */}
            <div className="flex flex-col sm:flex-row justify-between items-start mt-8 gap-8">
              {/* Left Side: Term/Notes or Info */}
              <div className="flex-1 w-full text-xs text-gray-500">
                {invoice.notes && (
                  <div className="mb-4 bg-gray-50 p-3.5 rounded-lg border border-gray-100">
                    <p className="font-semibold text-gray-700 mb-1">Notes / Instructions:</p>
                    <p className="italic">{invoice.notes}</p>
                  </div>
                )}
                
                <div>
                  <p className="font-semibold text-gray-700 mb-1">Terms & Conditions:</p>
                  <p className="whitespace-pre-line leading-relaxed text-[11px] bg-slate-50/50 p-3 rounded-lg border border-slate-100">{settings.termsAndConditions || "Standard T&C apply."}</p>
                </div>
              </div>

              {/* Right Side: Exact computation figures */}
              <div className="w-full sm:w-80 space-y-2 text-sm border-t sm:border-t-0 pt-4 sm:pt-0">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal:</span>
                  <span className="font-mono">{invoice.subtotal.toFixed(2)}</span>
                </div>

                {invoice.discountAmount > 0 && (
                  <div className="flex justify-between text-rose-600 text-xs">
                    <span>Discount ({invoice.discountType === "percentage" ? `${invoice.discountValue}%` : "Fixed"}):</span>
                    <span className="font-mono">- {invoice.discountAmount.toFixed(2)}</span>
                  </div>
                )}

                {invoice.totalGst > 0 && (
                  <>
                    {invoice.gstType === "CGST_SGST" ? (
                      <>
                        <div className="flex justify-between text-gray-500 text-xs pl-2">
                          <span>CGST (Central Tax):</span>
                          <span className="font-mono">{invoice.cgstAmount.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-gray-500 text-xs pl-2">
                          <span>SGST (State Tax):</span>
                          <span className="font-mono">{invoice.sgstAmount.toFixed(2)}</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between text-gray-500 text-xs pl-2">
                        <span>IGST (Integrated Tax):</span>
                        <span className="font-mono">{invoice.igstAmount.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-gray-600 font-medium">
                      <span>Total GST Tax:</span>
                      <span className="font-mono">{invoice.totalGst.toFixed(2)}</span>
                    </div>
                  </>
                )}

                <div className="border-t border-gray-150 pt-2.5 flex justify-between text-base font-bold text-gray-900 bg-gray-50 p-3 rounded-xl">
                  <span>Grand Total:</span>
                  <span className="font-mono text-right">{formatCurrency(invoice.total)}</span>
                </div>

                <div className="space-y-1 pt-1 text-xs">
                  <div className="flex justify-between text-emerald-700">
                    <span>Amount Paid:</span>
                    <span className="font-mono">{invoice.amountPaid.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-gray-900 border-t border-dashed border-gray-200 pt-1.5 text-sm">
                    <span>Balance Due:</span>
                    <span className="font-mono text-rose-700">{formatCurrency(Math.max(0, balanceDue))}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Signature Block */}
            <div className="mt-12 pt-8 border-t border-gray-100 flex flex-col sm:flex-row justify-between items-end gap-6">
              <div className="text-xs text-gray-400 print:block">
                Thank you for your business!
              </div>

              <div className="text-right w-64">
                <p className="text-xs font-semibold text-gray-600">For {settings.shopName}</p>
                <div className="h-16 flex items-center justify-end">
                  {/* Decorative seal/signature placeholder */}
                  <div className="w-16 h-12 border border-dashed border-gray-200 bg-gray-50/50 rounded flex items-center justify-center text-[10px] text-gray-300 transform -rotate-6">
                    MEMBER
                  </div>
                </div>
                <div className="border-t border-gray-300 pt-1.5">
                  <p className="text-xs font-medium text-gray-700">Authorized Signatory</p>
                </div>
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
